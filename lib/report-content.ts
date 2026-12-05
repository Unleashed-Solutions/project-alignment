import type { AssetCategorySlug } from "@/lib/asset-config";
import type {
  NetworkStrategyFindings,
  DataInfraStrategyFindings,
  ClientComputeStrategyFindings,
  CyberStrategyFindings,
  SoftwareStrategyFindings,
} from "@/lib/vcto-analysis";

/**
 * Static advisory copy for the full audit PDF report. Each asset category
 * (plus the Unleashed Assessment and Roadmap "sections") gets a short
 * narrative that explains what the flagged findings mean in plain English,
 * the risk of doing nothing, and a concrete 90-day / 12-month / 2-year
 * action plan (the 2-year horizon matches a typical vCTO engagement term).
 * The counts passed in are woven into the copy so it reads as a live
 * assessment rather than generic boilerplate. Where live vCTO strategy
 * findings are available (Wi-Fi 7 readiness, SaaS/Azure migration
 * candidates, Windows 11 standard, cyber tool consolidation, software
 * consolidation) they're folded in too, so the roadmap reflects the actual
 * estate rather than generic advice alone.
 */

export interface SectionNarrative {
  whatThisMeans: string;
  whatIfNothing: string;
  plan90Days: string[];
  plan12Months: string[];
  plan2Years: string[];
}

function pluralItems(n: number) {
  return `${n} item${n === 1 ? "" : "s"}`;
}

function cleanNarrativeToken(value: string | null | undefined): string {
  const normalized = String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^A-Za-z0-9 .,:()\/&+\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return normalized;
}

export interface AssetSectionStrategyFindings {
  network?: NetworkStrategyFindings;
  dataInfra?: DataInfraStrategyFindings;
  clientCompute?: ClientComputeStrategyFindings;
  cyber?: CyberStrategyFindings;
  software?: SoftwareStrategyFindings;
}

export interface AssetSectionNarrativeContext {
  dataInfra?: {
    flaggedPhysicalServerCount: number;
    flaggedVirtualMachineCount: number;
    flaggedSanAssetCount: number;
    physicalServerCount: number;
    virtualMachineCount: number;
    sanAssetCount: number;
    physicalServersInWarrantyCount: number;
    physicalServersOutOfWarrantyCount: number;
    windowsServerCount: number;
    osCurrentPercent: number;
    physicalOutdatedCount: number;
    virtualOutdatedCount: number;
  };
  network?: {
    coreSwitchCount: number;
    edgeSwitchCount: number;
    firewallCount: number;
    wifiAccessPointCount: number;
    badWarrantyCount: number;
    unknownWarrantyCount: number;
    badSupportLifeCount: number;
    unknownSupportLifeCount: number;
    badServiceLifeCount: number;
    unknownServiceLifeCount: number;
    firewallLineItemCount: number;
    ubiquitiUnifiCount: number;
  };
  clientCompute?: {
    totalCount: number;
    unsupportedOsCount: number;
    unknownOsCount: number;
  };
  software?: {
    totalSystemCount: number;
    flaggedSystemCount: number;
    duplicateCategoryCount: number;
  };
  cyber?: {
    totalControlCount: number;
    flaggedControlCount: number;
    thirdPartySupplierCount: number;
  };
}

