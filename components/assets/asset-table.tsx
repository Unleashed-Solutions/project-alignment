"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EditableCell } from "@/components/assets/editable-cell";
import { AddRowDialog } from "@/components/assets/add-row-dialog";
import { ImportDialog } from "@/components/assets/import-dialog";
import { AddToProjectDialog, type ProjectOption } from "@/components/assets/add-to-project-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AssetCategoryConfig } from "@/lib/asset-config";
import { DataInfraOsSummaryCard } from "@/components/dashboard/data-infra-os-summary-card";
import { NetworkInfraSummaryCard } from "@/components/dashboard/network-infra-summary-card";
import { ClientComputeSummaryCard } from "@/components/dashboard/client-compute-summary-card";
import {
  detectMigrationPlatform,
  type MigrationPlatformFilter,
  type MigrationPreviousExperience,
  type MigrationReadinessHeadline,
  type MigrationHeadlineStatus,
} from "@/lib/migration-readiness";
import {
  buildClientComputeBreakdown,
  buildDataInfraBreakdown,
  buildNetworkBreakdown,
  classifyClientComputeSubtype,
  classifyDataInfraSubtype,
  classifyNetworkSubtype,
} from "@/lib/inventory-breakdown";
import { isUnmanagedDeviceCategory } from "@/lib/assessment";
import { buildDataInfraOsSummary } from "@/lib/data-infra-os-summary";
import { UBIQUITI_UNIFI_SUPPORT_NOTE, buildNetworkInfraSummary } from "@/lib/network-infra-summary";
import { buildClientComputeSummary } from "@/lib/client-compute-summary";
import { cn } from "@/lib/utils";

export interface AssetRow {
  id: string;
  flagged: boolean;
  flagReasons: string | null;
  warnReasons: string | null;
  [key: string]: unknown;
}

const INITIAL_VISIBLE_ROWS = 200;

const DATA_INFRA_TABLE_GROUPS = [
  { key: "physicalServers", label: "Physical servers" },
  { key: "virtualMachines", label: "Virtual machines" },
  { key: "sanSwitches", label: "SAN switching" },
  { key: "sanStorage", label: "SAN storage" },
] as const;

const NETWORK_TABLE_GROUPS = [
  { key: "coreSwitches", label: "Core switches" },
  { key: "edgeSwitches", label: "Edge switches" },
  { key: "firewalls", label: "Firewalls" },
  { key: "wifiAccessPoints", label: "Wi-Fi access points" },
  { key: "other", label: "Other network assets" },
] as const;

const CLIENT_COMPUTE_TABLE_GROUPS = [
  { key: "chromebooks", label: "Chromebooks" },
  { key: "ipads", label: "iPads" },
  { key: "tablets", label: "Tablets" },
  { key: "desktops", label: "Desktops" },
  { key: "laptops", label: "Laptops" },
  { key: "managedLaptops", label: "Managed laptops" },
  { key: "unmanaged", label: "Unmanaged" },
  { key: "other", label: "Other client compute" },
] as const;

function migrationPlatformKey(row: AssetRow): MigrationPlatformFilter {
  return detectMigrationPlatform(row.sourcePlatform);
}

function splitReasons(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(";")
    .map((reason) => reason.trim())
    .filter(Boolean);
}

function summarizeReason(reason: string): string {
  const r = reason.toLowerCase();
  if (r.includes("operating system")) return "Operating system";
  if (r.includes("warranty")) return "Warranty";
  if (r.includes("end of support")) return "End of support";
  if (r.includes("end of service life")) return "Service life";
  if (r.includes("contract/renewal")) return "Contract/renewal";
  if (r.includes("renewal/expiry")) return "Renewal/expiry";
  if (r.includes("status is expired") || r.includes("status is blocked")) return "Status expired";
  if (r.includes("replacement priority")) return "Replacement priority";
  if (
    r.includes("migration status is analysis / remediation") ||
    r.includes("migration status is additional analysis") ||
    r.includes("migration status is technical investigation") ||
    r.includes("migration status is in progress") ||
    r.includes("migration remediation required")
  ) {
    return "Analysis / Remediation";
  }

  if (r.includes("post project / pending migration activity") || r.includes("post-project / pending migration activity")) {
    return "Post Project / pending migration activity";
  }
  if (r.includes("migration issue")) return "Migration issue";
  if (r.includes("target date")) return "Target date";
  if (r.includes("cyber control not installed")) return "Cyber control not installed";
  if (r.includes("installation status unconfirmed")) return "Cyber status unconfirmed";
  if (r.includes("only one firewall") || r.includes("firewall redundancy")) return "Firewall redundancy";
  return reason;
}

function migrationHeadlineStatusLabel(status: MigrationHeadlineStatus): string {
  if (status === "pass") return "Pass";
  if (status === "partial") return "Partial";
  if (status === "fail") return "Fail";
  return "Unknown";
}

function migrationHeadlineStatusClass(status: MigrationHeadlineStatus): string {
  if (status === "pass") return "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300";
  if (status === "partial") return "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-300";
  if (status === "fail") return "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300";
  return "border-muted-foreground/20 text-muted-foreground";
}

