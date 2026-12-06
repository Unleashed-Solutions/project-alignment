import "server-only";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { posix } from "node:path";
import JSZip from "jszip";
import { WorkflowError } from "@/lib/workflow-input";
import { quoteSelection } from "@/lib/quote-selections";
import { PROPOSAL_MASTER_HASH, proposalTemplate, proposalChunks, proposalSellTotals, proposalFieldLabel, type NativeProposal, type ProposalPage, type ProposalQuote } from "@/lib/proposal";
import { quoteAmounts } from "@/lib/commercial";

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const decode = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const slidePath = (slide: number) => `ppt/slides/slide${slide}.xml`;
const shapePattern = /<p:sp>([\s\S]*?)<\/p:sp>/g;
const shapeId = (shape: string) => Number(shape.match(/<p:cNvPr\b[^>]*\bid="(\d+)"/)?.[1]);
const plainText = (shape: string) => [...shape.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map(match => decode(match[1])).join(" ").trim();
async function xml(zip: JSZip, name: string) {
  const part = zip.file(name);
  if (!part) throw new WorkflowError("The approved master is incomplete; no substitute deck was generated.", 500);
  return part.async("string");
}
export async function loadProposalMaster() {
  const path = process.env.ALIGN_IQ_PROPOSAL_MASTER_PATH;
  if (!path) throw new WorkflowError("Native proposal master is not configured. The saved draft remains available.", 503);
  let bytes: Buffer;
  try { bytes = await readFile(path); }
  catch (error) {
    if (error && typeof error === "object" && "code" in error && ["ENOENT", "EACCES"].includes(String(error.code))) throw new WorkflowError("The configured native proposal master is unavailable. No substitute deck was generated.", 503);
    throw error;
  }
  if (createHash("sha256").update(bytes).digest("hex") !== PROPOSAL_MASTER_HASH) throw new WorkflowError("The configured master does not match the approved template version. Existing snapshots have not been changed.", 409);
  return JSZip.loadAsync(bytes, { checkCRC32: true });
}
async function texts(zip: JSZip, slide: number) {
  return Object.fromEntries([...((await xml(zip, slidePath(slide))).matchAll(shapePattern))].map(match => [shapeId(match[0]), plainText(match[0])]));
}
export async function proposalDefaults(zip: JSZip, clientId: string): Promise<NativeProposal> {
  const [who, services] = await Promise.all([texts(zip, 2), texts(zip, 10)]);
  return { version: 1, masterHash: PROPOSAL_MASTER_HASH, clientId,
    who: [who[49], who[50]].join("\n\n"), ourServices: [services[13], services[17], services[21]],
    heard: "", recommend: "", pricingNote: "", quote: null, services: [], additional: [] };
}
export async function defaultProposalPage(zip: JSZip, template: number, title?: string): Promise<ProposalPage> {
  const definition = proposalTemplate(template), source = await texts(zip, template);
  return { template, title: title ?? definition.title, quoteIndex: null,
    fields: Object.fromEntries(definition.fields.map(field => [field,
      template === 60 || [20, 21].includes(field) || template === 30 && [14, 18].includes(field) || template === 31 && [14, 16].includes(field) ? "" : source[field] ?? ""])) };
}
const catalogueTemplates: Record<string, number> = {
  "workshop:ai-data-readiness": 27, "workshop:ai-copilot-adoption": 28,
  "workshop:backup-business-continuity": 66, "workshop:msp-it-services-evaluation": 67,
  "workshop:iso-27001": 69,
  "workshop:cyber-essentials-full": 30, "workshop:cyber-essentials-plus": 31,
  "workshop:m365-hardening": 70, "workshop:core-it-policy": 71,
  "managed:rmm": 33, "managed:ispm": 34, "managed:edr": 35,
  "managed:email-security": 36, "managed:m365-backup": 37, "managed:security-awareness-training": 38,
};
export async function proposalPagesForQuote(zip: JSZip, source: ProposalQuote) {
  return Promise.all(source.rows.map(async row => {
    const selection = quoteSelection(row.catalogueId), template = catalogueTemplates[row.catalogueId ?? ""] ?? 60;
    const title = selection?.label ?? (row.description.length <= 100 ? row.description : `Custom quoted service ${row.index + 1}`);
    const page = await defaultProposalPage(zip, template, title);
    page.quoteIndex = row.index;
    if (template === 60) {
      if (selection?.annualDays) {
        const generic = await texts(zip, selection.offering === "FRACTIONAL_CTO" ? 12 : 14);
        page.fields["32"] = generic[selection.offering === "FRACTIONAL_CTO" ? 32 : 11];
      }
      page.fields["34"] = row.description + (selection?.annualDays ? `\nYearly allowance: ${selection.annualDays} days per year. Partial-term allocation is not specified.` : "");
    } else page.fields[String(template >= 33 && template <= 38 ? 21 : 20)] = row.description;
    return page;
  }));
}
function scrub(xml: string) {
  return xml.replace(/<p:cNvPr\b[^>]*>/g, tag => tag.replace(/\b(name|descr|title)="[^"]*"/g, '$1=""'))
    .replace(/(<p:cSld)\s+name="[^"]*"/g, "$1")
    .replace(/<(?:a|p):extLst>[\s\S]*?<\/(?:a|p):extLst>/g, "")
    .replace(/<a:hlink(?:Click|MouseOver)\b[^>]*(?:\/>|>[\s\S]*?<\/a:hlink(?:Click|MouseOver)>)/g, "");
}
function replaceShapeText(shape: string, text: string) {
  let first = true;
  const updated = shape.replace(/<a:t>[\s\S]*?<\/a:t>/g, () => {
    const result = `<a:t>${first ? escape(text.replace(/\r?\n/g, " ")) : ""}</a:t>`;
    first = false; return result;
  });
  if (first && text) throw new WorkflowError("A native text placeholder is missing; no substitute slide was generated.", 500);
  return updated.replace(/<a:bodyPr\b([^>]*?)\/>/g, "<a:bodyPr$1><a:normAutofit/></a:bodyPr>")
    .replace(/(<a:bodyPr\b[^>]*>)([\s\S]*?)(<\/a:bodyPr>)/g, (_, start: string, body: string, end: string) =>
      start + body.replace(/<a:(?:noAutofit|normAutofit|spAutoFit)\b[^>]*\/>/g, "") + "<a:normAutofit/>" + end);
}
type NativeSlide = { template: number; values: Record<string, string>; omit?: number[] };
const money = (pence: number | null) => pence === null ? "Not provided" : new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
function priceSlides(data: NativeProposal): NativeSlide[] {
  const rows = data.quote?.rows ?? [];
  const groups = [
    rows.filter(row => row.billing === "MONTHLY" && ["FRACTIONAL_CTO", "FRACTIONAL_CISO"].includes(row.offering ?? "")),
    rows.filter(row => row.billing === "MONTHLY" && row.catalogueId === "support:base"),
    rows.filter(row => row.billing === "MONTHLY" && row.offering === "MANAGED_SERVICE" && row.catalogueId !== "support:base"),
    rows.filter(row => row.billing === "MONTHLY" && !["FRACTIONAL_CTO", "FRACTIONAL_CISO", "MANAGED_SERVICE"].includes(row.offering ?? "")),
    rows.filter(row => row.billing !== "MONTHLY"),
  ];
  const count = Math.max(1, ...groups.map((group, index) => Math.ceil(group.length / (index === 4 ? 2 : 3))));
  const totals = proposalSellTotals(data.quote);
  const lineAmount = (row: typeof rows[number]) => {
    if (!row.billing) return null;
    const value = quoteAmounts({ version: 1, termMonths: data.quote?.termMonths ?? null, taxNote: "", lines: [{ ...row, unitCostPence: null }] });
    return row.billing === "MONTHLY" ? value.monthlySellPence : value.upfrontSellPence;
  };
  const termAmount = (value: number | null) => {
    if (value === null || !data.quote?.termMonths) return null;
    const total = BigInt(value) * BigInt(data.quote.termMonths);
    if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new WorkflowError("A selected term price is too large to calculate safely.");
    return Number(total);
  };
  const triplets = [
    [[49, 50, 51], [52, 53, 54], [13, 14, 15]],
    [[63, 64, 65], [66, 67, 68], [69, 70, 71]],
    [[80, 81, 82], [83, 84, 85], [86, 87, 88]],
    [[97, 98, 99], [100, 101, 102], [103, 104, 105]],
  ];
  return Array.from({ length: count }, (_, page) => {
    const values: Record<string, string> = {
      4: "PRICING / SELECTED SCOPE", 5: "Pricing",
      29: `Client SELL figures only. Term: ${data.quote?.termMonths ?? "not provided"} months. No tax assumption is inferred.`,
      46: "FRACTIONAL C-SUITE", 60: "CORE IT SUPPORT", 77: "MANAGED SERVICES", 94: "OTHER MONTHLY SERVICES",
      111: "ONE-OFF SERVICES", 8: "SELL", 117: "SELECTED SCOPE TOTALS",
      118: "MONTHLY", 119: money(totals.monthly), 120: "MONTHLY x TERM", 121: money(termAmount(totals.monthly)),
      122: "ONE-OFF", 123: money(totals.upfront), 125: "WHOLE CONTRACT", 126: money(totals.term),
      127: "CONTRACT MONTHS", 128: String(data.quote?.termMonths ?? "Not provided"),
    };
    groups.slice(0, 4).forEach((group, index) => {
      const headingIds = [[47, 48], [61, 62], [78, 79], [95, 96]][index];
      values[headingIds[0]] = "MONTHLY"; values[headingIds[1]] = "TERM";
      const selected = group.slice(page * 3, page * 3 + 3);
      selected.forEach((row, line) => {
        const ids = triplets[index][line], amount = lineAmount(row);
        values[ids[0]] = data.services.find(item => item.quoteIndex === row.index)?.title ?? row.description;
        values[ids[1]] = money(amount); values[ids[2]] = money(termAmount(amount));
      });
      if (selected.length) {
        const ids = [[56, 57, 58], [73, 74, 75], [90, 91, 92], [107, 108, 109]][index];
        const amounts = selected.map(lineAmount), sum = amounts.some(amount => amount === null) ? null : amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0);
        values[ids[0]] = "PAGE SUBTOTAL"; values[ids[1]] = money(sum); values[ids[2]] = money(termAmount(sum));
      }
    });
    const oneOff = groups[4].slice(page * 2, page * 2 + 2);
    oneOff.forEach((row, index) => {
      values[index ? 11 : 9] = data.services.find(item => item.quoteIndex === row.index)?.title ?? row.description;
      values[index ? 12 : 10] = money(lineAmount(row));
    });
    if (oneOff.length) {
      const amounts = oneOff.map(lineAmount);
      values[115] = "PAGE SUBTOTAL";
      values[116] = money(amounts.some(amount => amount === null) ? null : amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0));
    }
    values[3] = `Pricing ${page + 1}/${count}. Totals cover ALL selected items, not only this page.`;
    return { template: 22, values };
  });
}
function narrative(text: string, heading: string): NativeSlide[] {
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining) {
    const cut = remaining.length <= 400 ? remaining.length : Math.max(remaining.lastIndexOf(" ", 400), 200);
    chunks.push(remaining.slice(0, cut)); remaining = remaining.slice(cut).trim();
  }
  return proposalChunks(chunks.length ? chunks : [""], 4).map(parts => {
    const values: Record<string, string> = { 4: heading.toUpperCase(), 5: heading };
    parts.forEach((part, index) => { values[[30, 34, 38, 45][index]] = String(index + 1).padStart(2, "0"); values[[32, 36, 40, 47][index]] = part; });
    return { template: 5, values };
  });
}
function textChunks(text: string, limit: number) {
  const parts: string[] = [];
  let remaining = text;
  while (remaining.length > limit) {
    const space = remaining.lastIndexOf(" ", limit), cut = space > limit / 2 ? space : limit;
    parts.push(remaining.slice(0, cut)); remaining = remaining.slice(cut).trimStart();
  }
  parts.push(remaining);
  return parts;
}
export async function proposalSlides(zip: JSZip, data: NativeProposal): Promise<NativeSlide[]> {
  const [who, services] = await Promise.all([texts(zip, 2), texts(zip, 10)]);
  const whoCut = data.who.length > 600 ? Math.max(data.who.lastIndexOf(" ", 600), 400) : data.who.length;
  const whoParts = [data.who.slice(0, whoCut), data.who.slice(whoCut).trim()];
  const result: NativeSlide[] = [
    { template: 2, values: { 4: who[4], 5: who[5], 46: who[46], 47: who[47], 49: whoParts[0] ?? "", 50: whoParts.slice(1).join(" ") } },
    ...narrative(data.heard, "What we heard"),
    { template: 10, values: { 6: "OUR SERVICES", 7: services[7], 11: services[11], 12: services[12], 13: data.ourServices[0], 15: services[15], 16: services[16], 17: data.ourServices[1], 19: services[19], 20: services[20], 21: data.ourServices[2] } },
    ...narrative(data.recommend, "What we recommend"),
  ];
  const slots = [[60, 61], [64, 65], [68, 69], [94, 95], [98, 99], [102, 103]];
  proposalChunks(data.services, 6).forEach((pages, offset) => {
    const values: Record<string, string> = { 4: "WHAT WE RECOMMEND", 5: "Your recommended services", 56: "SELECTED", 57: "SCOPE" };
    pages.forEach((page, index) => { values[slots[index][0]] = String(offset * 6 + index + 1); values[slots[index][1]] = page.title; });
    const nativeSlotShapes = [[58, 59, 60, 61, 48], [62, 63, 64, 65, 49], [66, 67, 68, 69, 50], [70, 71, 94, 95, 51], [96, 97, 98, 99, 52], [100, 101, 102, 103, 53]];
    result.push({ template: 13, values, omit: nativeSlotShapes.slice(pages.length).flat() });
  });
  result.push(...priceSlides(data));
  if (data.pricingNote.trim()) result.push(...narrative(data.pricingNote, "Pricing / client notes"));
  const serviceSlides = (page: ProposalPage, additional: boolean, index: number): NativeSlide[] => {
    const fields = { ...page.fields }, overflow: { label: string; text: string }[] = [];
    const managed = page.template >= 33 && page.template <= 38 || page.template >= 72;
    for (const [field, text] of Object.entries(fields)) {
      const limit = page.template === 60 ? field === "32" ? 220 : 800 : managed ? field === "8" ? 350 : 500 : field === "10" ? 120 : field === "11" ? 400 : 250;
      const parts = textChunks(text, limit);
      fields[field] = parts[0];
      const tail = parts.slice(1).join(" ");
      for (const continuation of textChunks(tail, 800).filter(Boolean)) overflow.push({ label: proposalFieldLabel(field, page.template), text: continuation });
    }
    const unquoted = !!data.quote && page.quoteIndex === null;
    const heading = additional ? "ADDITIONAL SERVICES / NOT INCLUDED" : unquoted ? "RECOMMENDED SERVICE / NOT IN SELECTED QUOTE" : "YOUR RECOMMENDED SERVICES";
    const first: NativeSlide = { template: page.template, values: {
      ...fields, 4: heading,
      5: page.title,
      ...(page.template === 60 ? { 30: String(index + 1).padStart(2, "0"), 31: "SERVICE / OPPORTUNITY", 33: "CLIENT SCOPE" } : {
        7: additional ? "OPTIONAL / NOT INCLUDED IN THE SELECTED QUOTE" : "SELECTED SCOPE / REVIEW BEFORE ISSUE" }),
      ...(page.template === 60 ? {} :
        page.template >= 33 && page.template <= 38 || page.template >= 72 ? { 12: "PLATFORM CAPABILITY", 16: "MANAGED SCOPE", 20: "CLIENT SCOPE" } : { 12: "WHAT UNLEASHED WOULD DO" }),
    },
    omit: managed ? [3, 9, 22, 24, 27, 28, 29] : undefined };
    return [first, ...overflow.map(part => ({ template: 60, values: { 4: heading, 5: `${page.title} - continued`,
      30: String(index + 1).padStart(2, "0"), 31: "SERVICE SCOPE", 32: "Scope continued", 33: `${part.label.toUpperCase()} / CONTINUED`, 34: part.text } }))];
  };
  result.push(...data.services.flatMap((page, index) => serviceSlides(page, false, index)));
  if (data.additional.length) {
    result.push(...proposalChunks(data.additional, 5).map((pages, offset) => {
      const values: Record<string, string> = { 4: "ADDITIONAL SERVICES", 5: "Optional services",
        29: "Optional services.",
        41: "Additional services are not included in the selected quote scope or totals." };
      pages.forEach((page, index) => { values[[32, 34, 36, 38, 40][index]] = `${String(offset * 5 + index + 1).padStart(2, "0")} / ${page.title}`; });
      return { template: 57, values, omit: [[31, 32], [33, 34], [35, 36], [37, 38], [39, 40]].slice(pages.length).flat() };
    }));
    result.push(...data.additional.flatMap((page, index) => serviceSlides(page, true, index)));
  }
  return result;
}
const relsPath = (part: string) => `${posix.dirname(part)}/_rels/${posix.basename(part)}.rels`;
const relationshipTags = (content: string) => [...content.matchAll(/<Relationship\b[^>]*\/>/g)].map(match => match[0]);
const attribute = (tag: string, key: string) => tag.match(new RegExp(`\\b${key}="([^"]*)"`))?.[1] ?? "";
const allowedRelationships = new Set(["slideMaster", "slideLayout", "theme", "image", "tableStyles", "presProps"]);