export function getAssetSectionNarrative(
  slug: AssetCategorySlug,
  flaggedCount: number,
  totalCount: number,
  strategy?: AssetSectionStrategyFindings,
  context?: AssetSectionNarrativeContext
): SectionNarrative {
  const flagged = pluralItems(flaggedCount);
  switch (slug) {
    case "data-infra": {
      const s = strategy?.dataInfra;
      const dataInfra = context?.dataInfra;
      const hasPhysicalServerIssues =
        (dataInfra?.flaggedPhysicalServerCount ?? flaggedCount) > 0 || (dataInfra?.physicalOutdatedCount ?? 0) > 0;
      const hasVirtualMachineIssues =
        (dataInfra?.flaggedVirtualMachineCount ?? 0) > 0 || (dataInfra?.virtualOutdatedCount ?? 0) > 0;
      const hasSanEvidenceIssues = (dataInfra?.flaggedSanAssetCount ?? 0) > 0;
      const physicalServerCount = dataInfra?.physicalServerCount ?? 0;
      const virtualMachineCount = dataInfra?.virtualMachineCount ?? 0;
      const sanAssetCount = dataInfra?.sanAssetCount ?? 0;
      const physicalServersInWarrantyCount = dataInfra?.physicalServersInWarrantyCount ?? 0;
      const physicalServersOutOfWarrantyCount = dataInfra?.physicalServersOutOfWarrantyCount ?? Math.max(physicalServerCount - physicalServersInWarrantyCount, 0);
      const windowsServerCount = dataInfra?.windowsServerCount ?? totalCount;
      const osCurrentPercent = dataInfra?.osCurrentPercent ?? 0;
      const physicalWarrantyHealthy = physicalServerCount > 0 && physicalServersInWarrantyCount >= physicalServerCount;
      const osHealthy = osCurrentPercent > 95;
      const dataInfraGoodHealth = physicalWarrantyHealthy && osHealthy;
      const lifecycleSignals = [
        dataInfra?.physicalOutdatedCount ?? 0,
        dataInfra?.virtualOutdatedCount ?? 0,
        dataInfra?.flaggedPhysicalServerCount ?? 0,
        dataInfra?.flaggedVirtualMachineCount ?? 0,
        dataInfra?.flaggedSanAssetCount ?? 0,
      ].reduce((sum, value) => sum + value, 0);
      const healthyPhysicalOpening =
        `We are reporting ${physicalServerCount} physical server(s), ${virtualMachineCount} virtual machine(s), ${sanAssetCount} SAN/storage item(s), and ${windowsServerCount} Windows Server OS instance(s). Physical server warranty/lifecycle and VM operating-system status are separated so the report does not mix hardware warranty with VM support position.`;
      const needsServerLifecycleOpening =
        `We are reporting ${physicalServerCount} physical server(s), including ${physicalServersOutOfWarrantyCount} not showing active warranty, plus ${virtualMachineCount} VM(s) assessed on operating-system status only.`;
      const opening = hasPhysicalServerIssues || hasVirtualMachineIssues ? needsServerLifecycleOpening : healthyPhysicalOpening;
      const plan90Opening = hasPhysicalServerIssues
        ? `Review the ${physicalServersOutOfWarrantyCount} physical server(s) not showing active warranty and the ${dataInfra?.physicalOutdatedCount ?? 0} physical server OS issue(s); ${pluralItems(lifecycleSignals || flaggedCount)} are flagged before cloud migration planning is finalised.`
        : hasVirtualMachineIssues
        ? `Physical server health is good, but ${pluralItems(lifecycleSignals || flaggedCount)} covering VM or operating-system health need review before the service migration catalogue is finalised.`
          : hasSanEvidenceIssues
        ? dataInfraGoodHealth
          ? `Server infrastructure is in good health: physical servers show active/in-warranty status and ${osCurrentPercent}% of server operating systems are in date; ${pluralItems(dataInfra?.flaggedSanAssetCount ?? flaggedCount)} covering SAN/storage lifecycle evidence need warranty, support-life, and service-life confirmation.`
          : `Server infrastructure is not yet confirmed as good health because active warranty and over 95% in-date operating-system coverage have not both been evidenced; ${pluralItems(dataInfra?.flaggedSanAssetCount ?? flaggedCount)} SAN/storage lifecycle evidence item(s) also need confirmation.`
        : dataInfraGoodHealth
          ? `Server infrastructure is in good health: physical servers show active/in-warranty status and ${osCurrentPercent}% of server operating systems are in date; maintain this baseline while starting the service migration catalogue.`
          : `Server infrastructure is not yet confirmed as good health because active warranty and over 95% in-date operating-system coverage have not both been evidenced; validate warranty/support evidence and operating-system status while starting the service migration catalogue.`;
      const safeMappings =
        s?.saasCandidates
          .map((c) => ({
            name: cleanNarrativeToken(c.name),
            suggestion: cleanNarrativeToken(c.suggestion),
          }))
          .filter((c) => c.name.length >= 2 && c.name.length <= 60 && c.suggestion.length >= 3 && c.suggestion.length <= 80) ?? [];
      const saasLine =
        safeMappings.length > 0
          ? ` Identified workload mappings (from each server's recorded role): ${safeMappings
              .slice(0, 1)
              .map((c) => `${c.name} to ${c.suggestion}`)
              .join("; ")}${safeMappings.length > 1 ? "; plus others" : ""}.`
          : "";
      return {
        whatThisMeans: `${opening} ${physicalServersOutOfWarrantyCount > 0 ? `${physicalServersOutOfWarrantyCount} physical server(s) need warranty position review. ` : ""}${dataInfra?.virtualOutdatedCount ? `${dataInfra.virtualOutdatedCount} VM operating-system instance(s) need support review. ` : ""}Our cloud-first direction remains SaaS/Azure where appropriate, but retained on-prem services must stay inside active warranty, support, service-life, and OS support boundaries.${saasLine}`,
        whatIfNothing: `If the ${physicalServersOutOfWarrantyCount} out-of-warranty physical server(s) or ${dataInfra?.virtualOutdatedCount ?? 0} VM OS issue(s) are left unresolved, replacement and migration choices become reactive. Break/fix work can overtake planned cloud moves, and budget control weakens because hardware/support decisions are made under pressure.`,
        plan90Days: [
          plan90Opening,
          "Create a service catalogue and use it to move toward a cloud-native estate: 1) replace server-hosted applications with SaaS where possible; 2) host remaining suitable services in Microsoft Azure; 3) keep on premises only where there is a clear technical or operational reason.",
          hasPhysicalServerIssues || hasVirtualMachineIssues
            ? "Update or rectify any out-of-date operating systems and ensure core server infrastructure is fully supported."
            : "Keep the current server OS and support baseline under review so the healthy position is preserved through future changes.",
          hasPhysicalServerIssues
            ? "Put temporary mitigations in place (extended vendor support, spare parts on-site) for anything that can't be replaced immediately."
            : hasSanEvidenceIssues
              ? "Confirm SAN/storage warranty, support-life, and service-life evidence with suppliers so future replacement decisions are based on verified lifecycle data."
              : "Use the verified lifecycle baseline to plan migration sequencing rather than forcing urgent hardware activity.",
        ],
        plan12Months: [
          s && s.saasCandidates.length > 0
            ? "Migrate agreed SaaS-equivalent services off owned hardware where the service catalogue confirms that is the right target, reducing the number of physical servers and VMs required on site."
            : hasPhysicalServerIssues || hasSanEvidenceIssues
              ? "Refresh or remediate only verified out-of-support hardware on a rolling schedule aligned to budget cycles, oldest/highest-risk first."
              : "Keep the refreshed physical platform stable while using the service catalogue to decide which services should move to SaaS, Azure, or remain on premises.",
          s && s.azureMigrationCandidates.length > 0
            ? "Move suitable non-SaaS workloads into Microsoft Azure where cloud hosting is appropriate, continuing to reduce dependency on on-site VMs."
            : "Move suitable workloads to SaaS or Azure where the service catalogue supports it, rather than expanding the on-site server footprint.",
          hasPhysicalServerIssues || hasSanEvidenceIssues
            ? "Establish a standing lifecycle policy (e.g. 5-year refresh) so this list doesn't build up again."
            : "Maintain the standing lifecycle policy so the current healthy server position does not become a future backlog.",
        ],
        plan2Years: [
          s
            ? `Target end-state: cloud-native SaaS for anything with a vendor equivalent, Azure-hosted for everything else migratable, and no physical servers or VMs on site except for the ${s.onPremRetainCandidates.length} genuinely non-migratable, hardware-integrated service(s).`
            : "Target end-state: cloud-native SaaS or Azure-hosted for everything migratable, with no physical servers or VMs on site unless there is a genuine non-migratable, hardware-integrated service.",
          hasPhysicalServerIssues
            ? "Retire or reduce the on-prem server room/rack footprint in line with the migration plan, reinvesting the power/cooling/hardware savings into the wider roadmap."
            : "Retain only any on-prem footprint that still has a confirmed operational need, keeping it supported while the cloud-native target is completed.",
          hasPhysicalServerIssues || hasVirtualMachineIssues
            ? "Review annually to confirm no new workloads have been added to ageing on-prem hardware outside this strategy."
            : "Review annually to confirm the service catalogue still supports the agreed SaaS/Azure/on-prem placement decisions.",
        ],
      };
    }
    case "network": {
      const s = strategy?.network;
      const n = context?.network;
      const coreSwitchCount = n?.coreSwitchCount ?? 0;
      const edgeSwitchCount = n?.edgeSwitchCount ?? 0;
      const firewallCount = n?.firewallCount ?? n?.firewallLineItemCount ?? 0;
      const wifiAccessPointCount = n?.wifiAccessPointCount ?? 0;
      const hasLifecycleIssues =
        (n?.badWarrantyCount ?? 0) > 0 ||
        (n?.badSupportLifeCount ?? 0) > 0 ||
        (n?.badServiceLifeCount ?? 0) > 0;
      const hasUnknownLifecycle =
        (n?.unknownWarrantyCount ?? 0) > 0 ||
        (n?.unknownSupportLifeCount ?? 0) > 0 ||
        (n?.unknownServiceLifeCount ?? 0) > 0;
      const singleFirewall = (n?.firewallLineItemCount ?? 2) === 1;
      const networkFlaggedText = flaggedCount > 0
        ? `We are reporting ${coreSwitchCount} core switch(es), ${edgeSwitchCount} edge switch(es), ${firewallCount} firewall(s), and ${wifiAccessPointCount} Wi-Fi AP(s), with ${pluralItems(flaggedCount)} flagged by the agreed network audit rules.`
        : `We are reporting ${coreSwitchCount} core switch(es), ${edgeSwitchCount} edge switch(es), ${firewallCount} firewall(s), and ${wifiAccessPointCount} Wi-Fi AP(s), with no automatic network flags from the agreed audit rules.`;
      const wifiLine = s
        ? ` Against that standard: ${s.nonWifi7APs}/${s.totalAPs} AP(s) need replacement or manual confirmation, and ${s.possibleWifi7UpgradeAPs} AP(s) look Wi-Fi 7-capable but are not confirmed as using Wi-Fi 7.`
        : "";
      const networkOpening = hasLifecycleIssues
        ? `The network estate has ${n?.badWarrantyCount ?? 0} warranty issue(s), ${n?.badSupportLifeCount ?? 0} End of Support issue(s), and ${n?.badServiceLifeCount ?? 0} End of Service Life issue(s) needing prioritised review, with internet-facing and core infrastructure considered first.`
        : hasUnknownLifecycle
          ? "The network estate is not showing confirmed lifecycle failure, but some support/warranty evidence is incomplete and should be verified before making replacement decisions."
          : "The network estate is in a controlled lifecycle position, so the roadmap should focus on maintaining resilience, firmware discipline, and Wi-Fi capability.";
      return {
        whatThisMeans: `${networkOpening} The Wi-Fi 7 direction is driven by the imported Wi-Fi Standard column plus model/manufacturer capability mapping.${wifiLine}`,
        whatIfNothing: hasLifecycleIssues
          ? `Without planned review, the ${((n?.badWarrantyCount ?? 0) + (n?.badSupportLifeCount ?? 0) + (n?.badServiceLifeCount ?? 0)).toLocaleString("en-GB")} confirmed lifecycle issue(s) can turn into reactive network outages or rushed replacements. Prioritised action keeps downtime risk and budget impact controlled.`
          : "Without regular evidence review, a currently acceptable estate can drift into unknown support risk or miss configuration improvements on hardware that is already capable.",
        plan90Days: [
          networkFlaggedText,
          singleFirewall
            ? "Review firewall high availability because only one firewall is listed for this site."
            : hasLifecycleIssues
              ? "Identify any firewalls or core switches that are expired or end-of-support and treat them as the highest priority replacements."
              : hasUnknownLifecycle
                ? "Verify warranty, support-life, and service-life evidence for unknown network items before raising replacement projects."
                : "Check firmware versions against vendor advisories and apply any outstanding critical security patches.",
          s && !s.meetsWifi7Readiness
            ? "Audit Wi-Fi access point standards and model/manufacturer mappings to separate genuine hardware replacements from possible Wi-Fi 7 enablement/configuration upgrades."
            : singleFirewall
              ? "Map out any remaining network single points of failure for remediation planning."
              : "Maintain resilience mapping across core switching, firewall, wireless controller, and WAN dependencies.",
        ],
        plan12Months: [
          hasLifecycleIssues
            ? "Refresh network hardware in a planned rollout, starting with internet-facing firewalls and confirmed end-of-life core devices."
            : "Keep network refresh activity aligned to evidence-backed lifecycle triggers rather than replacing healthy hardware early.",
          s && s.nonWifi7APs > 0
            ? `Replace or manually confirm the ${s.nonWifi7APs} access point(s) not yet confirmed Wi-Fi 7-capable.`
            : singleFirewall
              ? "Introduce firewall resilience/HA if the business impact assessment confirms the single-firewall position is unacceptable."
              : "Maintain resilience planning for the sites most exposed to downtime.",
          s && s.possibleWifi7UpgradeAPs > 0
            ? `Review the ${s.possibleWifi7UpgradeAPs} Wi-Fi 7-capable access point(s) currently shown below Wi-Fi 7, as these may need configuration, licensing, controller, or SSID/radio policy changes rather than replacement.`
            : "Standardise on a supported firmware/patching cadence across the whole estate.",
        ],
        plan2Years: [
          s && s.meetsWifi7Readiness
            ? "Target end-state: maintain the confirmed Wi-Fi 7-capable wireless estate with standards, model mapping, and controller configuration aligned."
            : "Target end-state: fully Wi-Fi 7-capable wireless estate where the standards, model mapping, and controller configuration all align.",
          hasLifecycleIssues || hasUnknownLifecycle
            ? "Build wireless and switching refresh into the standing lifecycle plan (typically 5-7 years) so the estate doesn't drift out of standard again."
            : "Keep wireless and switching in the standing lifecycle plan so replacement remains planned and evidence-led.",
          s && (s.nonWifi7APs > 0 || s.possibleWifi7UpgradeAPs > 0)
            ? "Re-survey Wi-Fi coverage and capacity once refreshed or reconfigured, to confirm the upgrade delivers the expected performance gain."
            : "Re-survey Wi-Fi coverage and capacity periodically to confirm the estate continues to meet demand.",
        ],
      };
    }
    case "client-compute": {
      const c = context?.clientCompute;
      const clientDeviceCount = c?.totalCount ?? totalCount;
      const unsupportedOsCount = c?.unsupportedOsCount ?? 0;
      const unknownEvidenceCount = c?.unknownOsCount ?? 0;
      const hasEndpointLifecycleIssues = unsupportedOsCount > 0;
      const clientHealthText = hasEndpointLifecycleIssues || unknownEvidenceCount > 0 || flaggedCount > 0
        ? `We are reporting ${clientDeviceCount} client compute device(s), with ${unsupportedOsCount} unsupported OS device(s) and ${unknownEvidenceCount} unknown OS device(s).`
        : `We are reporting ${clientDeviceCount} client compute device(s), with no unsupported operating systems currently flagged.`;
      return {
        whatThisMeans: hasEndpointLifecycleIssues
          ? `As highlighted above, ${unsupportedOsCount} client compute device(s) need attention due to operating-system update status. Client compute is not being flagged for warranty or replacement priority in this report.`
          : unknownEvidenceCount > 0
            ? "The endpoint estate is not showing confirmed unsupported operating-system failure, but some OS evidence is incomplete and should be cleaned up before lifecycle decisions are made."
            : "The endpoint estate is currently in a healthy lifecycle position, so the roadmap should maintain the standard build and refresh cycle rather than create unnecessary replacement work.",
        whatIfNothing: hasEndpointLifecycleIssues
          ? "If unsupported-OS devices remain in service too long, reliability and supportability decline and patch assurance becomes harder to maintain. A steady, planned refresh avoids disruption and keeps day-to-day user experience stable."
          : "If endpoint records are not maintained, the estate can drift from a healthy position into a hidden backlog. Regular review keeps refresh work predictable and budgeted.",
        plan90Days: [
          clientHealthText,
          unknownEvidenceCount > 0
            ? "Clean up unknown OS evidence so the dashboard reflects the real estate position."
            : "Confirm endpoint operating-system records remain current and aligned to the supported standard build.",
          hasEndpointLifecycleIssues
            ? "Agree a practical replacement order with school leadership to minimise classroom and staff disruption."
            : "Agree the next planned refresh checkpoint with school leadership rather than accelerating healthy devices unnecessarily.",
        ],
        plan12Months: [
          "Maintain the current endpoint refresh rhythm and avoid creating a replacement backlog.",
          unsupportedOsCount > 0
            ? "Complete OS lifecycle alignment so no unsupported endpoint OS remains in production use."
            : "Keep OS lifecycle alignment checked against vendor support dates at each review.",
          "Keep endpoint patching and asset records aligned to the refreshed estate to maintain visibility.",
        ],
        plan2Years: [
          "Maintain a rolling lifecycle approach so devices stay on supported operating systems over time.",
          hasEndpointLifecycleIssues
            ? "Review endpoint lifecycle position annually to prevent a new backlog of unsupported devices forming."
            : "Review endpoint lifecycle position annually to confirm the healthy position has been maintained.",
          hasEndpointLifecycleIssues
            ? "Use the refresh programme as a standing operational cycle rather than a one-off remediation."
            : "Keep the refresh programme as a standing operational cycle, triggered by evidence and user need rather than static age alone.",
        ],
      };
    }
    case "software": {
      const s = strategy?.software;
      const sw = context?.software;
      const totalSystemCount = sw?.totalSystemCount ?? totalCount;
      const duplicateCategoryCount = sw?.duplicateCategoryCount ?? s?.duplicateCategories.length ?? 0;
      const hasSoftwareFindings = (sw?.flaggedSystemCount ?? flaggedCount) > 0;
      const softwareHealthText = hasSoftwareFindings
        ? `We are reporting ${totalSystemCount} software system(s); software is audit coverage in this report, with ${pluralItems(flaggedCount)} still carrying legacy/manual flags to review.`
        : `We are reporting ${totalSystemCount} software system(s) for audit coverage, with no automatic software flags applied.`;
      const duplicateExamples =
        s && s.duplicateCategories.length > 0
          ? s.duplicateCategories
              .slice(0, 2)
              .map((c) => `${c.category}: ${c.items.slice(0, 3).join(", ")}${c.items.length > 3 ? ", …" : ""}`)
              .join(" | ")
          : "";
      const consolidationLine =
        s && s.duplicateCategories.length > 0
          ? ` ${s.duplicateCategories.length} categor${s.duplicateCategories.length === 1 ? "y has" : "ies have"} overlapping tools. Examples: ${duplicateExamples}.`
          : "";
      return {
        whatThisMeans: duplicateCategoryCount > 0
          ? `The estate shows a good spread of tools for different use cases, with areas of overlap where consolidation could improve governance, user consistency, and cost control.${consolidationLine} Any missing support/renewal dates should be confirmed quickly so commercial and technical decisions can be made in good time.`
          : hasSoftwareFindings
            ? `The software estate has ${pluralItems(flaggedCount)} needing owner, renewal, support, or risk review, but no major duplicate-tool pattern has been identified from the current categories.`
            : `The software estate is presented as an audit coverage register: ${totalSystemCount} system(s), supplier/owner/data-held visibility, and no automatic flagging from renewal dates.`,
        whatIfNothing: hasSoftwareFindings || duplicateCategoryCount > 0
          ? "If ownership, overlap, and renewal visibility are not tightened, teams can drift into fragmented tooling, duplicated spend, and short-notice renewals. A clearer ownership and consolidation path keeps flexibility while reducing avoidable complexity."
          : "If the current ownership and renewal calendar is not maintained, a healthy software position can still drift into surprise renewals or unmanaged applications over time.",
        plan90Days: [
          softwareHealthText,
          hasSoftwareFindings
            ? "Negotiate renewals due within 90 days now, while there's still time to compare alternatives."
            : "Keep upcoming renewals under quarterly review so decisions remain planned rather than reactive.",
          duplicateCategoryCount > 0 && s && s.duplicateCategories.length > 0
            ? `Review overlapping tools by category and pick a single standard (e.g. ${duplicateExamples}).`
            : "Clarify what data each system holds, in case of a forced migration.",
        ],
        plan12Months: [
          "Build a rolling contract calendar so renewals are reviewed 3-6 months ahead, every time.",
          duplicateCategoryCount > 0 && s && s.duplicateCategories.length > 0
            ? `Decommission the losing tool in each overlapping category once data is migrated and the winning tool is confirmed to cover all required use cases.`
            : hasSoftwareFindings
              ? "Resolve owner, support, and renewal gaps before they become urgent commercial decisions."
              : "Retain the current toolset where it remains justified, avoiding unnecessary change without a clear benefit.",
          "Review supplier security posture annually for anything holding sensitive data.",
        ],
        plan2Years: [
          duplicateCategoryCount > 0
            ? "Target end-state: one tool per function across the estate, each with a named owner and a contract renewal on the rolling calendar."
            : "Target end-state: every retained application has a named owner, known data set, and renewal date on the rolling calendar.",
          hasSoftwareFindings || duplicateCategoryCount > 0
            ? "Re-run a software consolidation review every 2 years as new tools and business needs are introduced."
            : "Re-run a lightweight software review every 2 years to confirm the estate has stayed controlled.",
          duplicateCategoryCount > 0
            ? "Track total software spend against headcount/user count to confirm consolidation is delivering real savings."
            : "Track software spend against headcount/user count to confirm retained systems remain proportionate.",
        ],
      };
    }
    case "cyber": {
      const s = strategy?.cyber;
      const cy = context?.cyber;
      const totalControlCount = cy?.totalControlCount ?? totalCount;
      const flaggedControls = cy?.flaggedControlCount ?? flaggedCount;
      const thirdPartySupplierCount = cy?.thirdPartySupplierCount ?? s?.thirdPartySuppliers.length ?? 0;
      const hasCyberGaps = flaggedControls > 0;
      const cyberHealthText = hasCyberGaps
        ? `We are reporting ${totalControlCount} cyber control(s), with ${flaggedControls} marked Installed = No.`
        : `We are reporting ${totalControlCount} cyber control(s), with no controls marked Installed = No.`;
      return {
        whatThisMeans: hasCyberGaps
          ? `Cyber maturity should start with the ${flaggedControls} control(s) marked Installed = No. Close those baseline gaps before layering in additional capabilities.`
          : "The cyber control baseline is in a stronger position because no controls are marked Installed = No, so the roadmap should focus on evidence, testing cadence, and keeping controls consistently operated rather than adding unnecessary tools.",
        whatIfNothing: hasCyberGaps
          ? "If the foundational controls are not stabilised first, additional tools can add noise before they add value. A basics-first approach, followed by measured consolidation, gives clearer outcomes and better long-term control of security operations."
          : "If evidence and testing cadence are not maintained, implemented controls can become difficult to prove or may quietly degrade between annual reviews.",
        plan90Days: [
          cyberHealthText,
          hasCyberGaps
            ? "Prioritise Brilliant Basics first: confirm anti-virus/EDR, RMM, MFA, Microsoft 365 backup, and email security are installed; anything marked No or Partial should have an owner, completion date, and quote/timeline where needed."
            : "Use the next 90 days to evidence that the Brilliant Basics are installed and operating consistently: anti-virus/EDR, RMM, MFA, Microsoft 365 backup, and email security. Where the report shows Partial, treat it as a completion action rather than a fully closed control.",
          thirdPartySupplierCount > 0 && s && s.thirdPartySuppliers.length > 0
            ? `Review each third-party tool (${s.thirdPartySuppliers.length} identified) for specific purpose, overlap, and integration fit before making any consolidation decisions.`
            : "Schedule overdue tests/reviews (e.g. backup restore tests, firewall rule reviews) within the quarter.",
        ],
        plan12Months: [
          "Work toward Cyber Essentials as the recognised 12-month baseline, using the Brilliant Basics evidence gathered in the first 3 months.",
          thirdPartySupplierCount > 0 && s && s.thirdPartySuppliers.length > 0
            ? "Rationalise overlapping tools where appropriate, retaining specialist platforms where they provide required capability."
            : "Maintain regular control testing cadences (quarterly/annual) so nothing silently lapses.",
          hasCyberGaps
            ? "Build and evidence a good Backup & DR process, including restore testing, ownership, recovery expectations, and documented incident steps."
            : "Refresh and evidence the Backup & DR process, including at least one restore test and clear recovery ownership each year.",
        ],
        plan2Years: [
          thirdPartySupplierCount > 0
            ? "Target end-state: cyber controls delivered through a deliberate consolidated stack, with specialist third-party tools retained only where they add clear capability."
            : "Target end-state: cyber controls remain implemented, evidenced, tested, and aligned to the chosen Microsoft/Acronis/security stack.",
          "Achieve and maintain Cyber Essentials Plus (or equivalent) as the 24-month assurance target, not a one-off exercise.",
          hasCyberGaps
            ? "Use the best-practice questionnaire to improve additional areas beyond Brilliant Basics, closing maturity gaps in governance, resilience, monitoring, and user awareness."
            : "Use the best-practice questionnaire to keep improving additional areas beyond Brilliant Basics, including governance, resilience, monitoring, and user awareness.",
        ],
      };
    }
    case "migration": {
      const hasMigrationFindings = flaggedCount > 0;
      const migrationHealthText = hasMigrationFindings
        ? `Migration readiness health review shows ${pluralItems(flaggedCount)} flagged for analysis or remediation; confirm owners and target dates before migration scope is locked.`
        : "Migration readiness health is good for this platform; keep evidence current and use the clean baseline to shape the migration scope.";
      return {
        whatThisMeans: hasMigrationFindings
          ? "Analysis / Remediation means the engineer has gathered and reviewed evidence, and flagged findings that may need additional work beyond a standard migration. These items are reviewed by senior vCTO and converted into the school’s migration scope of works (SoW)."
          : "The migration readiness evidence is in a controlled position for this platform, so the roadmap should keep the evidence current and avoid creating unnecessary remediation work.",
        whatIfNothing: hasMigrationFindings
          ? "If these reviewed findings are not turned into a scoped plan quickly, migration delivery can slow and late-stage issues can appear. Completing the SoW early keeps delivery controlled and predictable."
          : "If readiness evidence is not refreshed before delivery, a currently clean migration position can still become stale and introduce late-stage uncertainty.",
        plan90Days: [
          migrationHealthText,
          hasMigrationFindings
            ? "Set target dates for outstanding checks and confirm migration dependencies."
            : "Keep migration dependencies documented so scope changes are visible early.",
          hasMigrationFindings
            ? "Prepare draft migration SoW from validated findings."
            : "Prepare the migration SoW from the validated clean evidence baseline.",
        ],
        plan12Months: [
          "Re-run readiness checks before final migration scheduling.",
          hasMigrationFindings
            ? "Execute migration in controlled phases with clear rollback plans once remediation is complete."
            : "Execute migration in controlled phases with clear rollback plans once scheduling is confirmed.",
          hasMigrationFindings
            ? "Update the SoW as findings are resolved."
            : "Update the SoW only where evidence or scope changes require it.",
        ],
        plan2Years: [
          "Complete migration waves and decommission legacy services once stable.",
          "Keep readiness reviews as a standing control for future platform changes.",
          hasMigrationFindings
            ? "Use lessons learned from remediated findings to standardise future migrations."
            : "Use the clean readiness baseline as the standard for future migrations.",
        ],
      };
    }
    default:
      return {
        whatThisMeans: `${flagged} of ${totalCount} items in this category are flagged for attention.`,
        whatIfNothing: `Leaving these unresolved increases operational and security risk over time.`,
        plan90Days: ["Review flagged items and assign owners.", "Prioritise the highest-risk items first."],
        plan12Months: ["Track remediation to completion.", "Re-assess to confirm the risk has been closed out."],
        plan2Years: ["Re-run the full assessment to confirm the risk has stayed closed out.", "Fold any recurring findings into the standing lifecycle policy."],
      };
  }
}