function numericValue(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function AssetTable({
  config,
  clientId,
  siteId,
  scopeName,
  initialRows,
  projects,
  isAggregateView = false,
  availableSites = [],
  migrationHeadlines = [],
  migrationPreviousExperience = null,
  initialMigrationView = "all",
  initialClientComputeView = "all",
}: {
  config: AssetCategoryConfig;
  clientId: string;
  siteId?: string | null;
  scopeName: string;
  initialRows: AssetRow[];
  projects: ProjectOption[];
  isAggregateView?: boolean;
  availableSites?: { id: string; name: string }[];
  migrationHeadlines?: MigrationReadinessHeadline[];
  migrationPreviousExperience?: MigrationPreviousExperience | null;
  initialMigrationView?: "all" | MigrationPlatformFilter;
  initialClientComputeView?: "all" | "unmanaged";
}) {
  const router = useRouter();
  const topScrollRef = React.useRef<HTMLDivElement>(null);
  const tableScrollRef = React.useRef<HTMLDivElement>(null);
  const tableRef = React.useRef<HTMLTableElement>(null);
  const [rows, setRows] = React.useState<AssetRow[]>(initialRows);
  const [migrationView, setMigrationView] = React.useState<"all" | MigrationPlatformFilter>(initialMigrationView);
  const [clientComputeView, setClientComputeView] = React.useState<"all" | "unmanaged">(initialClientComputeView);
  const [visibleLimitState, setVisibleLimitState] = React.useState({
    key: `${config.slug}:${initialMigrationView}:${initialClientComputeView}:${initialRows.length}`,
    limit: INITIAL_VISIBLE_ROWS,
  });
  const [tableScrollWidth, setTableScrollWidth] = React.useState(0);
  const [previousExperience, setPreviousExperience] = React.useState({
    teamsWithGuests: migrationPreviousExperience?.teamsWithGuests?.toString() ?? "",
    classroomTeams: migrationPreviousExperience?.classroomTeams?.toString() ?? "",
    notes: migrationPreviousExperience?.notes ?? "",
  });
  const [manualMigrationFindings, setManualMigrationFindings] = React.useState<MigrationReadinessHeadline[]>(
    migrationHeadlines.filter((headline) => headline.isManual)
  );
  const [newManualFinding, setNewManualFinding] = React.useState({
    title: "",
    platform: "both" as "microsoft" | "google" | "both",
    status: "fail" as MigrationHeadlineStatus,
    detail: "",
    action: "",
  });

  async function handleCellSave(rowId: string, fieldKey: string, value: unknown) {
    // Optimistic update
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [fieldKey]: value } : r)));
    try {
      const res = await fetch(`/api/assets/${config.slug}/${rowId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [fieldKey]: value }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...updated } : r)));
      router.refresh();
    } catch {
      toast.error("Failed to save change");
      router.refresh();
    }
  }

  async function handleCreate(values: Record<string, unknown>) {
    try {
      const res = await fetch(`/api/assets/${config.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, siteId: siteId ?? undefined, ...values }),
      });
      if (!res.ok) throw new Error();
      const created = await res.json();
      setRows((prev) => [...prev, created]);
      toast.success("Item added");
      router.refresh();
    } catch {
      toast.error("Failed to add item");
    }
  }

  async function handleDelete(rowId: string) {
    if (!confirm("Delete this item?")) return;
    setRows((prev) => prev.filter((r) => r.id !== rowId));
    const res = await fetch(`/api/assets/${config.slug}/${rowId}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete item");
      router.refresh();
    } else {
      toast.success("Item deleted");
      router.refresh();
    }
  }

  async function savePreviousExperience(next = previousExperience) {
      if (config.slug !== "migration") return;
      const res = await fetch("/api/migration-previous-experience", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scopeId: siteId ?? clientId,
          clientId,
          siteId: siteId ?? undefined,
          teamsWithGuests: next.teamsWithGuests,
          classroomTeams: next.classroomTeams,
          notes: next.notes,
        }),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        toast.error(payload?.error ?? "Failed to save Microsoft migration findings");
        router.refresh();
        return;
      }

      toast.success("Microsoft migration findings saved");
      router.refresh();
  }

  async function addManualMigrationFinding() {
    if (config.slug !== "migration") return;
    const res = await fetch("/api/migration-critical-findings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scopeId: siteId ?? clientId,
        clientId,
        siteId: siteId ?? undefined,
        ...newManualFinding,
      }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      toast.error(payload?.error ?? "Failed to add critical finding");
      return;
    }

    const finding = await res.json();
    setManualMigrationFindings((current) => [
      ...current,
      {
        id: `manual-${finding.id}`,
        manualFindingId: finding.id,
        isManual: true,
        title: finding.title,
        platform: finding.platform,
        status: finding.status,
        detail: finding.detail,
        action: finding.action,
      },
    ]);
    setNewManualFinding({ title: "", platform: "both", status: "fail", detail: "", action: "" });
    toast.success("Critical finding added");
    router.refresh();
  }

  async function saveManualMigrationFinding(
    finding: MigrationReadinessHeadline,
    patch: Partial<Pick<MigrationReadinessHeadline, "title" | "platform" | "status" | "detail" | "action">>
  ) {
    if (!finding.manualFindingId) return;
    setManualMigrationFindings((current) =>
      current.map((item) => (item.manualFindingId === finding.manualFindingId ? { ...item, ...patch } : item))
    );
    const res = await fetch(`/api/migration-critical-findings/${finding.manualFindingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      toast.error(payload?.error ?? "Failed to save critical finding");
      router.refresh();
      return;
    }
    toast.success("Critical finding saved");
    router.refresh();
  }

  async function deleteManualMigrationFinding(finding: MigrationReadinessHeadline) {
    if (!finding.manualFindingId || !confirm("Delete this critical finding?")) return;
    setManualMigrationFindings((current) => current.filter((item) => item.manualFindingId !== finding.manualFindingId));
    const res = await fetch(`/api/migration-critical-findings/${finding.manualFindingId}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete critical finding");
      router.refresh();
      return;
    }
    toast.success("Critical finding deleted");
    router.refresh();
  }

  const migrationPlatformCounts = React.useMemo(
    () => ({
      microsoft: rows.filter((r) => migrationPlatformKey(r) === "microsoft").length,
      google: rows.filter((r) => migrationPlatformKey(r) === "google").length,
      other: rows.filter((r) => migrationPlatformKey(r) === "other").length,
    }),
    [rows]
  );

  const visibleRows = React.useMemo(() => {
    if (config.slug === "migration" && migrationView !== "all") {
      return rows.filter((r) => migrationPlatformKey(r) === migrationView);
    }
    if (config.slug === "client-compute" && clientComputeView === "unmanaged") {
      return rows.filter((r) => isUnmanagedDeviceCategory(String(r.deviceCategory ?? "")));
    }
    return rows;
  }, [clientComputeView, config.slug, migrationView, rows]);

  const visibleLimitKey = `${config.slug}:${migrationView}:${clientComputeView}:${visibleRows.length}`;
  const visibleLimit =
    visibleLimitState.key === visibleLimitKey ? visibleLimitState.limit : INITIAL_VISIBLE_ROWS;

  const visibleMigrationHeadlines = React.useMemo(() => {
    if (config.slug !== "migration") return [];
    const headlines = [
      ...manualMigrationFindings,
      ...migrationHeadlines.filter((headline) => !headline.isManual),
    ];
    if (migrationView === "all") return headlines;
    return headlines.filter((headline) => headline.platform === migrationView || headline.platform === "both");
  }, [config.slug, manualMigrationFindings, migrationHeadlines, migrationView]);
  const migrationHeadlineGroups = React.useMemo(() => {
    if (config.slug !== "migration" || migrationView !== "all") return [];
    const headlines = visibleMigrationHeadlines;
    return [
      {
        key: "microsoft",
        label: "Microsoft additional readiness checks",
        headlines: headlines.filter((headline) => headline.platform === "microsoft" || headline.platform === "both"),
      },
      {
        key: "google",
        label: "Google additional readiness checks",
        headlines: headlines.filter((headline) => headline.platform === "google" || headline.platform === "both"),
      },
    ];
  }, [config.slug, migrationView, visibleMigrationHeadlines]);

  const displayedRows = React.useMemo(
    () => visibleRows.slice(0, visibleLimit),
    [visibleLimit, visibleRows]
  );

  const tableGroups = React.useMemo(() => {
    if (config.slug === "data-infra") {
      return DATA_INFRA_TABLE_GROUPS.map((group) => {
        const matches = (row: AssetRow) =>
          classifyDataInfraSubtype({
            serverName: String(row.serverName ?? ""),
            physicalVirtual: row.physicalVirtual == null ? null : String(row.physicalVirtual),
            manufacturer: row.manufacturer == null ? null : String(row.manufacturer),
            model: row.model == null ? null : String(row.model),
            roleWorkload: row.roleWorkload == null ? null : String(row.roleWorkload),
            sourceSection: row.sourceSection == null ? null : String(row.sourceSection),
            currentQuantity: numericValue(row.currentQuantity),
          }) === group.key;
        return {
          ...group,
          totalRows: visibleRows.filter(matches).length,
          rows: displayedRows.filter(matches),
        };
      }).filter((group) => group.totalRows > 0);
    }

    if (config.slug === "network") {
      return NETWORK_TABLE_GROUPS.map((group) => {
        const matches = (row: AssetRow) =>
          classifyNetworkSubtype({
            assetType: String(row.assetType ?? ""),
            currentQuantity: numericValue(row.currentQuantity),
          }) === group.key;
        return {
          ...group,
          totalRows: visibleRows.filter(matches).length,
          rows: displayedRows.filter(matches),
        };
      }).filter((group) => group.totalRows > 0);
    }

    if (config.slug === "client-compute") {
      return CLIENT_COMPUTE_TABLE_GROUPS.map((group) => {
        const matches = (row: AssetRow) =>
          classifyClientComputeSubtype({
            deviceCategory: String(row.deviceCategory ?? ""),
            operatingSystem: row.operatingSystem == null ? null : String(row.operatingSystem),
            quantity: numericValue(row.quantity),
          }) === group.key;
        return {
          ...group,
          totalRows: visibleRows.filter(matches).length,
          rows: displayedRows.filter(matches),
        };
      }).filter((group) => group.totalRows > 0);
    }
    if (config.slug === "migration" && migrationView === "all") {
      return [
        { key: "microsoft", label: "Microsoft readiness" },
        { key: "google", label: "Google readiness" },
        { key: "other", label: "Other readiness" },
      ].map((group) => {
        const matches = (row: AssetRow) => migrationPlatformKey(row) === group.key;
        return {
          ...group,
          totalRows: visibleRows.filter(matches).length,
          rows: displayedRows.filter(matches),
        };
      }).filter((group) => group.totalRows > 0);
    }

    return null;
  }, [config.slug, displayedRows, migrationView, visibleRows]);

  const assetBreakdown = React.useMemo(() => {
    if (config.slug === "data-infra") {
      const counts = buildDataInfraBreakdown(
        rows.map((row) => ({
          serverName: String(row.serverName ?? ""),
          physicalVirtual: row.physicalVirtual == null ? null : String(row.physicalVirtual),
          manufacturer: row.manufacturer == null ? null : String(row.manufacturer),
          model: row.model == null ? null : String(row.model),
          roleWorkload: row.roleWorkload == null ? null : String(row.roleWorkload),
          sourceSection: row.sourceSection == null ? null : String(row.sourceSection),
          currentQuantity: numericValue(row.currentQuantity),
        }))
      );
      return {
        title: "Data infrastructure breakdown",
        items: [
          { label: "Physical servers", count: counts.physicalServers },
          { label: "Virtual machines", count: counts.virtualMachines },
          { label: "SAN switches", count: counts.sanSwitches },
          { label: "SAN storage", count: counts.sanStorage },
        ],
      };
    }

    if (config.slug === "network") {
      const counts = buildNetworkBreakdown(
        rows.map((row) => ({
          assetType: String(row.assetType ?? ""),
          name: row.name == null ? null : String(row.name),
          manufacturer: row.manufacturer == null ? null : String(row.manufacturer),
          model: row.model == null ? null : String(row.model),
          currentQuantity: numericValue(row.currentQuantity),
        }))
      );
      return {
        title: "Network breakdown",
        note: UBIQUITI_UNIFI_SUPPORT_NOTE,
        items: [
          { label: "Core switches", count: counts.coreSwitches },
          { label: "Edge switches", count: counts.edgeSwitches },
          { label: "Firewalls", count: counts.firewalls },
          { label: "Wi-Fi access points", count: counts.wifiAccessPoints },
        ],
      };
    }

    if (config.slug === "client-compute") {
      const counts = buildClientComputeBreakdown(
        rows.map((row) => ({
          deviceCategory: String(row.deviceCategory ?? ""),
          operatingSystem: row.operatingSystem == null ? null : String(row.operatingSystem),
          quantity: numericValue(row.quantity),
        }))
      );
      return {
        title: "Client compute breakdown",
        items: [
          { label: "Laptops", count: counts.laptops + counts.managedLaptops },
          { label: "Desktops", count: counts.desktops },
          { label: "Tablets", count: counts.tablets },
          { label: "iPads", count: counts.ipads },
          { label: "Screens", count: counts.screens },
          { label: "Chromebooks", count: counts.chromebooks },
          { label: "Other", count: counts.unmanaged + counts.other },
        ],
      };
    }

    return null;
  }, [config.slug, rows]);

  const dataInfraOsSummary = React.useMemo(() => {
    if (config.slug !== "data-infra") return null;
    return buildDataInfraOsSummary(
      rows.map((row) => ({
        serverName: row.serverName == null ? null : String(row.serverName),
        osHypervisor: row.osHypervisor == null ? null : String(row.osHypervisor),
        physicalVirtual: row.physicalVirtual == null ? null : String(row.physicalVirtual),
        manufacturer: row.manufacturer == null ? null : String(row.manufacturer),
        model: row.model == null ? null : String(row.model),
        roleWorkload: row.roleWorkload == null ? null : String(row.roleWorkload),
        sourceSection: row.sourceSection == null ? null : String(row.sourceSection),
        warrantyStatus: row.warrantyStatus == null ? null : String(row.warrantyStatus),
        warrantyExpiry: row.warrantyExpiry == null ? null : String(row.warrantyExpiry),
        endOfSupport: row.endOfSupport == null ? null : String(row.endOfSupport),
        endOfServiceLife: row.endOfServiceLife == null ? null : String(row.endOfServiceLife),
        currentQuantity: numericValue(row.currentQuantity),
      }))
    );
  }, [config.slug, rows]);

  const networkInfraSummary = React.useMemo(() => {
    if (config.slug !== "network") return null;
    return buildNetworkInfraSummary(
      rows.map((row) => ({
        assetType: row.assetType == null ? null : String(row.assetType),
        name: row.name == null ? null : String(row.name),
        manufacturer: row.manufacturer == null ? null : String(row.manufacturer),
        model: row.model == null ? null : String(row.model),
        warrantyStatus: row.warrantyStatus == null ? null : String(row.warrantyStatus),
        warrantyExpiry: row.warrantyExpiry == null ? null : String(row.warrantyExpiry),
        endOfSupport: row.endOfSupport == null ? null : String(row.endOfSupport),
        endOfServiceLife: row.endOfServiceLife == null ? null : String(row.endOfServiceLife),
        currentQuantity: numericValue(row.currentQuantity),
      }))
    );
  }, [config.slug, rows]);

  const clientComputeSummary = React.useMemo(() => {
    if (config.slug !== "client-compute") return null;
    return buildClientComputeSummary(
      rows.map((row) => ({
        deviceCategory: row.deviceCategory == null ? null : String(row.deviceCategory),
        manufacturer: row.manufacturer == null ? null : String(row.manufacturer),
        operatingSystem: row.operatingSystem == null ? null : String(row.operatingSystem),
        quantity: numericValue(row.quantity),
      }))
    );
  }, [config.slug, rows]);

  const unmanagedDeviceCount = React.useMemo(
    () => rows.filter((r) => isUnmanagedDeviceCategory(String(r.deviceCategory ?? ""))).length,
    [rows]
  );

  const flaggedCount = visibleRows.filter((r) => r.flagged).length;
  const warnedCount = visibleRows.filter((r) => !r.flagged && r.warnReasons).length;
  const healthyCount = visibleRows.length - flaggedCount - warnedCount;
  const flaggedPct = visibleRows.length > 0 ? Math.round((flaggedCount / visibleRows.length) * 100) : 0;
  const warnedPct = visibleRows.length > 0 ? Math.round((warnedCount / visibleRows.length) * 100) : 0;
  const reasonBreakdown = React.useMemo(() => {
    const flaggedReasons = new Map<string, number>();
    const warningReasons = new Map<string, number>();

    for (const row of visibleRows) {
      for (const reason of splitReasons(row.flagReasons)) {
        const bucket = summarizeReason(reason);
        flaggedReasons.set(bucket, (flaggedReasons.get(bucket) ?? 0) + 1);
      }
      for (const reason of splitReasons(row.warnReasons)) {
        const bucket = summarizeReason(reason);
        warningReasons.set(bucket, (warningReasons.get(bucket) ?? 0) + 1);
      }
    }

    return {
      flagged: [...flaggedReasons.entries()].sort((a, b) => b[1] - a[1]),
      warnings: [...warningReasons.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [visibleRows]);

  React.useEffect(() => {
    const updateWidth = () => setTableScrollWidth(tableRef.current?.scrollWidth ?? 0);
    updateWidth();

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateWidth);
    if (tableRef.current) observer?.observe(tableRef.current);
    window.addEventListener("resize", updateWidth);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, [displayedRows.length, config.fields.length, config.slug]);

  function syncHorizontalScroll(source: "top" | "table") {
    const top = topScrollRef.current;
    const table = tableScrollRef.current;
    if (!top || !table) return;
    if (source === "top" && table.scrollLeft !== top.scrollLeft) {
      table.scrollLeft = top.scrollLeft;
    }
    if (source === "table" && top.scrollLeft !== table.scrollLeft) {
      top.scrollLeft = table.scrollLeft;
    }
  }

  const tableColumnCount = config.fields.length + 4;

  function whyNotFlagged(row: AssetRow) {
    if (row.flagged) return "—";
    const warnings = splitReasons(row.warnReasons);
    if (warnings.length > 0) {
      return `Not flagged as critical, but warning present: ${warnings.join("; ")}`;
    }
    return "No current assessment rules matched for flagging.";
  }

  function renderAssetRow(row: AssetRow, index: number) {
    const rowSiteId = (row.siteId as string | null | undefined) ?? siteId ?? null;
    const rowProjects = projects.filter((project) =>
      rowSiteId ? project.siteId === rowSiteId : !project.siteId
    );
    const flaggedReasons = splitReasons(row.flagReasons);

    return (
      <TableRow
        key={row.id}
        className={cn(
          index % 2 === 0 ? "bg-background/65" : "bg-muted/[0.18]",
          row.flagged && "bg-destructive/6 hover:bg-destructive/10",
          !row.flagged && row.warnReasons && "bg-amber-50/80 hover:bg-amber-50 dark:bg-amber-950/20 dark:hover:bg-amber-950/30"
        )}
      >
        <TableCell className="sticky left-0 z-10 border-r border-border/50 bg-inherit text-center">
          {row.flagged && (
            <Tooltip>
              <TooltipTrigger render={<span />}>
                <AlertTriangle className="size-4 text-red-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p className="max-w-xs text-xs">{row.flagReasons}</p>
              </TooltipContent>
            </Tooltip>
          )}
          {!row.flagged && row.warnReasons && (
            <Tooltip>
              <TooltipTrigger render={<span />}>
                <Clock className="size-4 text-amber-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p className="max-w-xs text-xs">{row.warnReasons}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </TableCell>
        {config.fields.map((field) => (
          <TableCell key={field.key} className="p-1.5">
            <EditableCell
              key={`${row.id}:${field.key}:${String(row[field.key] ?? "")}`}
              field={field}
              value={row[field.key]}
              onSave={(value) => handleCellSave(row.id, field.key, value)}
            />
          </TableCell>
        ))}
        <TableCell className="max-w-[24rem] min-w-72 p-2 align-top">
          {flaggedReasons.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              {flaggedReasons.map((reason, reasonIndex) => (
                <span key={`${row.id}:flagged-reason:${reasonIndex}`} className="text-xs leading-snug text-foreground">
                  {reason}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </TableCell>
        <TableCell className="max-w-[24rem] min-w-72 p-2 align-top">
          <span className={cn("text-xs leading-snug", row.flagged ? "text-muted-foreground" : "text-foreground")}>
            {whyNotFlagged(row)}
          </span>
        </TableCell>
        <TableCell className="sticky right-0 z-10 border-l border-border/50 bg-inherit">
          <div className="flex items-center justify-end gap-1">
            <AddToProjectDialog
              itemTitle={String(row[config.titleField] ?? "Untitled item")}
              itemSubtitle={[row.manufacturer, row.model].filter(Boolean).join(" ")}
              itemId={row.id}
              sourceCategory={config.assessCategory}
              clientId={clientId}
              scopeId={String(rowSiteId ?? clientId)}
              siteId={rowSiteId}
              projects={rowProjects}
            />
            <Button variant="ghost" size="icon" className="rounded-xl" onClick={() => handleDelete(row.id)}>
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="inline-flex rounded-full border border-primary/15 bg-primary/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-primary">
            Asset workspace
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{config.label}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {visibleRows.length} item(s) &middot; {flaggedCount} flagged for attention
            {isAggregateView && " · aggregated across all sites"}
          </p>
        </div>
        {isAggregateView ? (
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <ImportDialog clientId={clientId} siteId={siteId ?? null} availableSites={availableSites} />
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300 sm:max-w-xs sm:text-right">
              Aggregate view — select a site in the import dialog or use the header to scope data to a specific site.
            </div>
          </div>
        ) : (
          <div className="glass-panel flex flex-col items-stretch gap-2 rounded-2xl p-2 sm:flex-row sm:items-center">
            <ImportDialog clientId={clientId} siteId={siteId ?? null} availableSites={availableSites} />
            <AddRowDialog
              fields={config.fields}
              categoryLabel={config.label}
              onCreate={handleCreate}
            />
          </div>
        )}
      </div>

      {assetBreakdown && (
        <div className="section-card p-4">
          <div className="mb-3">
            <p className="text-sm font-medium">{assetBreakdown.title}</p>
            <p className="text-xs text-muted-foreground">Counts are based on the current client/site scope.</p>
            {assetBreakdown.note && (
              <p className="mt-2 max-w-4xl text-xs leading-5 text-sky-700 dark:text-sky-300">{assetBreakdown.note}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
            {assetBreakdown.items.map((item) => (
              <div key={item.label} className="rounded-2xl border border-border/70 bg-background/70 p-3">
                <p className="text-xl font-semibold tabular-nums">{item.count}</p>
                <p className="mt-1 text-[11px] leading-tight text-muted-foreground">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {dataInfraOsSummary && <DataInfraOsSummaryCard summary={dataInfraOsSummary} />}
      {networkInfraSummary && <NetworkInfraSummaryCard summary={networkInfraSummary} />}
      {clientComputeSummary && <ClientComputeSummaryCard summary={clientComputeSummary} />}

      {config.slug === "migration" && (
        <div className="space-y-3">
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
            <span className="font-medium">Analysis / Remediation</span> means that after the audit, the technical engineer has requested further review and flagged that remediation may be required.
          </div>
          {migrationView !== "google" && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-semibold">Previous experience findings</p>
                  <p className="text-xs text-muted-foreground">
                    Microsoft migration readiness prompts that are not expected in the audit workbook.
                  </p>
                </div>
                <Badge variant="outline" className="w-fit border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300">
                  Microsoft only
                </Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">How many Teams have guests?</span>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={previousExperience.teamsWithGuests}
                    onChange={(event) =>
                      setPreviousExperience((current) => ({ ...current, teamsWithGuests: event.target.value }))
                    }
                    onBlur={() => savePreviousExperience()}
                    placeholder="Enter count"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">How many Classroom teams?</span>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={previousExperience.classroomTeams}
                    onChange={(event) =>
                      setPreviousExperience((current) => ({ ...current, classroomTeams: event.target.value }))
                    }
                    onBlur={() => savePreviousExperience()}
                    placeholder="Enter count"
                  />
                </label>
              </div>
              <label className="mt-3 block space-y-1.5 text-sm">
                <span className="font-medium">Notes</span>
                <Input
                  value={previousExperience.notes}
                  onChange={(event) => setPreviousExperience((current) => ({ ...current, notes: event.target.value }))}
                  onBlur={() => savePreviousExperience()}
                  placeholder="Optional context or evidence"
                />
              </label>
            </div>
          )}
          <div className="rounded-2xl border bg-card p-4">
            <div className="mb-4 flex flex-col gap-1">
              <p className="text-sm font-semibold">Manual critical migration findings</p>
              <p className="text-xs text-muted-foreground">
                Add site-specific migration blockers that should be highlighted at the top of the dashboard PDF rollup and readiness reports.
              </p>
            </div>
            <div className="grid gap-3 lg:grid-cols-[minmax(160px,1fr)_120px_120px]">
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Finding title</span>
                <Input
                  value={newManualFinding.title}
                  onChange={(event) => setNewManualFinding((current) => ({ ...current, title: event.target.value }))}
                  placeholder="e.g. Legacy Google Drive sharing risk"
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Platform</span>
                <select
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={newManualFinding.platform}
                  onChange={(event) => setNewManualFinding((current) => ({ ...current, platform: event.target.value as "microsoft" | "google" | "both" }))}
                >
                  <option value="both">Microsoft / Google</option>
                  <option value="microsoft">Microsoft</option>
                  <option value="google">Google</option>
                </select>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Status</span>
                <select
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={newManualFinding.status}
                  onChange={(event) => setNewManualFinding((current) => ({ ...current, status: event.target.value as MigrationHeadlineStatus }))}
                >
                  <option value="fail">Fail</option>
                  <option value="partial">Partial</option>
                  <option value="unknown">Unknown</option>
                  <option value="pass">Pass</option>
                </select>
              </label>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Detail</span>
                <Textarea
                  value={newManualFinding.detail}
                  onChange={(event) => setNewManualFinding((current) => ({ ...current, detail: event.target.value }))}
                  placeholder="Explain the evidence or issue found."
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Required action</span>
                <Textarea
                  value={newManualFinding.action}
                  onChange={(event) => setNewManualFinding((current) => ({ ...current, action: event.target.value }))}
                  placeholder="Explain what needs to happen before migration readiness is signed off."
                />
              </label>
            </div>
            <Button type="button" size="sm" className="mt-3 gap-2" onClick={addManualMigrationFinding}>
              <Plus className="size-4" />
              Add critical finding
            </Button>

            {manualMigrationFindings.length > 0 && (
              <div className="mt-5 space-y-3">
                {manualMigrationFindings.map((finding) => (
                  <div key={finding.id} className="rounded-xl border border-border/70 bg-background/70 p-3">
                    <div className="grid gap-3 lg:grid-cols-[minmax(160px,1fr)_120px_120px_auto]">
                      <Input
                        value={finding.title}
                        onChange={(event) =>
                          setManualMigrationFindings((current) =>
                            current.map((item) => (item.id === finding.id ? { ...item, title: event.target.value } : item))
                          )
                        }
                        onBlur={(event) => saveManualMigrationFinding(finding, { title: event.target.value })}
                      />
                      <select
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                        value={finding.platform}
                        onChange={(event) => saveManualMigrationFinding(finding, { platform: event.target.value as "microsoft" | "google" | "both" })}
                      >
                        <option value="both">Microsoft / Google</option>
                        <option value="microsoft">Microsoft</option>
                        <option value="google">Google</option>
                      </select>
                      <select
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                        value={finding.status}
                        onChange={(event) => saveManualMigrationFinding(finding, { status: event.target.value as MigrationHeadlineStatus })}
                      >
                        <option value="fail">Fail</option>
                        <option value="partial">Partial</option>
                        <option value="unknown">Unknown</option>
                        <option value="pass">Pass</option>
                      </select>
                      <Button type="button" variant="ghost" size="icon" onClick={() => deleteManualMigrationFinding(finding)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <Textarea
                        value={finding.detail}
                        onChange={(event) =>
                          setManualMigrationFindings((current) =>
                            current.map((item) => (item.id === finding.id ? { ...item, detail: event.target.value } : item))
                          )
                        }
                        onBlur={(event) => saveManualMigrationFinding(finding, { detail: event.target.value })}
                      />
                      <Textarea
                        value={finding.action}
                        onChange={(event) =>
                          setManualMigrationFindings((current) =>
                            current.map((item) => (item.id === finding.id ? { ...item, action: event.target.value } : item))
                          )
                        }
                        onBlur={(event) => saveManualMigrationFinding(finding, { action: event.target.value })}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {migrationHeadlineGroups.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {migrationHeadlineGroups.map((group) => (
                <div key={group.key} className="rounded-2xl border bg-card p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">{group.label}</p>
                    <Badge variant="secondary" className="rounded-full">
                      {group.headlines.length} check{group.headlines.length === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    {group.headlines.map((headline) => (
                      <div key={headline.id} className="rounded-xl border border-border/70 bg-background/70 p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold">{headline.title}</p>
                            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                              {headline.platform === "both" ? "Microsoft / Google" : headline.platform}
                            </p>
                          </div>
                          <Badge variant="outline" className={cn("shrink-0", migrationHeadlineStatusClass(headline.status))}>
                            {migrationHeadlineStatusLabel(headline.status)}
                          </Badge>
                          {headline.isManual && (
                            <Badge variant="outline" className="border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300">
                              Manual
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{headline.detail}</p>
                        {headline.status !== "pass" && <p className="mt-2 text-xs font-medium">{headline.action}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : visibleMigrationHeadlines.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {visibleMigrationHeadlines.map((headline) => (
                <div key={headline.id} className="rounded-2xl border bg-card p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{headline.title}</p>
                      <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                        {headline.platform === "both" ? "Microsoft / Google" : headline.platform}
                      </p>
                    </div>
                    <Badge variant="outline" className={cn("shrink-0", migrationHeadlineStatusClass(headline.status))}>
                      {migrationHeadlineStatusLabel(headline.status)}
                    </Badge>
                    {headline.isManual && (
                      <Badge variant="outline" className="border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300">
                        Manual
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{headline.detail}</p>
                  {headline.status !== "pass" && <p className="mt-2 text-xs font-medium">{headline.action}</p>}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {config.slug === "migration" && rows.length > 0 && (
        <Tabs value={migrationView} onValueChange={(v) => setMigrationView(v as "all" | MigrationPlatformFilter)}>
          <TabsList className="glass-panel rounded-2xl p-1">
            <TabsTrigger value="all">All ({rows.length})</TabsTrigger>
            <TabsTrigger value="microsoft">Microsoft ({migrationPlatformCounts.microsoft})</TabsTrigger>
            <TabsTrigger value="google">Google ({migrationPlatformCounts.google})</TabsTrigger>
            <TabsTrigger value="other">Other ({migrationPlatformCounts.other})</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {config.slug === "client-compute" && rows.length > 0 && (
        <Tabs value={clientComputeView} onValueChange={(v) => setClientComputeView(v as "all" | "unmanaged")}>
          <TabsList className="glass-panel rounded-2xl p-1">
            <TabsTrigger value="all">All ({rows.length})</TabsTrigger>
            <TabsTrigger value="unmanaged">Unmanaged ({unmanagedDeviceCount})</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {visibleRows.length > 0 && (
        <div className="section-card p-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(220px,360px)] lg:items-center">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                <p className="text-lg font-semibold tabular-nums">{visibleRows.length}</p>
                <p className="text-[11px] text-muted-foreground">Total items</p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                <p className="text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{healthyCount}</p>
                <p className="text-[11px] text-muted-foreground">Healthy</p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                <p className="text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-400">{warnedCount}</p>
                <p className="text-[11px] text-muted-foreground">Attention soon</p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                <p className="text-lg font-semibold tabular-nums text-red-600 dark:text-red-400">{flaggedCount}</p>
                <p className="text-[11px] text-muted-foreground">Immediate action</p>
              </div>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Estate health</p>
                <span className="text-xs text-muted-foreground">{flaggedPct}% unhealthy</span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-emerald-500" style={{ width: `${100 - flaggedPct - warnedPct}%` }} />
                <div className="h-full bg-amber-400" style={{ width: `${warnedPct}%` }} />
                <div className="h-full bg-red-500" style={{ width: `${flaggedPct}%` }} />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Green is healthy, amber needs review soon, red is ready for remediation planning.
              </p>
            </div>
          </div>
        </div>
      )}
      {(reasonBreakdown.flagged.length > 0 || reasonBreakdown.warnings.length > 0) && (
        <div className="section-card space-y-3 p-4">
          <div>
            <p className="text-sm font-medium">Why items are highlighted</p>
            <p className="text-xs text-muted-foreground">The most common lifecycle and risk triggers in this view.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {reasonBreakdown.flagged.map(([reason, count]) => (
              <Badge key={`flag-${reason}`} variant="destructive" className="rounded-full">
                {reason}: {count}
              </Badge>
            ))}
            {reasonBreakdown.warnings.map(([reason, count]) => (
              <Badge key={`warn-${reason}`} className="rounded-full bg-amber-500 hover:bg-amber-500 text-white">
                {reason}: {count}
              </Badge>
            ))}
          </div>
        </div>
      )}

      <div className="section-card overflow-visible">
        <div
          ref={topScrollRef}
          className="sticky top-0 z-30 overflow-x-auto overflow-y-hidden rounded-t-2xl border-b border-border/70 bg-card/95 shadow-sm"
          onScroll={() => syncHorizontalScroll("top")}
          aria-label="Asset table horizontal scroll"
          title="Scroll the table left and right from here"
        >
          <div className="flex items-center px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground" style={{ width: tableScrollWidth, height: 22 }}>
            Scroll table
          </div>
        </div>
        <div ref={tableScrollRef} className="overflow-x-auto" onScroll={() => syncHorizontalScroll("table")}>
        <Table ref={tableRef} className="min-w-max">
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-20 w-12 bg-muted/95"></TableHead>
              {config.fields.map((field) => (
                <TableHead
                  key={field.key}
                  className="sticky top-0 z-10 bg-muted/95 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground"
                >
                  {field.label}
                </TableHead>
              ))}
              <TableHead className="sticky top-0 z-10 w-72 bg-muted/95 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Flagged reason
              </TableHead>
              <TableHead className="sticky top-0 z-10 w-72 bg-muted/95 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Why not flagged
              </TableHead>
              <TableHead className="sticky right-0 z-20 w-24 bg-muted/95 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={tableColumnCount} className="text-center text-muted-foreground py-8">
                  {config.slug === "migration" && migrationView !== "all"
                    ? `No ${migrationView} migration items in this view yet.`
                    : config.slug === "client-compute" && clientComputeView === "unmanaged"
                      ? "No unmanaged client compute devices in this view."
                    : "No items yet. Add one manually or import an audit spreadsheet."}
                </TableCell>
              </TableRow>
            )}
            {tableGroups
              ? tableGroups.map((group) => (
                  <React.Fragment key={group.key}>
                    <TableRow className="bg-muted/70 hover:bg-muted/70">
                      <TableCell colSpan={tableColumnCount} className="sticky left-0 z-20 px-4 py-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                            {group.label}
                          </span>
                          <Badge variant="secondary" className="rounded-full text-[10px]">
                            {group.totalRows} item{group.totalRows === 1 ? "" : "s"}
                          </Badge>
                          {group.rows.length < group.totalRows && (
                            <span className="text-[11px] text-muted-foreground">
                              {group.rows.length} currently loaded
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                    {group.rows.map((row, index) => renderAssetRow(row, index))}
                  </React.Fragment>
                ))
              : displayedRows.map((row, index) => renderAssetRow(row, index))}
          </TableBody>
        </Table>
        </div>
      </div>
      {displayedRows.length < visibleRows.length && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() =>
              setVisibleLimitState((current) => ({
                key: visibleLimitKey,
                limit: (current.key === visibleLimitKey ? current.limit : INITIAL_VISIBLE_ROWS) + INITIAL_VISIBLE_ROWS,
              }))
            }
          >
            Load more ({visibleRows.length - displayedRows.length} remaining)
          </Button>
        </div>
      )}
      {(flaggedCount > 0 || warnedCount > 0) && (
        <div className="flex items-center gap-2 flex-wrap">
          {flaggedCount > 0 && (
            <><Badge variant="destructive">{flaggedCount} unhealthy</Badge>
            <span className="text-xs text-muted-foreground">
              Unhealthy items need attention — use the project icon to add to a project.
            </span></>
          )}
          {warnedCount > 0 && (
            <><Badge className="bg-amber-500 hover:bg-amber-500 text-white">{warnedCount} attention</Badge>
            <span className="text-xs text-muted-foreground">
              Items approaching expiry — review within 90 days.
            </span></>
          )}
        </div>
      )}
    </div>
  );
}