export async function exportNativeProposal(zip: JSZip, data: NativeProposal, clientLabel: string) {
  const slides = await proposalSlides(zip, data), out = new JSZip();
  if (slides.length > 500) throw new WorkflowError("This proposal exceeds 500 native slides. Shorten the copy or split the proposal; its saved content is unchanged.");
  const copied = new Set<string>();
  async function copyRelationships(source: string, destination = source) {
    const file = zip.file(relsPath(source));
    if (!file) return;
    const tags = relationshipTags(await file.async("string")).filter(tag =>
      attribute(tag, "TargetMode") !== "External" && allowedRelationships.has(attribute(tag, "Type").split("/").pop() ?? ""));
    for (const tag of tags) await copyPart(posix.normalize(posix.join(posix.dirname(source), attribute(tag, "Target"))));
    out.file(relsPath(destination), `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${tags.join("")}</Relationships>`);
  }
  async function copyPart(part: string) {
    if (copied.has(part)) return;
    copied.add(part);
    const file = zip.file(part);
    if (!file) throw new WorkflowError("A native template dependency is missing.", 500);
    const bytes = await file.async("nodebuffer");
    out.file(part, part.endsWith(".xml") ? scrub(bytes.toString("utf8")).replace(/<a:t>[\s\S]*?<\/a:t>/g, "<a:t></a:t>") : bytes);
    await copyRelationships(part);
  }
  await copyRelationships("ppt/presentation.xml");
  const presentationRelationships = out.file("ppt/_rels/presentation.xml.rels");
  if (!presentationRelationships) throw new WorkflowError("Native presentation relationships are missing.", 500);
  let relationships = await presentationRelationships.async("string");
  const slideIds: string[] = [];
  for (const [index, slide] of slides.entries()) {
    const source = slidePath(slide.template), destination = `ppt/slides/proposal${index + 1}.xml`;
    const values = { ...slide.values };
    const footer = [2, 5, 13, 22, 57, 60].includes(slide.template) ? 3 : slide.template === 10 ? 5 :
      slide.template >= 33 && slide.template <= 38 || slide.template >= 72 ? 25 : 23;
    values[String(footer)] = `${clientLabel} | UNLEASHED | ${index + 1}/${slides.length}` + (slide.template === 22 ? ` | ${slide.values[3]}${data.quote ? ` | Quote ${data.quote.id} / r${data.quote.revision}` : ""}` : "");
    const retainedShapes: string[] = [];
    const raw = (await xml(zip, source)).replace(/<p:graphicFrame\b[^>]*>[\s\S]*?<\/p:graphicFrame>/g, "")
      .replace(/<p:cxnSp>([\s\S]*?)<\/p:cxnSp>/g, shape => slide.omit?.includes(shapeId(shape)) ? "" : shape);
    const body = raw.replace(shapePattern, shape => {
      if (slide.omit?.includes(shapeId(shape))) return "";
      const top = Number(shape.match(/<a:off\b[^>]*\by="(\d+)"/)?.[1]);
      if (slide.template === 60 && top >= 4000000 && ![3, 7].includes(shapeId(shape))) return "";
      const fitted = slide.template === 60 && shapeId(shape) === 34 ? shape.replace(/(<a:ext\b[^>]*\bcx="\d+"\s+cy=")\d+"/, (_, prefix: string) => prefix + '2200000"') :
        slide.template === 60 && shapeId(shape) === 32 ? shape.replace(/\bsz="\d+"/g, 'sz="2000"') : shape;
      retainedShapes.push(replaceShapeText(fitted, values[String(shapeId(shape))] ?? ""));
      return `__PROPOSAL_SHAPE_${retainedShapes.length - 1}__`;
    }).replace(/<a:t\b[^>]*>[\s\S]*?<\/a:t>/g, "<a:t></a:t>");
    const compiled = scrub(body.replace(/__PROPOSAL_SHAPE_(\d+)__/g, (_, position: string) => retainedShapes[Number(position)]));
    out.file(destination, compiled);
    await copyRelationships(source, destination);
    const relationId = `rIdProposal${index + 1}`;
    relationships = relationships.replace("</Relationships>", `<Relationship Id="${relationId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/proposal${index + 1}.xml"/></Relationships>`);
    slideIds.push(`<p:sldId id="${256 + index}" r:id="${relationId}"/>`);
  }
  out.file("ppt/_rels/presentation.xml.rels", relationships);
  out.file("ppt/presentation.xml", scrub(await xml(zip, "ppt/presentation.xml"))
    .replace(/<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/, `<p:sldIdLst>${slideIds.join("")}</p:sldIdLst>`)
    .replace(/<p:(?:notesMasterIdLst|custShowLst)>[\s\S]*?<\/p:(?:notesMasterIdLst|custShowLst)>/g, ""));
  out.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>');
  const types = await xml(zip, "[Content_Types].xml");
  const defaults = [...types.matchAll(/<Default\b[^>]*\/>/g)].map(match => match[0]).join("");
  const overrides = [...types.matchAll(/<Override\b[^>]*\/>/g)].filter(match => out.file(attribute(match[0], "PartName").replace(/^\//, ""))).map(match => match[0]).join("");
  out.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${defaults}${overrides}${slides.map((_, index) => `<Override PartName="/ppt/slides/proposal${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("")}</Types>`);
  return out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