export interface UnleashedAssessmentContext {
  percentage: number;
  maturityLabel: string;
  answeredCount: number;
  questionCount: number;
  bonusPoints: number;
  maxBonusPoints: number;
}

export function getUnleashedAssessmentNarrative(ctx: UnleashedAssessmentContext): SectionNarrative {
  return {
    whatThisMeans: `Based on ${ctx.answeredCount} of ${ctx.questionCount} VCTO Baseline Questionnaire questions answered, the estate currently scores ${ctx.percentage}% overall — a "${ctx.maturityLabel}" maturity rating on our 5-tier scale (Very Poor / Poor / Average / Good / Excellent). This includes ${ctx.bonusPoints} of ${ctx.maxBonusPoints} available Cyber Essentials / Cyber Essentials Plus bonus points, reflecting how much of the estate already aligns with those recognised frameworks.`,
    whatIfNothing: `A maturity score below "Good" typically correlates with a materially higher likelihood of a successful cyber incident, longer recovery times, and difficulty meeting customer or insurer due-diligence requirements. Maturity gaps also tend to compound - an unpatched gap in one area (e.g. identity) makes gaps in another (e.g. endpoint) far more exploitable.`,
    plan90Days: [
      "Answer any outstanding questionnaire questions so the score reflects the true current state.",
      "Target the lowest-scoring sections first — they represent the cheapest maturity gains.",
      "Use the linked flagged assets under each question as the starting remediation list.",
    ],
    plan12Months: [
      "Re-run the assessment quarterly to track maturity improvement over time.",
      "Set a target maturity band (e.g. 'Good') and budget the roadmap projects needed to reach it.",
      "Pursue Cyber Essentials / Cyber Essentials Plus certification once the underlying controls are in place.",
    ],
    plan2Years: [
      "Target end-state: sustained 'Good' or 'Excellent' maturity band, re-confirmed by a fresh questionnaire every year, not a one-off snapshot.",
      "Hold Cyber Essentials Plus (or equivalent) continuously, renewing annually as the standing baseline.",
      "Review the questionnaire itself every 2 years to keep it current with evolving threats and frameworks.",
    ],
  };
}

