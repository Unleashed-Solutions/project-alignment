/**
 * One-off importer for a real IT-audit Excel workbook (the "Master - School
 * Audit" template). Creates a new Client and populates every asset category
 * from the workbook's sheets, then recomputes assessments for the client.
 *
 * Usage:
 *   npx tsx prisma/import-school-audit.ts "<path-to-workbook.xlsx>"
 */
import * as XLSX from "xlsx";
import {
  PrismaClient,
  Prisma,
  WarrantyStatus,
  RiskRating,
  Criticality,
  Status,
  MigrationStatus,
  PhysicalVirtual,
  DeploymentModel,
} from "@prisma/client";
import { recomputeAllAssessments } from "../lib/assessment";
import { parseFlexibleDate } from "../lib/parse-date";

const prisma = new PrismaClient();

type Row = (string | number | Date | null)[];

// ---------- generic helpers ----------

function cellStr(row: Row, idx: number): string {
  const v = row[idx];
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function nullableStr(row: Row, idx: number): string | null {
  const s = cellStr(row, idx);
  if (!s || s.toUpperCase() === "N/A" || s === "?" || s === "??") return null;
  return s;
}

function nullableNumber(row: Row, idx: number): number | null {
  const raw = row[idx];
  if (raw === null || raw === undefined || raw === "") return null;
  const value = typeof raw === "number" ? raw : Number(String(raw).replace(/,/g, "").replace(/~/g, "").trim());
  return Number.isFinite(value) ? value : null;
}

function isBlankRow(row: Row): boolean {
  return !row.some((c) => c !== null && c !== undefined && String(c).trim() !== "");
}

function parseDate(raw: unknown): Date | null {
  return parseFlexibleDate(raw);
}

function cyberImplemented(raw: unknown): boolean | null {
  const s = raw === null || raw === undefined ? "" : String(raw).trim().toLowerCase();
  if (!s || s === "n/a") return null;
  if (s.startsWith("yes")) return true;
  if (s.startsWith("no")) return false;
  if (s.startsWith("partial")) return false;
  return null;
}

function headerIndex(header: Row, patterns: RegExp[]): number {
  return header.findIndex((cell) => {
    const label = String(cell ?? "").trim().toLowerCase();
    return patterns.some((pattern) => pattern.test(label));
  });
}

function rowValue(row: Row, idx: number): unknown {
  return idx >= 0 ? row[idx] : null;
}

function cyberRowToCreate(clientId: string, header: Row, row: Row): Prisma.CyberControlCreateManyInput {
  let implementedIdx = headerIndex(header, [/^implemented$/]);
  let basicsIdx = headerIndex(header, [/brilliant basics/, /^part of brilliant basics$/]);
  let solutionIdx = headerIndex(header, [/solution.*supplier/]);
  let coverageIdx = headerIndex(header, [/^coverage$/]);
  let mfaIdx = headerIndex(header, [/mfa enabled/]);
  let ownerIdx = headerIndex(header, [/admin owner/]);
  let testedIdx = headerIndex(header, [/last tested/, /reviewed/]);
  let renewalIdx = headerIndex(header, [/renewal/, /expiry/]);
  let statusIdx = headerIndex(header, [/^status$/]);
  let riskIdx = headerIndex(header, [/risk rating/]);
  let evidenceIdx = headerIndex(header, [/evidence/, /notes/]);
  let actionsIdx = headerIndex(header, [/actions required/]);

  // Some workbook variants omitted the Brilliant Basics / Implemented headers
  // for appended control rows, but still contain row values in that order.
  // Detect that shape from the row itself so "Partial" does not become a supplier
  // and "yes" does not incorrectly become the implementation state.
  if (implementedIdx === -1) {
    const second = cellStr(row, 1).toLowerCase();
    const third = cellStr(row, 2).toLowerCase();
    if ((second === "yes" || second === "no") && (third === "partial" || third === "yes" || third === "no")) {
      basicsIdx = 1;
      implementedIdx = 2;
      solutionIdx = 3;
      coverageIdx = 4;
      mfaIdx = 5;
      ownerIdx = 6;
      testedIdx = 7;
      renewalIdx = 8;
      statusIdx = 9;
      riskIdx = 10;
      evidenceIdx = 11;
      actionsIdx = 12;
    } else {
      // Older sheets had no explicit Implemented column for normal rows; infer
      // implementation from Status but keep the rest of the header mapping.
      implementedIdx = -1;
    }
  }

  const controlArea = cellStr(row, 0) || "Unnamed Control";
  const implementedRaw = implementedIdx >= 0 ? rowValue(row, implementedIdx) : null;
  const inferredInstalled =
    implementedIdx >= 0
      ? cyberImplemented(implementedRaw)
      : mapGenericStatus(rowValue(row, statusIdx)) === "COMPLETE"
        ? true
        : null;
  const status = mapGenericStatus(rowValue(row, statusIdx));
  const riskRating = mapRiskRating(rowValue(row, riskIdx));
  let solutionSupplier = nullableStr(row, solutionIdx);
  let coverage = nullableStr(row, coverageIdx);
  if (controlArea.toLowerCase() === "mfa" && /^(yes|no|partial)$/i.test(solutionSupplier ?? "")) {
    const normalized = row
      .map((value, index) => ({ index, value: String(value ?? "").trim().replace(/\u00a0/g, "").trim() }))
      .filter(({ index, value }) => index > 0 && value && !/^n\/a$/i.test(value));
    const supplierToken = normalized.find(({ value }) => !/^(yes|no|partial)$/i.test(value));
    if (supplierToken) {
      solutionSupplier = supplierToken.value;
      coverage =
        normalized.find(({ index, value }) => index > supplierToken.index && /^(yes|no|partial)$/i.test(value))?.value ??
        coverage;
    }
  }
  const partial =
    String(implementedRaw ?? "").toLowerCase().includes("partial") ||
    String(coverage ?? "").toLowerCase().includes("partial") ||
    status === "IN_PROGRESS";

  return {
    clientId,
    controlArea,
    partOfBrilliantBasics: basicsIdx >= 0 ? yesNoNullable(rowValue(row, basicsIdx)) : null,
    installed: inferredInstalled,
    solutionSupplier,
    coverage,
    mfaEnabled: yesNoNullable(rowValue(row, mfaIdx)),
    adminOwner: nullableStr(row, ownerIdx),
    lastTestedReviewed: parseDate(rowValue(row, testedIdx)),
    renewalExpiryDate: parseDate(rowValue(row, renewalIdx)),
    status: partial && status === "NA" ? ("IN_PROGRESS" as Status) : status,
    riskRating: partial && riskRating === "NA" ? ("MEDIUM" as RiskRating) : riskRating,
    evidenceNotes: nullableStr(row, evidenceIdx),
    actionsRequired: nullableStr(row, actionsIdx),
  };
}

function yesNoNullable(raw: unknown): boolean | null {
  const s = raw === null || raw === undefined ? "" : String(raw).trim().toLowerCase();
  if (!s || s === "n/a") return null;
  if (s.startsWith("yes")) return true;
  if (s.startsWith("partial")) return true;
  if (s.startsWith("no")) return false;
  return null;
}

function mapWarrantyStatus(raw: unknown): WarrantyStatus {
  const s = (raw === null || raw === undefined ? "" : String(raw)).trim().toLowerCase();
  if (s.includes("expired") || s.includes("out of warranty") || s.includes("out-of-warranty")) return "EXPIRED" as WarrantyStatus;
  if (s === "active" || s === "in warranty") return "IN_WARRANTY" as WarrantyStatus;
  if (s === "limited" || s.includes("limited warranty") || s.includes("lifetime")) return "VENDOR_SUPPORT" as WarrantyStatus;
  if (s.includes("end of service")) return "END_OF_SERVICE_LIFE" as WarrantyStatus;
  if (s.includes("end of support")) return "END_OF_SUPPORT" as WarrantyStatus;
  if (s.includes("vendor")) return "VENDOR_SUPPORT" as WarrantyStatus;
  return "UNKNOWN" as WarrantyStatus;
}

function mapRiskRating(raw: unknown): RiskRating {
  const s = (raw === null || raw === undefined ? "" : String(raw)).trim().toLowerCase();
  if (s === "low") return "LOW" as RiskRating;
  if (s === "medium") return "MEDIUM" as RiskRating;
  if (s === "high") return "HIGH" as RiskRating;
  if (s === "critical") return "CRITICAL" as RiskRating;
  return "NA" as RiskRating;
}

function mapCriticality(raw: unknown): Criticality {
  const s = (raw === null || raw === undefined ? "" : String(raw)).trim().toLowerCase();
  if (s === "medium") return "MEDIUM" as Criticality;
  if (s === "high") return "HIGH" as Criticality;
  if (s === "critical") return "CRITICAL" as Criticality;
  return "LOW" as Criticality;
}

function mapGenericStatus(raw: unknown): Status {
  const s = (raw === null || raw === undefined ? "" : String(raw)).trim().toLowerCase();
  if (s.includes("complete")) return "COMPLETE" as Status;
  if (s.includes("in progress")) return "IN_PROGRESS" as Status;
  if (s.includes("not started")) return "NOT_STARTED" as Status;
  if (s.includes("blocked")) return "BLOCKED" as Status;
  if (s.includes("expired")) return "BLOCKED" as Status;
  if (s.includes("active") || s.includes("ongoing")) return "IN_PROGRESS" as Status;
  return "NA" as Status;
}

function mapMigrationStatus(raw: unknown): MigrationStatus {
  const s = (raw === null || raw === undefined ? "" : String(raw)).trim().toLowerCase();
  if (s.includes("remediation")) return "REMEDIATION_REQUIRED" as MigrationStatus;
  if (s.includes("issue")) return "ISSUE_FOUND" as MigrationStatus;
  if (s.includes("in progress")) return "IN_PROGRESS" as MigrationStatus;
  if (s.includes("ready")) return "READY" as MigrationStatus;
  if (s.includes("not checked")) return "NOT_CHECKED" as MigrationStatus;
  return "NA" as MigrationStatus;
}

function mapPhysicalVirtual(raw: unknown): PhysicalVirtual | null {
  const s = (raw === null || raw === undefined ? "" : String(raw)).trim().toLowerCase();
  if (s === "physical") return "PHYSICAL" as PhysicalVirtual;
  if (s === "virtual") return "VIRTUAL" as PhysicalVirtual;
  return null;
}

function mapDeploymentModel(raw: unknown): DeploymentModel {
  const s = (raw === null || raw === undefined ? "" : String(raw)).trim().toLowerCase();
  if (s.includes("cloud")) return "CLOUD" as DeploymentModel;
  if (s.includes("hybrid")) return "HYBRID" as DeploymentModel;
  return "ON_PREM" as DeploymentModel;
}

function readRows(wb: XLSX.WorkBook, sheetName: string): Row[] {
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error(`Sheet not found: ${sheetName}`);
  return XLSX.utils.sheet_to_json<Row>(ws, { header: 1, raw: true, defval: null });
}

function readRowsFromFirstMatchingSheet(wb: XLSX.WorkBook, patterns: RegExp[]): Row[] {
  const sheetName = wb.SheetNames.find((name) => patterns.some((pattern) => pattern.test(name)));
  if (!sheetName) throw new Error(`Sheet not found matching: ${patterns.map(String).join(", ")}`);
  return readRows(wb, sheetName);
}

interface Section {
  tag: string;
  header: Row;
  dataRows: Row[];
}

/** Splits a multi-section sheet (e.g. Network & WiFi) into named sections
 * based on title rows, using the header row immediately following each title. */
function parseSections(rows: Row[], sectionTitles: Map<string, string>): Section[] {
  const sections: Section[] = [];
  let i = 0;
  while (i < rows.length) {
    const row = rows[i];
    const first = cellStr(row, 0).toLowerCase();
    const restBlank = row.slice(1).every((c) => c === null || c === undefined || String(c).trim() === "");
    if (restBlank && sectionTitles.has(first)) {
      const tag = sectionTitles.get(first)!;
      let j = i + 1;
      while (j < rows.length && isBlankRow(rows[j])) j++;
      const header = rows[j] ?? [];
      let k = j + 1;
      const dataRows: Row[] = [];
      while (k < rows.length) {
        const r = rows[k];
        if (isBlankRow(r)) {
          k++;
          continue;
        }
        const f = cellStr(r, 0).toLowerCase();
        const rBlankRest = r.slice(1).every((c) => c === null || c === undefined || String(c).trim() === "");
        if (rBlankRest && sectionTitles.has(f)) break;
        dataRows.push(r);
        k++;
      }
      sections.push({ tag, header, dataRows });
      i = k;
    } else {
      i++;
    }
  }
  return sections;
}

/** Finds the header row for a single flat table sheet by matching the
 * first column's expected header text, then returns all rows after it. */
function findFlatTable(rows: Row[], firstColumnHeader: string): Row[] {
  const idx = rows.findIndex((r) => cellStr(r, 0).toLowerCase() === firstColumnHeader.toLowerCase());
  if (idx === -1) throw new Error(`Header row not found for "${firstColumnHeader}"`);
  const dataRows: Row[] = [];
  for (let k = idx + 1; k < rows.length; k++) {
    if (!isBlankRow(rows[k])) dataRows.push(rows[k]);
  }
  return dataRows;
}

function findClientComputeTable(rows: Row[]): { dataRows: Row[]; offset: number } {
  const idx = rows.findIndex(
    (r) =>
      cellStr(r, 0).toLowerCase() === "device category" ||
      (cellStr(r, 0).toLowerCase() === "managed" && cellStr(r, 1).toLowerCase() === "device category")
  );
  if (idx === -1) throw new Error('Header row not found for "Device Category"');
  const offset = cellStr(rows[idx], 0).toLowerCase() === "managed" ? 1 : 0;
  const dataRows: Row[] = [];
  for (let k = idx + 1; k < rows.length; k++) {
    if (!isBlankRow(rows[k])) dataRows.push(rows[k]);
  }
  return { dataRows, offset };
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: npx tsx prisma/import-school-audit.ts "<path-to-workbook.xlsx>"');
    process.exit(1);
  }

  const wb = XLSX.readFile(filePath, { cellDates: true });

  // ---------- High Level Info -> Client ----------
  const hl = readRows(wb, "High Level Info");
  const findValue = (label: string): string => {
    const row = hl.find((r) => cellStr(r, 0).toLowerCase() === label.toLowerCase());
    return row ? cellStr(row, 1) : "";
  };
  const siteName = findValue("Site Name");
  const rawSchoolName = findValue("School / Trust Name");
  const schoolName =
    rawSchoolName && rawSchoolName.toLowerCase() !== "west"
      ? rawSchoolName
      : siteName
        ? `${siteName} for WeST`
        : "Imported Client";
  const addr1 = findValue("Site Address Line 1");
  const town = findValue("Town / City");
  const county = findValue("County");
  const postcode = findValue("Postcode");
  const numStaff = findValue("Number of Staff");
  const numStudents = findValue("Number of Students");
  const numDevices = findValue("Number of Devices");
  const auditDate = parseDate(findValue("Audit Date"));
  const auditor = findValue("Auditor") || null;
  const mainContactRow = hl.find((r) => cellStr(r, 3).toLowerCase().includes("headteacher"));
  const mainContact = mainContactRow ? cellStr(mainContactRow, 4) : null;
  const mainContactEmail = mainContactRow ? nullableStr(mainContactRow, 5) : null;
  const mainContactPhone = mainContactRow ? nullableStr(mainContactRow, 6) : null;
  const address = [addr1, findValue("Site Address Line 2"), town, county, postcode].filter(Boolean).join(", ") || null;

  const contactRows = hl
    .filter((r) => cellStr(r, 3) && cellStr(r, 3).toLowerCase() !== "role" && cellStr(r, 4))
    .map((r) =>
      [
        cellStr(r, 3),
        cellStr(r, 4),
        nullableStr(r, 5) ? `<${nullableStr(r, 5)}>` : null,
        nullableStr(r, 6),
        nullableStr(r, 7) ? `- ${nullableStr(r, 7)}` : null,
      ]
        .filter(Boolean)
        .join(" ")
    );
  const supplierHeaderIndex = hl.findIndex((r) => cellStr(r, 0).toLowerCase() === "supplier name");
  const supplierRows =
    supplierHeaderIndex >= 0
      ? hl
          .slice(supplierHeaderIndex + 1)
          .filter((r) => cellStr(r, 0))
          .map((r) =>
            [
              cellStr(r, 0),
              nullableStr(r, 1) ? `(${nullableStr(r, 1)})` : null,
              nullableStr(r, 2) ? `contact: ${nullableStr(r, 2)}` : null,
              nullableStr(r, 3) ? `<${nullableStr(r, 3)}>` : null,
              nullableStr(r, 5) ? `contract: ${nullableStr(r, 5)}` : null,
            ]
              .filter(Boolean)
              .join(" ")
          )
      : [];

  const notesParts = [
    siteName && `Site: ${siteName}`,
    address,
    numStaff && `Staff: ${numStaff}`,
    numStudents && `Students: ${numStudents}`,
    numDevices && `Devices: ${numDevices}`,
    contactRows.length ? `Main contacts: ${contactRows.join("; ")}` : null,
    supplierRows.length ? `Main suppliers: ${supplierRows.join("; ")}` : null,
  ].filter(Boolean);

  const client = await prisma.client.create({
    data: {
      name: schoolName,
      contact: mainContact,
      contactEmail: mainContactEmail,
      contactPhone: mainContactPhone,
      address,
      staffCount: nullableNumber([numStaff], 0) == null ? null : Math.round(nullableNumber([numStaff], 0)!),
      studentCount: nullableNumber([numStudents], 0) == null ? null : Math.round(nullableNumber([numStudents], 0)!),
      deviceCount: nullableNumber([numDevices], 0) == null ? null : Math.round(nullableNumber([numDevices], 0)!),
      auditDate,
      auditor,
      notes: notesParts.join(" | "),
    },
  });
  console.log(`Created client: ${client.name} (${client.id})`);

  // ---------- Data Infrastructure ----------
  const diRows = readRows(wb, "Data Infrastructure");
  const diSections = parseSections(
    diRows,
    new Map([
      ["servers - physical and virtual", "SERVERS"],
      ["san switching", "SAN_SWITCHING"],
      ["san storage", "SAN_STORAGE"],
    ])
  );
  const servers = diSections.find((s) => s.tag === "SERVERS")?.dataRows ?? [];
  if (servers.length) {
    await prisma.dataInfraAsset.createMany({
      data: servers.map((r) => ({
        clientId: client.id,
        assetId: nullableStr(r, 0),
        serverName: cellStr(r, 1) || "Unnamed Server",
        physicalVirtual: mapPhysicalVirtual(r[2]),
        manufacturer: nullableStr(r, 3),
        model: nullableStr(r, 4),
        serialNumber: nullableStr(r, 5),
        osHypervisor: nullableStr(r, 6),
        roleWorkload: nullableStr(r, 7),
        sourceSection: "Servers",
        location: nullableStr(r, 8),
        warrantyStatus: mapWarrantyStatus(r[9]),
        warrantyExpiry: parseDate(r[10]),
        endOfSupport: parseDate(r[11]),
        endOfServiceLife: parseDate(r[12]),
      })),
    });
  }
  const sanStorage = diSections.find((s) => s.tag === "SAN_STORAGE")?.dataRows ?? [];
  if (sanStorage.length) {
    await prisma.dataInfraAsset.createMany({
      data: sanStorage.map((r) => ({
        clientId: client.id,
        assetId: nullableStr(r, 0),
        serverName: cellStr(r, 1) || "Unnamed SAN Storage",
        manufacturer: nullableStr(r, 2),
        model: nullableStr(r, 3),
        serialNumber: nullableStr(r, 4),
        capacityTb: nullableNumber(r, 5),
        usedTb: nullableNumber(r, 6),
        roleWorkload: "SAN Storage",
        sourceSection: "SAN Storage",
        location: nullableStr(r, 8),
        warrantyStatus: mapWarrantyStatus(r[9]),
        warrantyExpiry: parseDate(r[10]),
        endOfSupport: parseDate(r[12]),
        endOfServiceLife: parseDate(r[13]),
      })),
    });
  }
  console.log(`Data Infrastructure: ${servers.length} servers, ${sanStorage.length} SAN storage arrays`);

  const sanSwitching = diSections.find((s) => s.tag === "SAN_SWITCHING")?.dataRows ?? [];
  if (sanSwitching.length) {
    await prisma.dataInfraAsset.createMany({
      data: sanSwitching.map((r) => ({
        clientId: client.id,
        assetId: nullableStr(r, 0),
        serverName: cellStr(r, 1) || "Unnamed SAN Switch",
        manufacturer: nullableStr(r, 2),
        model: nullableStr(r, 3),
        serialNumber: nullableStr(r, 4),
        roleWorkload: "SAN Switch",
        sourceSection: "SAN Switching",
        location: nullableStr(r, 8),
        warrantyStatus: mapWarrantyStatus(r[9]),
        warrantyExpiry: parseDate(r[10]),
        endOfSupport: parseDate(r[12]),
        endOfServiceLife: parseDate(r[13]),
      })),
    });
  }
  if (sanSwitching.length) console.log(`Data Infrastructure: ${sanSwitching.length} SAN switches`);

  // ---------- Network & WiFi ----------
  const netRows = readRows(wb, "Network & WiFi");
  const netSections = parseSections(
    netRows,
    new Map([
      ["core switches", "CORE_SWITCH"],
      ["edge switches", "EDGE_SWITCH"],
      ["firewalls", "FIREWALL"],
      ["wi-fi", "WIFI_AP"],
    ])
  );

  const networkData: Prisma.NetworkAssetCreateManyInput[] = [];
  for (const section of netSections) {
    for (const r of section.dataRows) {
      if (section.tag === "FIREWALL") {
        // Firewalls: 0 AssetID,1 Name,2 Mfr,3 Model,4 Serial,5 Firmware,6 HAPair,
        // 7 PublicIP,8 Location,9 WarrantyStatus,10 WarrantyExpiry,11 SubscriptionExpiry,
        // 12 Notes,13 EndOfSupport,14 EndOfServiceLife
        networkData.push({
          clientId: client.id,
          assetId: nullableStr(r, 0),
          assetType: "FIREWALL",
          name: cellStr(r, 1) || "Unnamed Firewall",
          manufacturer: nullableStr(r, 2),
          model: nullableStr(r, 3),
          serialNumber: nullableStr(r, 4),
          firmwareVersion: nullableStr(r, 5),
          portCount: null,
          poe: null,
          location: nullableStr(r, 8),
          warrantyStatus: mapWarrantyStatus(r[9]),
          warrantyExpiry: parseDate(r[10]) ?? parseDate(r[11]),
          endOfSupport: parseDate(r[13]),
          endOfServiceLife: parseDate(r[14]),
        });
      } else if (section.tag === "WIFI_AP") {
        // Wi-Fi: 0 AssetID,1 Name,2 Type,3 Mfr,4 Model,5 Serial,6 Firmware,7 SSIDs,
        // 8 Location,9 WarrantyStatus,10 WarrantyExpiry,11 CloudLicenceExpiry,12 Notes,
        // 13 WiFiStandard,14 EndOfSupport,15 EndOfServiceLife
        networkData.push({
          clientId: client.id,
          assetId: nullableStr(r, 0),
          assetType: "WIFI_AP",
          name: cellStr(r, 1) || "Unnamed AP",
          manufacturer: nullableStr(r, 3),
          model: nullableStr(r, 4),
          serialNumber: nullableStr(r, 5),
          firmwareVersion: nullableStr(r, 6),
          wifiStandard: nullableStr(r, 13),
          portCount: null,
          poe: null,
          location: nullableStr(r, 8),
          warrantyStatus: mapWarrantyStatus(r[9]),
          warrantyExpiry: parseDate(r[10]) ?? parseDate(r[11]),
          endOfSupport: parseDate(r[14]),
          endOfServiceLife: parseDate(r[15]),
        });
      } else {
        // Core/Edge switches: 0 AssetID,1 Name,2 Mfr,3 Model,4 Serial,5 Firmware,
        // 6 PortCount,7 PoE,8 Location,9 WarrantyStatus,10 WarrantyExpiry,11 Notes,
        // 12 EndOfSupport,13 EndOfServiceLife
        const portCount = Number.parseInt(cellStr(r, 6), 10);
        networkData.push({
          clientId: client.id,
          assetId: nullableStr(r, 0),
          assetType: section.tag as "CORE_SWITCH" | "EDGE_SWITCH",
          name: cellStr(r, 1) || "Unnamed Switch",
          manufacturer: nullableStr(r, 2),
          model: nullableStr(r, 3),
          serialNumber: nullableStr(r, 4),
          firmwareVersion: nullableStr(r, 5),
          portCount: Number.isFinite(portCount) ? portCount : null,
          poe: yesNoNullable(r[7]),
          location: nullableStr(r, 8),
          warrantyStatus: mapWarrantyStatus(r[9]),
          warrantyExpiry: parseDate(r[10]),
          endOfSupport: parseDate(r[12]),
          endOfServiceLife: parseDate(r[13]),
        });
      }
    }
  }
  if (networkData.length) await prisma.networkAsset.createMany({ data: networkData });
  console.log(`Network & WiFi: ${networkData.length} assets`);

  // ---------- Client Compute ----------
  const { dataRows: ccRows, offset: ccOffset } = findClientComputeTable(
    readRowsFromFirstMatchingSheet(wb, [/^Client Compute$/i, /^Client Computer$/i])
  );
  if (ccRows.length) {
    await prisma.clientComputeAsset.createMany({
      data: ccRows.map((r) => {
        const qty = Number.parseInt(cellStr(r, ccOffset + 4), 10);
        return {
          clientId: client.id,
          deviceCategory: cellStr(r, ccOffset + 0) || "Unknown Device",
          manufacturer: nullableStr(r, ccOffset + 1),
          model: nullableStr(r, ccOffset + 2),
          operatingSystem: nullableStr(r, ccOffset + 3),
          quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
          ownerDepartment: nullableStr(r, ccOffset + 5),
          location: nullableStr(r, ccOffset + 6),
          assetTag: nullableStr(r, ccOffset + 7),
          serialNumber: nullableStr(r, ccOffset + 8),
          warrantyStatus: mapWarrantyStatus(r[ccOffset + 9]),
          warrantyExpiry: parseDate(r[ccOffset + 10]),
          replacementPriority: mapCriticality(r[ccOffset + 11]),
          notes: nullableStr(r, ccOffset + 12),
        };
      }),
    });
  }
  console.log(`Client Compute: ${ccRows.length} devices`);

  // ---------- Software ----------
  const swRows = findFlatTable(readRows(wb, "Software"), "Software / System");
  if (swRows.length) {
    await prisma.softwareAsset.createMany({
      data: swRows.map((r) => ({
        clientId: client.id,
        softwareSystem: cellStr(r, 0) || "Unnamed Software",
        category: nullableStr(r, 1),
        supplier: nullableStr(r, 2),
        purpose: nullableStr(r, 3),
        deploymentModel: mapDeploymentModel(r[4]),
        usersLicences: nullableStr(r, 5),
        owner: nullableStr(r, 6),
        contractRenewalDate: parseDate(r[7]),
        supportStatus: mapGenericStatus(r[8]),
        dataHeld: nullableStr(r, 9),
        integrationNotes: nullableStr(r, 10),
        risksActions: nullableStr(r, 11),
      })),
    });
  }
  console.log(`Software: ${swRows.length} systems`);

  // ---------- Cyber Security ----------
  const cyRows = findFlatTable(readRows(wb, "Cyber Security"), "Control Area");
  if (cyRows.length) {
    const cyAllRows = readRows(wb, "Cyber Security");
    const cyHeader = cyAllRows.find((row) => cellStr(row, 0).toLowerCase() === "control area") ?? [];
    await prisma.cyberControl.createMany({
      data: cyRows.map((r) => cyberRowToCreate(client.id, cyHeader, r)),
    });
  }
  console.log(`Cyber Security: ${cyRows.length} controls`);

  // ---------- Migration Readiness (M365 + Google Workspace side-by-side) ----------
  const migRows = wb.SheetNames.some((name) => /Migration Readiness/i.test(name))
    ? readRowsFromFirstMatchingSheet(wb, [/Migration Readiness/i])
    : [];
  const migHeaderIdx = migRows.findIndex(
    (r) =>
      cellStr(r, 0).toLowerCase() === "area" &&
      r.some((_, idx) => idx > 0 && cellStr(r, idx).toLowerCase() === "area")
  );
  const googleOffset =
    migHeaderIdx === -1
      ? -1
      : migRows[migHeaderIdx].findIndex((_, idx) => idx > 0 && cellStr(migRows[migHeaderIdx], idx).toLowerCase() === "area");
  const migDataRows = migHeaderIdx === -1 ? [] : migRows.slice(migHeaderIdx + 1).filter((r) => !isBlankRow(r));
  const migrationData: Prisma.MigrationReadinessItemCreateManyInput[] = [];
  const buildMigrationItem = (r: Row, offset: number): Prisma.MigrationReadinessItemCreateManyInput | null => {
    const area = cellStr(r, offset + 0);
    if (!area) return null;
    return {
      clientId: client.id,
      area,
      checkName: nullableStr(r, offset + 1),
      sourcePlatform: nullableStr(r, offset + 2),
      requiredEvidence: nullableStr(r, offset + 3),
      owner: nullableStr(r, offset + 4),
      status: mapMigrationStatus(r[offset + 5]),
      riskRating: mapRiskRating(r[offset + 6]),
      issueFinding: nullableStr(r, offset + 7),
      remediationRequired: nullableStr(r, offset + 8),
      targetDate: parseDate(r[offset + 9]),
      completedDate: parseDate(r[offset + 10]),
      notes: nullableStr(r, offset + 11),
    };
  };
  for (const r of migDataRows) {
    const m365 = buildMigrationItem(r, 0);
    if (m365) migrationData.push(m365);
    if (googleOffset > 0) {
      const gws = buildMigrationItem(r, googleOffset);
      if (gws) migrationData.push(gws);
    }
  }
  if (migrationData.length) await prisma.migrationReadinessItem.createMany({ data: migrationData });
  console.log(`Migration Readiness: ${migrationData.length} items`);

  // ---------- Recompute assessments ----------
  await recomputeAllAssessments(client.id);
  console.log("Assessments recomputed.");

  console.log(`\nDone. Client "${client.name}" (${client.id}) imported successfully.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