export interface RoadmapContext {
  activeProjectCount: number;
  criticalProjectCount: number;
  totalProjectCount: number;
}

export function getRoadmapNarrative(ctx: RoadmapContext): SectionNarrative {
  return {
    whatThisMeans: `There ${ctx.activeProjectCount === 1 ? "is" : "are"} currently ${ctx.activeProjectCount} recommended project${ctx.activeProjectCount === 1 ? "" : "s"} out of ${ctx.totalProjectCount} total, built directly from the flagged findings in this report. ${ctx.criticalProjectCount > 0 ? `${ctx.criticalProjectCount} project${ctx.criticalProjectCount === 1 ? " is" : "s are"} marked CRITICAL and need executive attention.` : "No projects are currently marked CRITICAL."}`,
    whatIfNothing: `Flagged findings that never make it onto a resourced, dated project tend to stay unresolved indefinitely - risk doesn't wait for budget cycles. Projects without clear ownership and timelines are the most common reason audit findings recur unchanged year after year.`,
    plan90Days: [
      "Confirm an owner and start date for every critical/overdue project on the roadmap.",
      "Convert any remaining high-priority flagged items (see each section above) into roadmap projects.",
      "Review the roadmap monthly at a leadership level until the critical items are cleared.",
    ],
    plan12Months: [
      "Sequence the full roadmap against budget availability, critical/high risk items first.",
      "Re-run this full assessment at the 12-month mark to measure real progress.",
      "Fold outstanding items into the following year's roadmap rather than letting them lapse.",
    ],
    plan2Years: [
      "Treat this as a standing 2-year vCTO roadmap: cloud-first infrastructure, Wi-Fi 7-ready networking, a standard device fleet, and a consolidated cyber/software stack, delivered in sequenced, budgeted waves.",
      "Re-baseline the roadmap every 12 months so it always reflects a rolling 2-year view rather than a fixed end date.",
      "Report progress against this roadmap at each leadership review, closing out delivered projects and adding newly identified ones.",
    ],
  };
}
