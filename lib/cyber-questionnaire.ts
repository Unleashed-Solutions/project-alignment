/**
 * Unleashed Cyber Security Best-Practice Questionnaire.
 *
 * A static question bank (not stored in the DB - only answers are). The
 * question set, section groupings and level assignments are modelled on
 * ClearBenchmark's cyber security benchmarking tool (as used by MSPs to
 * assess school/business estates), with our own description + real-world
 * example added to every question.
 *
 * 5 sections (General, Data Infrastructure, Network & WiFi, Devices, Cyber
 * Security Controls) x 5 maturity levels (1 = Getting Started, 5 = Threat
 * Hunting/SOC/SIEM/vuln-mgmt maturity), 77 questions total with an uneven
 * natural distribution per section/level (mirrors the real-world benchmark
 * rather than an artificially even split). See lib/cyber-score.ts for how
 * this feeds into the 1000-point scale (1000 / 5 sections = 200 points per
 * section, split evenly across that section's own questions).
 */

export type QuestionnaireSectionSlug =
  | "general"
  | "data-infrastructure"
  | "network-wifi"
  | "devices"
  | "cyber-controls";

export type QuestionnaireLevel = 1 | 2 | 3 | 4 | 5;

export interface QuestionnaireQuestion {
  key: string;
  section: QuestionnaireSectionSlug;
  level: QuestionnaireLevel;
  question: string;
  description: string;
  example: string;
  frameworkRefs: string[];
  /**
   * Optional hint that the questionnaire UI can use to suggest (never
   * auto-fill) a starting score from the client's own audit data, based on
   * agreed baseline rules:
   *  - "warranty": suggests 3 if the section's hardware warranty has expired.
   *  - "eol": suggests 1 if End of Service Life has passed (or isn't
   *    tracked/"N/A"), 2 if End of Support has passed/the OS is out of date.
   *  - "cyber-control": suggests 4/3/1 from a matching Cyber Security
   *    Controls asset's status - Complete = Yes = 4, In Progress = Partial =
   *    3, Not Started/Blocked = No = 1 (N/A is skipped). Matching asset(s)
   *    are found via controlAreaKeywords against the control's name.
   * The user always makes the final call - suggestions are shown as an
   * optional, clearly-labelled hint next to the score picker and can be
   * ignored or overridden at any time.
   */
  suggestionRule?: "warranty" | "eol" | "cyber-control";
  /** Keywords matched (case-insensitive, substring) against Cyber Security Controls asset names for the "cyber-control" suggestion rule. */
  controlAreaKeywords?: string[];
  /**
   * Concrete, question-specific examples of what each answer score looks
   * like in practice (sourced from the ClearBenchmark reference tool this
   * questionnaire is modelled on), shown alongside the score picker so the
   * user can match their own environment to a described state rather than
   * guessing a number. Score 1 ("Not Implemented") has no description - the
   * name speaks for itself - so examples only start at score 2 ("Poor").
   */
  qualityExamples?: {
    poor: string; // score 2
    average: string; // score 3
    good: string; // score 4
    excellent: string; // score 5
  };
}

export interface QuestionnaireSectionInfo {
  slug: QuestionnaireSectionSlug;
  label: string;
  description: string;
}

export const QUESTIONNAIRE_SECTIONS: QuestionnaireSectionInfo[] = [
  {
    slug: "general",
    label: "General",
    description: "Policies, training, governance, business continuity/disaster recovery, communications and remote working.",
  },
  {
    slug: "data-infrastructure",
    label: "Data Infrastructure",
    description: "Servers, patching, physical equipment and access to on-premise systems.",
  },
  {
    slug: "network-wifi",
    label: "Network & WiFi",
    description: "Firewalls, wireless networks, segmentation and internet connectivity.",
  },
  {
    slug: "devices",
    label: "Devices",
    description: "Laptops, desktops and other end-user devices - operating systems, protection, encryption and standard builds.",
  },
  {
    slug: "cyber-controls",
    label: "Cyber Security Controls",
    description: "Access control, application/patch management, monitoring and threat intelligence.",
  },
];

export const QUESTIONNAIRE_LEVEL_LABELS: Record<QuestionnaireLevel, string> = {
  1: "Level 1 - Getting Started",
  2: "Level 2 - Gaining Control",
  3: "Level 3 - Enforcing Policy",
  4: "Level 4 - Going Proactive",
  5: "Level 5 - Threat Hunting",
};

/**
 * Labels for the 1-5 *answer* score (how well a question's control is
 * implemented) - distinct from QUESTIONNAIRE_LEVEL_LABELS above, which
 * describes the question's own maturity tier. Score 1 has no worked
 * example (see qualityExamples on QuestionnaireQuestion) - "Not
 * Implemented" needs no further description.
 */
export const ANSWER_SCORE_LABELS: Record<QuestionnaireLevel, string> = {
  1: "Not Implemented",
  2: "Poor",
  3: "Average",
  4: "Good",
  5: "Excellent",
};

/**
 * Which audit asset categories (see lib/asset-config.ts) relate to each
 * questionnaire section. Used to surface the client's real audit data (e.g.
 * their actual servers/switches/devices) alongside the relevant questions,
 * so the questionnaire is answered with the audit evidence in view rather
 * than from memory. "General" has no direct 1:1 asset category (it covers
 * policy/governance/BC-DR topics), so it maps to an empty array.
 */
export const QUESTIONNAIRE_SECTION_ASSET_CATEGORIES: Record<QuestionnaireSectionSlug, import("@/lib/asset-config").AssetCategorySlug[]> = {
  general: [],
  "data-infrastructure": ["data-infra"],
  "network-wifi": ["network"],
  devices: ["client-compute"],
  "cyber-controls": ["cyber"],
};

export const CYBER_QUESTIONNAIRE: QuestionnaireQuestion[] = [
  // ---------------- Communications ----------------
  {
    key: "cm-2-1",
    section: "general",
    level: 2,
    question: "Does everyone sign into email using modern, MFA-compatible authentication?",
    description: "Email clients use modern auth (OAuth2/Modern Auth) rather than legacy protocols that don't support MFA.",
    example: "Legacy authentication (POP/IMAP/basic auth) disabled in Microsoft 365, forcing all mail clients onto Modern Auth with MFA.",
    frameworkRefs: ["CIS Control 6"],
    qualityExamples: {
      poor: "Legacy authentication protocols (POP/IMAP/basic auth) remain enabled and some mailboxes still use them.",
      average: "Legacy authentication is disabled for admin accounts but still allowed for standard users.",
      good: "Legacy authentication is disabled tenant-wide and all mail clients use Modern Auth (OAuth2).",
      excellent: "Legacy authentication is disabled tenant-wide, enforced via Conditional Access, with periodic sign-in log reviews to confirm no legacy protocol usage remains.",
    },
  },
  {
    key: "cm-2-2",
    section: "general",
    level: 2,
    question: "Is your internal chat/Teams platform locked down from unsolicited external contact?",
    description: "Your Teams/Slack/chat platform doesn't allow unsolicited external contacts to message staff directly.",
    example: "Microsoft Teams external access locked down to an approved list of partner domains, blocking unknown external senders.",
    frameworkRefs: ["CIS Control 9"],
    qualityExamples: {
      poor: "External users can message any member of staff on the internal chat/Teams platform with no restriction in place.",
      average: "External access is restricted for some departments but the rule isn't applied consistently across the organisation.",
      good: "External access is limited to an approved list of partner domains, enforced centrally for everyone.",
      excellent: "External access is limited to an approved list of partner domains, enforced centrally, with the approved list reviewed and access attempts logged/reported on regularly.",
    },
  },
  {
    key: "cm-2-3",
    section: "general",
    level: 2,
    question: "Is an SPF record published to stop your domain being spoofed in email?",
    description: "A DNS record listing which servers are allowed to send email as your domain, reducing spoofing.",
    example: "An SPF TXT record published for the domain, validated with a mail-flow testing tool.",
    frameworkRefs: ["CIS Control 9"],
    qualityExamples: {
      poor: "No SPF record is published for the domain.",
      average: "An SPF record exists but hasn't been validated and may not cover every sending source.",
      good: "A validated SPF record is published covering all known sending sources, confirmed with a mail-flow testing tool.",
      excellent: "SPF is published and validated alongside DKIM and an enforced DMARC policy, with reports reviewed regularly for unauthorised senders.",
    },
  },

  // ---------------- Company Wide ----------------
  {
    key: "cw-1-1",
    section: "general",
    level: 1,
    question: "Is there a Data Protection policy covering how personal data is handled?",
    description: "A written policy describing how personal/sensitive data is handled, stored and protected.",
    example: "A GDPR-aligned Data Protection Policy published on the intranet and referenced in staff contracts.",
    frameworkRefs: ["UK GDPR"],
    qualityExamples: {
      poor: "No Data Protection policy exists.",
      average: "A basic Data Protection policy exists but it's outdated or hasn't been communicated to staff.",
      good: "A GDPR-aligned Data Protection Policy is published, communicated to staff and reviewed periodically.",
      excellent: "A GDPR-aligned Data Protection Policy is published, referenced in contracts, reviewed annually and formally signed off by staff with completion tracked.",
    },
  },
  {
    key: "cw-1-2",
    section: "general",
    level: 1,
    question: "Do you have a comprehensive suite of IT policies in place?",
    description: "A core suite of IT-related policies (acceptable use, password, remote working, etc.) covering expected behaviour.",
    example: "A policy pack covering Acceptable Use, Password, Data Protection and Remote Working, reviewed annually.",
    frameworkRefs: ["Cyber Essentials - Governance"],
    qualityExamples: {
      poor: "No formal IT policies exist beyond informal expectations.",
      average: "Some IT policies exist (e.g. Acceptable Use) but the set is incomplete and isn't reviewed regularly.",
      good: "A core suite of IT policies (Acceptable Use, Password, Remote Working, Data Protection) is documented and reviewed annually.",
      excellent: "A complete, annually reviewed policy pack is documented, communicated to all staff and formally signed off with records kept.",
    },
  },
  {
    key: "cw-1-3",
    section: "general",
    level: 1,
    question: "Is Data Protection training delivered to staff on a regular basis?",
    description: "Staff receive periodic training on handling personal data correctly and lawfully.",
    example: "An annual e-learning module on GDPR/data handling, completion tracked per employee.",
    frameworkRefs: ["UK GDPR"],
    qualityExamples: {
      poor: "No Data Protection training is provided to staff.",
      average: "Data Protection training is given informally at induction only, with no refreshers.",
      good: "An annual Data Protection e-learning module is run for all staff with completion tracked.",
      excellent: "Annual Data Protection training is mandatory and tracked, supplemented by role-specific training for staff handling sensitive data.",
    },
  },
  {
    key: "cw-1-4",
    section: "general",
    level: 1,
    question: "Is ongoing Security Awareness Training delivered across the organisation?",
    description: "General ongoing training covering cyber security risks, safe behaviour and reporting concerns.",
    example: "Quarterly security awareness sessions covering current threats (e.g. invoice fraud, deepfake calls).",
    frameworkRefs: ["CIS Control 14"],
    qualityExamples: {
      poor: "No security awareness training is provided.",
      average: "Security awareness training is given once at induction with no ongoing refreshers.",
      good: "Regular (e.g. quarterly) security awareness sessions cover current threats, with attendance tracked.",
      excellent: "Regular security awareness training covers current threats, is tailored by department/role, and its effectiveness is measured (e.g. via phishing simulation results).",
    },
  },
  {
    key: "cw-2-1",
    section: "general",
    level: 2,
    question: "Does your Business Continuity plan cover the IT systems the business depends on?",
    description: "A plan describing how the business keeps operating (or recovers) if key IT systems are unavailable.",
    example: "A BC plan with fallback processes and system recovery priorities agreed with department heads.",
    frameworkRefs: ["CIS Control 11"],
    qualityExamples: {
      poor: "No Business Continuity plan exists covering IT systems.",
      average: "An informal BC plan exists but hasn't been agreed with department heads or documented in detail.",
      good: "A documented BC plan exists with fallback processes and recovery priorities agreed with department heads.",
      excellent: "A documented BC plan exists, is agreed with department heads, and is reviewed/updated at least annually.",
    },
  },
  {
    key: "cw-2-2",
    section: "general",
    level: 2,
    question: "Do staff formally sign off that they've read and accepted your policies?",
    description: "Staff formally acknowledge they have read and agree to IT/security policies, with records kept.",
    example: "New starters and annual policy refreshers require an e-signature confirming acceptance, logged in HR/IT systems.",
    frameworkRefs: ["Cyber Essentials - Governance"],
    qualityExamples: {
      poor: "Staff are not asked to formally acknowledge IT/security policies.",
      average: "Staff acknowledge policies informally (e.g. verbally or by email) with no central record kept.",
      good: "New starters and annual refreshers require a signed acknowledgement of policies, logged centrally.",
      excellent: "Policy acceptance is tracked centrally via an e-signature system, with non-completion automatically escalated and chased.",
    },
  },
  {
    key: "cw-2-3",
    section: "general",
    level: 2,
    question: "Do you keep an up-to-date register of your physical IT assets?",
    description: "A maintained record of physical IT equipment (devices, servers, network kit), owners and locations.",
    example: "An asset register updated whenever hardware is issued, moved or retired, reconciled at least annually.",
    frameworkRefs: ["CIS Control 1"],
    qualityExamples: {
      poor: "No physical asset register is maintained.",
      average: "An asset register exists but is out of date and isn't consistently updated.",
      good: "An asset register is updated whenever hardware is issued, moved or retired.",
      excellent: "An asset register is updated in real time (or via automated discovery) and reconciled against a physical audit at least annually.",
    },
  },
  {
    key: "cw-2-4",
    section: "general",
    level: 2,
    question: "Is the organisation covered by a Cyber Insurance policy?",
    description: "A policy that covers the costs of a breach - incident response, business interruption and potential fines.",
    example: "An annual cyber insurance policy reviewed with a broker who understands the organisation's risk profile.",
    frameworkRefs: ["Good practice - Risk Transfer"],
    qualityExamples: {
      poor: "No Cyber Insurance policy is in place.",
      average: "A Cyber Insurance policy is in place but hasn't been reviewed against the organisation's current risk profile.",
      good: "A Cyber Insurance policy is in place, reviewed annually with a broker who understands the organisation's risk profile.",
      excellent: "A Cyber Insurance policy is reviewed annually with a specialist broker, and cover levels are aligned to the results of the latest risk assessment.",
    },
  },
  {
    key: "cw-2-5",
    section: "general",
    level: 2,
    question: "Are staff tested with simulated phishing campaigns?",
    description: "Staff are tested with simulated phishing campaigns and given feedback/training based on results.",
    example: "Quarterly simulated phishing campaigns with targeted micro-training for anyone who clicks.",
    frameworkRefs: ["CIS Control 14"],
    qualityExamples: {
      poor: "No simulated phishing testing is carried out.",
      average: "Phishing simulations are run occasionally but with no follow-up training for anyone who clicks.",
      good: "Regular (e.g. quarterly) phishing simulations are run with targeted micro-training for anyone who clicks.",
      excellent: "Regular phishing simulations are run with targeted follow-up training, and click/report rates are tracked and reported over time.",
    },
  },
  {
    key: "cw-2-6",
    section: "general",
    level: 2,
    question: "Is your Cyber Essentials certification current?",
    description: "A self-assessed, externally verified certificate confirming the five basic Cyber Essentials technical controls are in place.",
    example: "An annual Cyber Essentials certificate obtained through an accredited assessor, displayed and renewed on time.",
    frameworkRefs: ["Cyber Essentials"],
    qualityExamples: {
      poor: "No Cyber Essentials certification has ever been obtained.",
      average: "Cyber Essentials was certified previously but has since lapsed and hasn't been renewed.",
      good: "A current Cyber Essentials certificate is held, obtained through an accredited assessor.",
      excellent: "A current Cyber Essentials certificate is held and renewed on time every year without gaps in coverage.",
    },
  },
  {
    key: "cw-3-1",
    section: "general",
    level: 3,
    question: "Is there a documented process covering Joiners, Movers and Leavers?",
    description: "A documented process covering access provisioning, role changes and access revocation through the employment lifecycle.",
    example: "A JML checklist triggered by HR system changes, ensuring access is granted/adjusted/removed promptly.",
    frameworkRefs: ["CIS Control 6"],
    qualityExamples: {
      poor: "No formal Joiners, Movers and Leavers process exists.",
      average: "A JML process exists informally but isn't consistently followed, leading to delays removing access.",
      good: "A documented JML checklist is triggered by HR changes, with access granted/adjusted/removed promptly.",
      excellent: "A documented JML process is triggered automatically by HR system changes, with access changes completed same-day and periodically audited.",
    },
  },
  {
    key: "cw-3-2",
    section: "general",
    level: 3,
    question: "Has an independent Cyber Essentials Plus audit been completed in the last 12 months?",
    description: "An external certification body has independently verified your Cyber Essentials controls via technical testing, not just self-assessment.",
    example: "A current Cyber Essentials Plus certificate issued within the last 12 months by an accredited certification body.",
    frameworkRefs: ["Cyber Essentials Plus"],
    qualityExamples: {
      poor: "No Cyber Essentials Plus audit has been carried out.",
      average: "A Cyber Essentials Plus audit was completed previously but is more than 12 months old.",
      good: "A current Cyber Essentials Plus certificate is held, issued within the last 12 months.",
      excellent: "A current Cyber Essentials Plus certificate is held, renewed annually without gaps, with findings from each audit acted on.",
    },
  },
  {
    key: "cw-4-1",
    section: "general",
    level: 4,
    question: "Are business continuity tests actually carried out?",
    description: "The business continuity plan is actually rehearsed (not just written), confirming it works in practice.",
    example: "An annual BC exercise simulating loss of the primary office/server room, with lessons fed back into the plan.",
    frameworkRefs: ["CIS Control 11"],
    qualityExamples: {
      poor: "The business continuity plan has never been tested.",
      average: "The plan was tested once historically but not on a regular basis.",
      good: "An annual BC exercise is run simulating a major outage, with lessons fed back into the plan.",
      excellent: "Annual BC exercises are run with scenarios varied each time, and outcomes are formally reviewed and used to update the plan and training.",
    },
  },

  // ---------------- Disaster Recovery ----------------
  {
    key: "dr-1-1",
    section: "general",
    level: 1,
    question: "Is there a reliable backup plan protecting critical business data?",
    description: "Scheduled, reliable backups covering the systems/data that would hurt the business most if lost.",
    example: "Nightly backups of servers and file shares, monitored daily for failures.",
    frameworkRefs: ["CIS Control 11"],
    qualityExamples: {
      poor: "No structured backup plan is in place for critical systems/data.",
      average: "Backups run but are not monitored consistently, so failures can go unnoticed.",
      good: "Nightly backups run for servers and file shares and are monitored daily for failures.",
      excellent: "Nightly backups run for all critical systems, are monitored daily, tested via periodic restores, and follow a 3-2-1 backup strategy.",
    },
  },
  {
    key: "dr-3-1",
    section: "general",
    level: 3,
    question: "Is there a documented and tested Disaster Recovery plan?",
    description: "A documented, tested plan for restoring critical systems after a major outage, with defined recovery targets.",
    example: "A DR runbook targeting a defined Recovery Time Objective, tested via a failover/restore drill.",
    frameworkRefs: ["CIS Control 11"],
    qualityExamples: {
      poor: "No Disaster Recovery plan exists.",
      average: "A DR plan exists on paper but hasn't been tested via a failover/restore drill.",
      good: "A DR runbook exists with defined Recovery Time Objectives and has been tested via a failover/restore drill.",
      excellent: "A DR runbook with defined RTOs/RPOs is tested via regular drills, with results documented and gaps remediated.",
    },
  },
  {
    key: "dr-3-2",
    section: "general",
    level: 3,
    question: "What is your Recovery Time Objective (RTO) and Recovery Point Objective (RPO) for critical systems?",
    description: "RTO is how long it takes to get critical systems back up after a major incident. RPO is how much data (measured in time) you could afford to lose - i.e. how far back your most recent usable backup/replica is.",
    example: "A documented RTO of 15 minutes and RPO of 0 for the finance system, verified via a quarterly failover test.",
    frameworkRefs: ["CIS Control 11", "NCSC - IT Resilience"],
    qualityExamples: {
      poor: "Recovery would take around 3 days (RTO) with up to 2 days of data loss (RPO) - backups exist but recovery has never been tested end to end.",
      average: "Recovery targets ~1 working day (RTO) with up to 1 day of data loss (RPO) - documented and occasionally tested.",
      good: "Recovery targets a few hours (~4 hour RTO) with around 1 hour of data loss (RPO), verified via a tested failover/restore process.",
      excellent: "Recovery is near-immediate (~15 minute RTO) with effectively zero data loss (RPO), achieved through automated failover/replication and verified via regular drills.",
    },
  },

  // ---------------- Endpoint ----------------
  {
    key: "ep-1-1",
    section: "devices",
    level: 1,
    question: "Are any endpoints still running an unsupported operating system?",
    description: "No laptops/desktops are on an OS version that no longer receives security updates from the vendor.",
    example: "All devices confirmed on Windows 11/current macOS - none left on end-of-life Windows 8/10 builds.",
    frameworkRefs: ["Cyber Essentials - Security Update Management"],
    qualityExamples: {
      poor: "A significant number of devices are running an unsupported/end-of-life operating system.",
      average: "A small number of devices remain on an unsupported OS with a plan to migrate them.",
      good: "All devices have been confirmed on a currently supported OS version.",
      excellent: "All devices run a currently supported OS version, with automated inventory reporting flagging any device approaching end-of-support ahead of time.",
    },
  },
  {
    key: "ep-1-2",
    section: "devices",
    level: 1,
    question: "Is Endpoint Protection deployed across every user device?",
    description: "Anti-malware/EDR protection installed, enabled and updating on every end-user device.",
    example: "Microsoft Defender or a third-party AV/EDR active on every laptop and desktop, with alerts monitored centrally.",
    frameworkRefs: ["Cyber Essentials - Malware Protection"],
    qualityExamples: {
      poor: "No Endpoint Protection is deployed across user devices.",
      average: "Endpoint Protection is inconsistently deployed, with some devices relying only on built-in OS defaults.",
      good: "Endpoint Protection is deployed on every device with alerts monitored centrally.",
      excellent: "Centrally managed Endpoint Protection covers every device with dedicated malware, firewall and ransomware modules, and alerts are actively reviewed.",
    },
  },
  {
    key: "ep-1-3",
    section: "devices",
    level: 1,
    question: "Is autorun/autoplay disabled so malware can't launch automatically from removable media?",
    description: "Devices don't automatically execute content from USB drives or network shares when connected.",
    example: "Autoplay disabled via group policy/Intune across all endpoints, preventing a malicious USB payload from running automatically.",
    frameworkRefs: ["Cyber Essentials - Secure Configuration"],
    qualityExamples: {
      poor: "Autorun/autoplay is enabled by default across devices.",
      average: "Autoplay has been disabled on some devices but not enforced consistently across the estate.",
      good: "Autoplay is disabled via group policy/Intune across all endpoints.",
      excellent: "Autoplay is disabled centrally via policy across all endpoints, with compliance checked automatically and reported on.",
    },
  },
  {
    key: "ep-2-1",
    section: "devices",
    level: 2,
    question: "Is full-disk encryption applied to endpoint devices?",
    description: "Full-disk encryption is enabled so a lost/stolen device doesn't expose the data it holds.",
    example: "BitLocker enabled and keys escrowed in Azure AD/Intune on every company laptop.",
    frameworkRefs: ["Cyber Essentials - Secure Configuration", "CIS Control 3"],
    qualityExamples: {
      poor: "Devices are not encrypted.",
      average: "Encryption is enabled on some devices but keys are not centrally escrowed.",
      good: "Encryption is enabled on every company laptop with keys escrowed centrally (e.g. Azure AD/Intune).",
      excellent: "Encryption is enforced by policy on every device, keys are centrally escrowed, and compliance is monitored with non-compliant devices automatically flagged.",
    },
  },
  {
    key: "ep-2-2",
    section: "devices",
    level: 2,
    question: "Does malware protection update and scan automatically in real time?",
    description: "Anti-malware definitions/engine updates apply automatically, with real-time scanning enabled rather than relying on scheduled scans alone.",
    example: "Defender/AV configured for automatic definition updates and real-time protection on every device.",
    frameworkRefs: ["Cyber Essentials - Malware Protection"],
    qualityExamples: {
      poor: "Malware protection relies on manual updates and scheduled scans only.",
      average: "Automatic updates are enabled on most devices but real-time scanning isn't consistently configured.",
      good: "Automatic definition updates and real-time scanning are configured on every device.",
      excellent: "Automatic updates and real-time scanning are enforced centrally on every device, with compliance monitored and gaps remediated proactively.",
    },
  },
  {
    key: "ep-3-1",
    section: "devices",
    level: 3,
    question: "Is there a clear policy governing non-managed (BYOD) devices?",
    description: "Rules governing whether/how personal or unmanaged (BYOD) devices can access company data.",
    example: "BYOD devices only allowed to access email via a managed app with conditional access enforcing encryption/PIN.",
    frameworkRefs: ["CIS Control 4"],
    qualityExamples: {
      poor: "No policy exists governing personal/unmanaged devices accessing company data.",
      average: "An informal expectation exists but personal devices can access company data without enforced controls.",
      good: "BYOD devices can only access email via a managed app, with conditional access enforcing encryption/PIN.",
      excellent: "BYOD access is fully governed by conditional access policy, restricted to managed apps, with compliance enforced and reviewed regularly.",
    },
  },
  {
    key: "ep-3-2",
    section: "devices",
    level: 3,
    question: "Are endpoint devices deployed from a consistent standard build?",
    description: "New devices are deployed from a consistent, hardened standard image/configuration rather than ad hoc.",
    example: "A standard Autopilot/Intune build applied to every new laptop, including baseline security settings.",
    frameworkRefs: ["CIS Control 4"],
    qualityExamples: {
      poor: "New devices are set up manually with no standard build or baseline configuration.",
      average: "A standard build exists but isn't applied to every new device consistently.",
      good: "A standard Autopilot/Intune build is applied to every new laptop, including baseline security settings.",
      excellent: "A standard hardened build is applied to every device automatically, with configuration drift monitored and corrected centrally.",
    },
  },

  // ---------------- Infrastructure ----------------
  {
    key: "if-1-1",
    section: "data-infrastructure",
    level: 1,
    question: "Are any servers still running an unsupported operating system?",
    description: "No servers/hypervisors are on an OS version that no longer receives vendor security patches.",
    example: "All servers confirmed on Windows Server 2019+/current ESXi - none left on unsupported Server 2012 builds.",
    frameworkRefs: ["Cyber Essentials - Security Update Management"],
    suggestionRule: "eol",
    qualityExamples: {
      poor: "One or more servers are running an unsupported operating system with no patches available.",
      average: "A small number of servers remain on an unsupported OS with a migration plan in place.",
      good: "All servers have been confirmed on a currently supported OS version.",
      excellent: "All servers run supported OS versions, with automated inventory reporting flagging any server approaching end-of-support well ahead of time.",
    },
  },
  {
    key: "if-1-2",
    section: "data-infrastructure",
    level: 1,
    question: "Is unsupported software removed from devices and servers once it reaches end of life?",
    description: "End-of-life applications (not just the operating system) are uninstalled rather than left running unpatched.",
    example: "An annual software audit removing unsupported versions (e.g. old Java, unsupported line-of-business apps) from the estate.",
    frameworkRefs: ["Cyber Essentials - Security Update Management"],
    qualityExamples: {
      poor: "Unsupported/end-of-life software is left installed and running across the estate.",
      average: "Unsupported software is removed occasionally but there's no regular audit process.",
      good: "An annual software audit removes unsupported versions from the estate.",
      excellent: "Software is inventoried continuously with automated alerts when an application approaches end of life, and removal/upgrade is actioned promptly.",
    },
  },
  {
    key: "if-2-1",
    section: "data-infrastructure",
    level: 2,
    question: "Are endpoint operating systems kept patched on a regular cadence?",
    description: "A defined patching cadence/SLA applied consistently across all end-user device operating systems.",
    example: "Intune/WSUS pushes critical OS patches automatically within two weeks of release.",
    frameworkRefs: ["Cyber Essentials - Security Update Management"],
    qualityExamples: {
      poor: "No defined patching cadence exists for endpoint operating systems.",
      average: "Patches are applied but on an ad hoc basis with no defined SLA.",
      good: "Critical OS patches are pushed automatically within two weeks of release via Intune/WSUS.",
      excellent: "Patching follows a defined SLA by severity, is pushed automatically, and compliance is monitored with non-compliant devices flagged.",
    },
  },
  {
    key: "if-2-2",
    section: "data-infrastructure",
    level: 2,
    question: "Do all physical servers remain under an active vendor warranty?",
    description: "Server hardware is covered by vendor warranty/support so faults can be repaired quickly.",
    example: "All physical servers tracked in the asset register with warranty expiry dates, renewed before lapsing.",
    frameworkRefs: ["Good practice - Asset Management"],
    suggestionRule: "warranty",
    qualityExamples: {
      poor: "One or more physical servers are out of warranty with no vendor support available.",
      average: "Warranty status is known but some servers are approaching expiry with no renewal scheduled.",
      good: "All physical servers are tracked in the asset register with warranty expiry dates, renewed before lapsing.",
      excellent: "Warranty status is tracked centrally with automated alerts ahead of expiry, and renewals/replacements are budgeted for proactively.",
    },
  },
  {
    key: "if-2-3",
    section: "data-infrastructure",
    level: 2,
    question: "Are server operating systems patched on a regular cadence?",
    description: "A defined patching cadence/SLA applied to server operating systems, prioritised by severity.",
    example: "Critical server CVEs patched within a week, tracked via a patch management tool.",
    frameworkRefs: ["CIS Control 7"],
    qualityExamples: {
      poor: "Server patching is ad hoc with no defined cadence or SLA.",
      average: "Patches are applied periodically but critical CVEs aren't prioritised or tracked.",
      good: "Critical server CVEs are patched within a week, tracked via a patch management tool.",
      excellent: "Server patching follows a strict SLA by severity, is tracked centrally, and compliance is reported on regularly.",
    },
  },
  {
    key: "if-2-4",
    section: "data-infrastructure",
    level: 2,
    question: "Is all physical hardware protected by an Uninterruptible Power Supply?",
    description: "Servers/network kit are protected from power cuts/surges by UPS units, preventing corruption/outages.",
    example: "Server room and comms cabinets each on a UPS sized to allow graceful shutdown during a power cut.",
    frameworkRefs: ["Good practice - Physical Security"],
    qualityExamples: {
      poor: "No UPS protection is in place for servers/network equipment.",
      average: "Some equipment is protected by a UPS but coverage isn't complete across the estate.",
      good: "Server room and comms cabinets are each protected by a UPS sized for graceful shutdown.",
      excellent: "All critical hardware is protected by UPS units that are sized, tested regularly and integrated with automated graceful shutdown.",
    },
  },
  {
    key: "if-2-5",
    section: "data-infrastructure",
    level: 2,
    question: "Is access to file shares restricted so staff only see what they need?",
    description: "Least-privilege access control on file shares/folders, not open access for all staff.",
    example: "Departmental shares locked down with security groups so HR/Finance data isn't visible to all staff.",
    frameworkRefs: ["CIS Control 3"],
    qualityExamples: {
      poor: "File shares are open to all staff with no access restrictions.",
      average: "Some departmental shares are restricted but access isn't consistently reviewed.",
      good: "Departmental shares are locked down with security groups so sensitive data isn't visible to all staff.",
      excellent: "Access is enforced via security groups on a least-privilege basis, with permissions reviewed regularly and unused access removed.",
    },
  },
  {
    key: "if-2-6",
    section: "data-infrastructure",
    level: 2,
    question: "Is physical IT equipment stored in an appropriate, secure location?",
    description: "Servers/network equipment are kept in a secure, environmentally suitable space (locked, cooled, tidy).",
    example: "Servers in a locked comms room with access-controlled entry, rather than an open office cupboard.",
    frameworkRefs: ["Good practice - Physical Security"],
    qualityExamples: {
      poor: "Servers/network equipment are stored in an open, unsecured space (e.g. an open cupboard or shared office).",
      average: "Equipment is stored in a dedicated room but access isn't controlled or monitored.",
      good: "Servers are kept in a locked comms room with access-controlled entry.",
      excellent: "Servers are kept in a locked, access-controlled, environmentally monitored room, with entry logged and reviewed periodically.",
    },
  },
  {
    key: "if-3-1",
    section: "data-infrastructure",
    level: 3,
    question: "Is critical infrastructure housed in a purpose-built, resilient location?",
    description: "Critical infrastructure sits in a purpose-built space (fire suppression, cooling, restricted access) rather than a repurposed room.",
    example: "A dedicated comms room with fire suppression, cooling and access logging for all critical hardware.",
    frameworkRefs: ["Good practice - Physical Security"],
    qualityExamples: {
      poor: "Critical infrastructure sits in a repurposed space with no fire suppression or environmental controls.",
      average: "A dedicated room exists but lacks fire suppression or consistent access logging.",
      good: "A dedicated comms room with fire suppression, cooling and access logging houses all critical hardware.",
      excellent: "A dedicated, resilient comms room with fire suppression, cooling, redundant power and full access logging is reviewed and maintained regularly.",
    },
  },
  {
    key: "if-3-2",
    section: "data-infrastructure",
    level: 3,
    question: "Has management access to internet-facing routers, switches and firewalls been locked down?",
    description: "Admin interfaces for perimeter devices aren't exposed to the internet, only accessible internally/via VPN.",
    example: "Firewall/router admin portals only reachable from an internal management VLAN, never from the public internet.",
    frameworkRefs: ["Cyber Essentials - Secure Configuration"],
    qualityExamples: {
      poor: "Admin interfaces for perimeter devices are reachable directly from the public internet.",
      average: "Admin access has been restricted on some devices but not consistently across the whole estate.",
      good: "Firewall/router admin portals are only reachable from an internal management VLAN, never the public internet.",
      excellent: "Admin access to all perimeter devices is restricted to an internal management VLAN, protected by MFA, and access attempts are logged and reviewed.",
    },
  },

  // ---------------- Networking ----------------
  {
    key: "nw-1-1",
    section: "network-wifi",
    level: 1,
    question: "Is a dedicated firewall protecting the boundary of the internal network?",
    description: "A dedicated firewall (not just ISP router defaults) controls traffic at the network perimeter.",
    example: "A business-grade firewall appliance with rules reviewed, replacing the ISP-supplied router.",
    frameworkRefs: ["Cyber Essentials - Boundary Firewalls"],
    qualityExamples: {
      poor: "The network relies solely on the ISP-supplied router with no dedicated firewall.",
      average: "A business-grade firewall is in place but rules haven't been reviewed since installation.",
      good: "A business-grade firewall appliance is in place with rules reviewed periodically.",
      excellent: "A business-grade firewall is in place with rules formally reviewed on a schedule and changes going through an approval process.",
    },
  },
  {
    key: "nw-1-2",
    section: "network-wifi",
    level: 1,
    question: "Does the business provide a managed wireless network for staff?",
    description: "A managed, secured Wi-Fi network is available for staff use (rather than relying on personal hotspots).",
    example: "A WPA2/WPA3-Enterprise staff Wi-Fi network managed centrally with per-user credentials.",
    frameworkRefs: ["Cyber Essentials - Secure Configuration"],
    qualityExamples: {
      poor: "No managed staff Wi-Fi network is provided.",
      average: "A staff Wi-Fi network exists but uses a shared password rather than per-user credentials.",
      good: "A WPA2/WPA3-Enterprise staff Wi-Fi network is managed centrally with per-user credentials.",
      excellent: "A WPA2/WPA3-Enterprise staff Wi-Fi network is centrally managed with per-user credentials, monitored for rogue access points and reviewed regularly.",
    },
  },
  {
    key: "nw-1-3",
    section: "network-wifi",
    level: 1,
    question: "Are host-based firewalls enabled on every individual device?",
    description: "A software firewall running locally on each device, blocking unauthorised inbound connections even when off the corporate network.",
    example: "Windows Defender Firewall (or equivalent) enabled with default-deny inbound rules on every laptop and desktop.",
    frameworkRefs: ["Cyber Essentials - Firewalls"],
    qualityExamples: {
      poor: "Host-based firewalls are disabled or not configured on devices.",
      average: "Host-based firewalls are enabled on most devices but rules aren't standardised.",
      good: "Windows Defender Firewall (or equivalent) is enabled with default-deny inbound rules on every device.",
      excellent: "Host-based firewalls are enforced centrally via policy on every device, with default-deny inbound rules and compliance monitored.",
    },
  },
  {
    key: "nw-2-1",
    section: "network-wifi",
    level: 2,
    question: "Is a separate Guest Wireless Network available for visitors?",
    description: "Visitors get their own isolated Wi-Fi network that cannot reach internal systems or data.",
    example: "A guest SSID on its own VLAN with internet-only access, isolated from staff devices/servers.",
    frameworkRefs: ["CIS Control 12"],
    qualityExamples: {
      poor: "Visitors use the same Wi-Fi network as staff with no isolation.",
      average: "A guest SSID exists but isn't isolated on its own VLAN.",
      good: "A guest SSID sits on its own VLAN with internet-only access, isolated from staff devices/servers.",
      excellent: "A guest SSID is isolated on its own VLAN with internet-only access, bandwidth-limited, and access is logged and reviewed.",
    },
  },
  {
    key: "nw-2-2",
    section: "network-wifi",
    level: 2,
    question: "Is your internet connection sized appropriately for the office?",
    description: "Internet bandwidth/resilience is sized appropriately for the number of users and business needs.",
    example: "A leased-line or dual-WAN internet connection sized against measured peak usage, reviewed periodically.",
    frameworkRefs: ["Good practice - Capacity Planning"],
    qualityExamples: {
      poor: "The internet connection is undersized for the number of users, causing regular slowdowns.",
      average: "The connection is broadly adequate but hasn't been reviewed against current usage or growth plans.",
      good: "A leased-line or dual-WAN connection is sized against measured peak usage and reviewed periodically.",
      excellent: "Connection capacity is sized against measured peak usage, reviewed regularly against growth plans, with resilience (dual-WAN/failover) in place.",
    },
  },
  {
    key: "nw-2-3",
    section: "network-wifi",
    level: 2,
    question: "Is the core physical network managed?",
    description: "Switches/access points are enterprise-managed (centrally configured/monitored), not unmanaged consumer kit.",
    example: "Managed switches/APs configured and monitored via a central controller, replacing unmanaged desktop switches.",
    frameworkRefs: ["Good practice - Network Management"],
    qualityExamples: {
      poor: "No management across the switches.",
      average: "Simple switch management with graphical interface. All switches have at least 1 Gb speed on all ports.",
      good: "Minimum of 1 Gb speeds across the network. Switch and routing equipment is configured and documented for the specific network.",
      excellent: "Joined up networking plan with detailed documentation and understanding. Multiple vLAN's separating out key traffic segments. Routing rules to protect and prioritise the traffic.",
    },
  },
  {
    key: "nw-3-1",
    section: "network-wifi",
    level: 3,
    question: "Are key services, systems and departments network traffic segregated?",
    description: "Different types of traffic/systems are isolated from each other (VLANs) to limit lateral movement.",
    example: "Separate VLANs for staff, guests, CCTV/IoT and servers, with firewall rules controlling traffic between them.",
    frameworkRefs: ["CIS Control 12"],
    qualityExamples: {
      poor: "Guest WiFi traffic is limited to internet only.",
      average: "All guest traffic is segregated on to a separate vLAN with internet only access.",
      good: "All guest traffic is segregated on to a separate vLAN with internet only access. Limited vLANs in place to segregate internal traffic for traffic priority.",
      excellent: "All traffic is segregated on to a separate vLAN to allow for traffic priority and security. vLANs may include: Production Servers, Test Environment, Internet Facing DMZ, Corporate WIFI, Guest WIFI (Internet Only), Corporate Mobile Devices (Speed Limited), Company Phone Systems (VoIP Priority).",
    },
  },
  {
    key: "nw-3-2",
    section: "network-wifi",
    level: 3,
    question: "Are network ports restricted to prevent unauthorised access?",
    description: "Unused switch ports are disabled or authenticated, preventing an unknown device simply being plugged in.",
    example: "802.1X port authentication or disabling unused switch ports by default.",
    frameworkRefs: ["CIS Control 12"],
    qualityExamples: {
      poor: "Most switch ports are left active whether in use or not, so any device plugged into a spare socket gets straight onto the network.",
      average: "Obviously unused ports (e.g. in empty offices) are disabled, but this isn't checked consistently across all switches.",
      good: "All unused switch ports are disabled by default as standard practice, and only enabled when a device is deployed to that port.",
      excellent: "Unused ports are disabled by default and active ports use 802.1X authentication, so even a plugged-in device can't reach the network without a valid certificate/credential.",
    },
  },
  {
    key: "nw-3-3",
    section: "network-wifi",
    level: 3,
    question: "Do you have a process to approve & document firewall rules?",
    description: "Firewall rule changes go through a documented approval/review process rather than ad hoc edits.",
    example: "A change-request process requiring sign-off and documentation before any new firewall rule is added.",
    frameworkRefs: ["Cyber Essentials Plus"],
    qualityExamples: {
      poor: "Approval is sought to make changes to the firewall.",
      average: "Approval is sought from a pre-agreed list of authorisers and a record is kept of the change.",
      good: "Approval is sought from a pre-agreed list of authorisers and a record is kept of the change. The change passes through a change control process which includes a rollback plan.",
      excellent: "Approval is sought from a pre-agreed list of authorisers and a record is kept of the change. The change passes through a change control process which includes a rollback plan. Regular reviews are scheduled to remove redundant rules.",
    },
  },
  {
    key: "nw-3-4",
    section: "network-wifi",
    level: 3,
    question: "Do you have a secondary backup internet service for use if the primary fails?",
    description: "A resilient failover internet connection (e.g. 4G/5G or secondary ISP) keeps the business online if the primary line fails.",
    example: "A 4G/5G failover router that automatically takes over if the primary leased line drops.",
    frameworkRefs: ["Good practice - Resilience"],
    qualityExamples: {
      poor: "No secondary internet connection is in place - a primary line outage takes the whole site offline.",
      average: "A secondary connection exists (e.g. a spare 4G dongle) but switching over requires manual intervention.",
      good: "A secondary internet service is in place and automatically fails over if the primary connection drops.",
      excellent: "A secondary internet service automatically fails over with no noticeable disruption, and failover is tested on a regular schedule to confirm it works.",
    },
  },
  {
    key: "nw-4-1",
    section: "network-wifi",
    level: 4,
    question: "Is outbound internet traffic blocked as default?",
    description: "Outbound traffic is denied by default and only permitted rules/destinations are allowed out, limiting data exfiltration/C2 traffic.",
    example: "Firewall configured with a default-deny outbound policy, with explicit allow rules for required services only.",
    frameworkRefs: ["CIS Control 13"],
    qualityExamples: {
      poor: "Outbound traffic is allowed by default with no restriction on where devices can connect to.",
      average: "Some outbound restrictions exist (e.g. blocked categories via web filtering) but there's no default-deny policy.",
      good: "The firewall is configured with a default-deny outbound policy, with allow rules added for required business services.",
      excellent: "A default-deny outbound policy is enforced and reviewed regularly, with unexpected outbound connection attempts alerting the IT team.",
    },
  },
  {
    key: "nw-5-1",
    section: "network-wifi",
    level: 5,
    question: "Are the firewalls & network monitored by a Security Operations Centre?",
    description: "Firewall and network telemetry is actively monitored 24/7 by a SOC, not just logged and forgotten.",
    example: "Firewall and IDS/IPS logs streamed to a SOC-monitored SIEM with round-the-clock alerting on anomalous traffic.",
    frameworkRefs: ["CIS Control 13", "CIS IG3"],
    qualityExamples: {
      poor: "Firewall logs are generated but nobody actively reviews them.",
      average: "Logs are collected centrally and occasionally reviewed, but there's no round-the-clock monitoring.",
      good: "Firewall and network logs are streamed to a SIEM and reviewed regularly by the IT team during business hours.",
      excellent: "Firewall and network telemetry is monitored 24/7 by a SOC, with defined alerting and response procedures for anomalous traffic.",
    },
  },

  // ---------------- Remote Working ----------------
  {
    key: "rw-1-1",
    section: "general",
    level: 1,
    question: "Is all external access to your network protected by Multi Factor Authentication?",
    description: "Connecting to company systems from outside the office requires a second authentication factor.",
    example: "VPN and remote desktop logins require MFA app approval in addition to a password.",
    frameworkRefs: ["Cyber Essentials - User Access Control"],
    qualityExamples: {
      poor: "Multi Factor Authentication is available in some systems and enabled by staff sometimes if they understand it.",
      average: "All Administrator accounts, for all systems have MFA enabled for remote access. There is no central policy or enforcement for user accounts but some users have enabled it.",
      good: "Administrator and User accounts have MFA enforced by a centrally controlled system for all remote access. This is manually controlled through a process.",
      excellent: "Administrator and User accounts have MFA enforced automatically by a centrally controlled system for all remote access. It is not possible to get remote access without an MFA enforced account.",
    },
  },
  {
    key: "rw-2-1",
    section: "general",
    level: 2,
    question: "Do mobile workers utilise VPN when not in the office?",
    description: "Staff working remotely connect via an encrypted VPN tunnel rather than directly over the open internet.",
    example: "Field staff laptops configured with an always-on VPN client connecting back to the office network.",
    frameworkRefs: ["CIS Control 12"],
    qualityExamples: {
      poor: "No VPN is in place - mobile workers connect directly over the open internet.",
      average: "A VPN is available but it's optional, so use is inconsistent across mobile workers.",
      good: "Company wide VPN is in place and mobile workers are required to connect through it, though it must be started manually.",
      excellent: "Centrally controlled, always-on VPN is in place on all mobile devices, connecting automatically with no user action required.",
    },
  },
  {
    key: "rw-2-2",
    section: "general",
    level: 2,
    question: "Do you have a remote working policy?",
    description: "A documented policy setting expectations for securely working outside the office (device use, networks, data handling).",
    example: "A remote working policy covering use of public Wi-Fi, screen privacy, and secure storage of company kit at home.",
    frameworkRefs: ["Cyber Essentials - Governance"],
    qualityExamples: {
      poor: "No remote working policy in place.",
      average: "Advice and processes are in place but there is no written down policy detailing the processes.",
      good: "Detailed policy in place which details when remote working is allowed and responsibilities of employees to keep company systems secure.",
      excellent: "Detailed policy in place which details when remote working is allowed and responsibilities of employees to keep company systems secure. Employee signature is gained to show the policy has been read and accepted.",
    },
  },

  // ---------------- Security ----------------
  {
    key: "sec-1-1",
    section: "cyber-controls",
    level: 1,
    question: "Are administrator accounts limited to a number of authorised individuals?",
    description: "Only a small, known set of people hold administrative privileges across systems.",
    example: "Domain admin rights limited to two named IT staff, reviewed periodically.",
    frameworkRefs: ["Cyber Essentials - User Access Control"],
    qualityExamples: {
      poor: "Unknown but the vast majority of users are not administrators.",
      average: "Administrators are restricted to a limited number of people but these are not user specific and people share the login details.",
      good: "Administrators are limited to identified individuals who have their own logins.",
      excellent: "There is a policy in place around who can be an Administrator. Accounts are limited to identified individuals who have their own logins and there is a regular review in place to remove permissions if no longer required.",
    },
  },
  {
    key: "sec-1-2",
    section: "cyber-controls",
    level: 1,
    question: "Do you enforce password strength via digital controls?",
    description: "A minimum password standard (length/complexity) is enforced by systems, not left to individual choice.",
    example: "A 12-character minimum with complexity enforced via Active Directory/Azure AD password policy.",
    frameworkRefs: ["Cyber Essentials - User Access Control"],
    qualityExamples: {
      poor: "No enforced password policy - users choose their own passwords with no minimum length or complexity.",
      average: "A basic password policy is enforced (e.g. minimum length) but not consistently across all systems.",
      good: "A strong password policy (length and complexity) is enforced via Active Directory/Azure AD across all user accounts.",
      excellent: "A strong password policy is enforced tenant-wide, combined with a password manager and regular password strength audits.",
    },
  },
  {
    key: "sec-1-3",
    section: "cyber-controls",
    level: 1,
    question: "Do you have an email protection system in place?",
    description: "Email is filtered for spam, malware and phishing before it reaches the inbox.",
    example: "A cloud email security gateway (e.g. Mimecast, Defender for Office 365) scanning all inbound/outbound mail.",
    frameworkRefs: ["CIS Control 9"],
    suggestionRule: "cyber-control",
    controlAreaKeywords: ["email"],
    qualityExamples: {
      poor: "No dedicated email protection system - only the basic filtering built into the mailbox provider.",
      average: "Basic spam filtering is in place but not a dedicated anti-phishing/anti-malware email security product.",
      good: "A dedicated email security gateway is in place scanning all inbound and outbound mail for spam, malware and phishing.",
      excellent: "A dedicated email security gateway is in place with advanced phishing/impersonation protection and attachment sandboxing, tuned and reviewed regularly.",
    },
  },
  {
    key: "sec-1-4",
    section: "cyber-controls",
    level: 1,
    question: "Do you have Endpoint Protection on all your Servers?",
    description: "Anti-malware/EDR protection installed, enabled and updating on every server.",
    example: "Defender for Servers or an equivalent EDR agent deployed and reporting on every physical/virtual server.",
    frameworkRefs: ["Cyber Essentials - Malware Protection"],
    suggestionRule: "cyber-control",
    controlAreaKeywords: ["endpoint protection", "edr", "antivirus", "anti-malware"],
    qualityExamples: {
      poor: "No company wide Endpoint Protection is in place.",
      average: "Mixed Endpoint Protection in place with no central control. This may involve built in operating system products such as Microsoft Defender.",
      good: "Company wide Endpoint Protection is in place which is installed on all the servers manually.",
      excellent: "Centrally controlled Endpoint Protection is in place on all corporate machines and has a dedicated Malware, Firewall and Ransomware module.",
    },
  },
  {
    key: "sec-1-5",
    section: "cyber-controls",
    level: 1,
    question: "Do you have Multi-Factor Authentication turned on for all user accounts?",
    description: "Every user account (not just admins) requires a second factor to sign in.",
    example: "MFA enforced tenant-wide for every Microsoft 365/Google Workspace account.",
    frameworkRefs: ["Cyber Essentials - User Access Control"],
    suggestionRule: "cyber-control",
    controlAreaKeywords: ["multi-factor", "mfa"],
    qualityExamples: {
      poor: "MFA is not enabled for any user accounts.",
      average: "MFA is enabled for some accounts (e.g. admins only) but not enforced tenant-wide.",
      good: "MFA is enforced for all user accounts across the organisation.",
      excellent: "MFA is enforced for all user accounts using phishing-resistant methods (authenticator app/hardware key), with Conditional Access blocking legacy authentication.",
    },
  },
  {
    key: "sec-1-6",
    section: "cyber-controls",
    level: 1,
    question: "Have all default passwords been changed?",
    description: "No system, device or application is left on its factory-default admin credentials.",
    example: "Every switch/AP/firewall/appliance has a unique, strong password set during deployment - none left as 'admin/admin'.",
    frameworkRefs: ["Cyber Essentials - Secure Configuration"],
    qualityExamples: {
      poor: "Default passwords are still in use on some devices/systems.",
      average: "Most default passwords have been changed but this has not been formally verified across the whole estate.",
      good: "All devices and systems have had default passwords changed to unique, strong credentials.",
      excellent: "All devices and systems have unique, strong passwords, with periodic audits confirming no defaults remain and new devices checked before deployment.",
    },
  },
  {
    key: "sec-1-7",
    section: "cyber-controls",
    level: 1,
    question: "Is email protected by Multi Factor Authentication?",
    description: "Signing into company email specifically requires MFA, closing off a common attacker entry point.",
    example: "Conditional Access requiring MFA on every sign-in to Exchange Online/Gmail.",
    frameworkRefs: ["Cyber Essentials - User Access Control"],
    suggestionRule: "cyber-control",
    controlAreaKeywords: ["multi-factor", "mfa", "email"],
    qualityExamples: {
      poor: "Email accounts can be signed into without MFA.",
      average: "MFA is available for email but not enforced for all users.",
      good: "MFA is enforced for all sign-ins to company email.",
      excellent: "MFA is enforced for all email sign-ins via Conditional Access, with legacy authentication protocols blocked.",
    },
  },
  {
    key: "sec-1-8",
    section: "cyber-controls",
    level: 1,
    question: "Do you remove or disable unnecessary user accounts and pre-installed software?",
    description: "Default/guest accounts and bundled bloatware that could be exploited are removed or disabled as part of device setup.",
    example: "Guest and default local admin accounts disabled, and pre-installed trial software removed from every new device image.",
    frameworkRefs: ["Cyber Essentials - Secure Configuration"],
    qualityExamples: {
      poor: "Default/guest accounts and pre-installed software are left in place on devices.",
      average: "Some unnecessary accounts/software are removed but not as a consistent part of the build process.",
      good: "Guest and default accounts are disabled and pre-installed software removed as standard as part of every device build.",
      excellent: "Guest/default accounts are disabled and bloatware removed as standard, with a documented build checklist and periodic audits confirming compliance.",
    },
  },
  {
    key: "sec-1-9",
    section: "cyber-controls",
    level: 1,
    question: "Are user accounts uniquely assigned to individuals rather than shared between staff?",
    description: "Every login can be traced to a single named person - no shared reception/warehouse logins.",
    example: "Each staff member has their own named account; shared front-desk PCs use individual logins, not one shared password.",
    frameworkRefs: ["Cyber Essentials - User Access Control"],
    qualityExamples: {
      poor: "Multiple staff share the same login for one or more systems.",
      average: "Most staff have individual accounts but some shared logins remain (e.g. a shared front-desk PC).",
      good: "Every staff member has a uniquely assigned account - no shared logins in use.",
      excellent: "Every staff member has a uniquely assigned account, enforced by policy, with periodic reviews to catch and remove any shared credentials.",
    },
  },
  {
    key: "sec-2-1",
    section: "cyber-controls",
    level: 2,
    question: "Are all administrative accounts used for only administrative activities?",
    description: "Admins have a separate day-to-day account for email/browsing, and only use the privileged account for admin tasks.",
    example: "IT staff use a standard user account for daily work and a separate admin account only for server/AD changes.",
    frameworkRefs: ["CIS Control 5"],
    qualityExamples: {
      poor: "Administrators use their privileged account for day-to-day tasks such as email and browsing.",
      average: "Some admins have separate accounts but this is not enforced for everyone with privileged access.",
      good: "All administrators have a separate standard account for daily work and only use their admin account for admin tasks.",
      excellent: "All administrators have a separate standard account for daily work; admin accounts cannot access email/internet and are subject to just-in-time elevation.",
    },
  },
  {
    key: "sec-2-2",
    section: "cyber-controls",
    level: 2,
    question: "Are external sender warnings implemented on incoming emails from outside the organisation?",
    description: "Emails from outside the organisation are visibly flagged to help staff spot impersonation/phishing attempts.",
    example: "An automatic '[External]' banner added to the subject/body of any email from outside the company domain.",
    frameworkRefs: ["CIS Control 9"],
    qualityExamples: {
      poor: "No external sender warnings are shown on incoming email.",
      average: "External sender warnings are enabled for some mailboxes but not organisation-wide.",
      good: "External sender warnings are enabled organisation-wide on all incoming email.",
      excellent: "External sender warnings are enabled organisation-wide, reinforced by regular phishing awareness training so staff know how to respond.",
    },
  },
  {
    key: "sec-2-3",
    section: "cyber-controls",
    level: 2,
    question: "Does the boundary firewall have an active security subscription?",
    description: "The firewall's threat intelligence/IPS/content-filtering subscription is current, not lapsed.",
    example: "An active, renewed security subscription keeping IPS signatures and web filtering categories up to date.",
    frameworkRefs: ["Cyber Essentials Plus"],
    qualityExamples: {
      poor: "The boundary firewall has no active security subscription (IPS/content filtering).",
      average: "A security subscription exists but has lapsed or is not consistently renewed.",
      good: "The boundary firewall has an active, current security subscription with up-to-date signatures.",
      excellent: "The boundary firewall has an active security subscription that is centrally monitored, with alerts reviewed and renewal tracked to avoid lapses.",
    },
  },
  {
    key: "sec-2-4",
    section: "cyber-controls",
    level: 2,
    question: "Are critical and high-severity security updates applied within 14 days of release, in line with Cyber Essentials requirements?",
    description: "A defined SLA matching the Cyber Essentials requirement for patching high-risk vulnerabilities within 14 days of release.",
    example: "Patch compliance reports confirming the 14-day SLA is met for critical/high CVEs across servers and endpoints.",
    frameworkRefs: ["Cyber Essentials - Security Update Management"],
    qualityExamples: {
      poor: "No defined SLA for patching - critical/high updates are applied on an ad-hoc basis.",
      average: "A patching process exists but critical/high updates are not consistently applied within 14 days.",
      good: "Critical and high-severity updates are applied within 14 days of release across servers and endpoints.",
      excellent: "Critical and high-severity updates are applied within 14 days as standard, with automated patch compliance reporting confirming the SLA is met.",
    },
  },
  {
    key: "sec-2-5",
    section: "cyber-controls",
    level: 2,
    question: "Do you have a formal process for approving and granting user access to systems and data before it is provisioned?",
    description: "Access requests are approved by a manager/data owner before an account or permission is created, not granted on request alone.",
    example: "An access request form requiring line manager sign-off before IT provisions a new system login.",
    frameworkRefs: ["Cyber Essentials - User Access Control"],
    qualityExamples: {
      poor: "Access to systems and data is granted on request with no formal approval step.",
      average: "An approval process exists for some systems but is not applied consistently.",
      good: "A formal process requires manager/data owner approval before access is provisioned for any system.",
      excellent: "A formal process requires manager/data owner approval before access is provisioned, with access requests logged and periodically reviewed.",
    },
  },
  {
    key: "sec-3-1",
    section: "cyber-controls",
    level: 3,
    question: "Are applications restricted to an approved list of known applications?",
    description: "Only approved software can install/run on company devices, blocking unknown/unauthorised executables.",
    example: "Application allow-listing (e.g. Windows Defender Application Control) restricting execution to an approved list.",
    frameworkRefs: ["CIS Control 2"],
    qualityExamples: {
      poor: "Any application can be installed and run on company devices.",
      average: "Some restrictions on software installation exist but unapproved applications can still run.",
      good: "Only an approved list of known applications can run on company devices.",
      excellent: "Application allow-listing is enforced organisation-wide, with the approved list reviewed and updated as part of a formal change process.",
    },
  },
  {
    key: "sec-3-2",
    section: "cyber-controls",
    level: 3,
    question: "Are third party applications patched regularly?",
    description: "Non-OS software (browsers, PDF readers, Java, line-of-business apps) is kept patched, not just the operating system.",
    example: "Third-party patch management tooling keeping Chrome, Adobe and Java up to date across the estate.",
    frameworkRefs: ["CIS Control 7"],
    qualityExamples: {
      poor: "Third-party applications (browsers, PDF readers, etc.) are not routinely patched.",
      average: "Some third-party applications are patched but not via a consistent, organisation-wide process.",
      good: "Third-party applications are kept patched across the estate via dedicated patch management tooling.",
      excellent: "Third-party applications are kept patched via dedicated tooling with compliance reporting confirming coverage across the whole estate.",
    },
  },
  {
    key: "sec-3-3",
    section: "cyber-controls",
    level: 3,
    question: "Have you applied the recommended vendor Security Baselines for systems within your infrastructure?",
    description: "Systems are configured against recognised vendor/industry hardening baselines rather than default settings.",
    example: "Microsoft Security Baselines/CIS Benchmarks applied via Group Policy or Intune to servers and workstations.",
    frameworkRefs: ["CIS Control 4"],
    qualityExamples: {
      poor: "Systems are left on default vendor configurations with no hardening applied.",
      average: "Some hardening has been applied but not aligned to a recognised baseline.",
      good: "Recognised vendor/industry security baselines (e.g. Microsoft Security Baselines, CIS Benchmarks) are applied to servers and workstations.",
      excellent: "Recognised security baselines are applied and enforced via policy (Group Policy/Intune), with periodic checks to confirm no drift from baseline.",
    },
  },
  {
    key: "sec-3-4",
    section: "cyber-controls",
    level: 3,
    question: "Is access to data configured to ensure only the users who require it have visibility?",
    description: "Least-privilege data access enforced across systems and file stores, reviewed periodically.",
    example: "Role-based access control on core systems, with access reviewed and stale permissions removed each quarter.",
    frameworkRefs: ["CIS Control 3"],
    qualityExamples: {
      poor: "Data access is not restricted - most users can see far more than they need.",
      average: "Some access restrictions are in place but permissions have not been reviewed for some time.",
      good: "Access to data is configured so only users who need it have visibility, based on role.",
      excellent: "Role-based least-privilege access is enforced and formally reviewed on a regular basis, with stale permissions removed.",
    },
  },
  {
    key: "sec-3-5",
    section: "cyber-controls",
    level: 3,
    question: "Do you run internal authenticated vulnerability scans across a representative sample of your devices, as required for Cyber Essentials Plus?",
    description: "Cyber Essentials Plus verification tests a representative sample of devices (servers, workstations) with authenticated scans/local checks to confirm patching and configuration.",
    example: "An internal authenticated vulnerability scan of a representative sample of devices ahead of the annual CE+ audit, with findings remediated first.",
    frameworkRefs: ["Cyber Essentials Plus - Vulnerability Management"],
    qualityExamples: {
      poor: "No internal authenticated vulnerability scanning is carried out.",
      average: "Vulnerability scanning is carried out but not authenticated, or only covers a small subset of devices.",
      good: "Internal authenticated vulnerability scans are run across a representative sample of devices ahead of CE+ assessment.",
      excellent: "Internal authenticated vulnerability scans are run regularly across a representative sample of devices, with findings remediated before the annual CE+ audit.",
    },
  },
  {
    key: "sec-4-1",
    section: "cyber-controls",
    level: 4,
    question: "Is a vulnerability scan run on your external points of presence such as firewalls and routers?",
    description: "Regular external vulnerability scanning of internet-facing infrastructure, with findings tracked to remediation.",
    example: "Quarterly external vulnerability scans of public IP ranges with findings remediated to an agreed SLA.",
    frameworkRefs: ["CIS Control 7"],
    qualityExamples: {
      poor: "No external vulnerability scanning of internet-facing infrastructure is carried out.",
      average: "External scanning is carried out occasionally/ad-hoc with no tracked remediation.",
      good: "Regular external vulnerability scans are run against internet-facing infrastructure with findings tracked to remediation.",
      excellent: "Regular external vulnerability scans are run against internet-facing infrastructure, with findings remediated to an agreed SLA and re-tested to confirm closure.",
    },
  },
  {
    key: "sec-4-2",
    section: "cyber-controls",
    level: 4,
    question: "Is data access audited for access, changes & permissions?",
    description: "Access to sensitive data and permission changes are logged and reviewed, not just controlled.",
    example: "File/SharePoint audit logging enabled and reviewed for unusual access patterns or permission changes.",
    frameworkRefs: ["CIS Control 8"],
    qualityExamples: {
      poor: "Access to sensitive data and permission changes are not logged or reviewed.",
      average: "Some logging is enabled but is not routinely reviewed.",
      good: "Access to sensitive data and permission changes are logged and reviewed for unusual activity.",
      excellent: "Access to sensitive data and permission changes are logged, reviewed on a regular basis, and feed into a wider audit/alerting process.",
    },
  },
  {
    key: "sec-4-3",
    section: "cyber-controls",
    level: 4,
    question: "Is your infrastructure setup for hardware level monitoring & alerts?",
    description: "Server/network hardware health (disk, temperature, power, RAID status) is proactively monitored and alerted on.",
    example: "Out-of-band management (iDRAC/iLO) and monitoring tooling alerting IT before a hardware failure causes downtime.",
    frameworkRefs: ["Good practice - Proactive Monitoring"],
    qualityExamples: {
      poor: "No proactive hardware health monitoring is in place - failures are found reactively.",
      average: "Some hardware monitoring exists but does not cover all critical infrastructure.",
      good: "Hardware health (disk, temperature, power, RAID) is proactively monitored with alerts across critical infrastructure.",
      excellent: "Hardware health is proactively monitored with alerts across all infrastructure, integrated with out-of-band management for remote diagnosis before failures cause downtime.",
    },
  },
  {
    key: "sec-4-4",
    section: "cyber-controls",
    level: 4,
    question: "Are all Critical and High severity vulnerabilities found during testing remediated within the timeframe required for Cyber Essentials Plus?",
    description: "Cyber Essentials Plus requires any critical/high vulnerability discovered during the audit to be fixed before certification is granted.",
    example: "A remediation tracker showing all Critical/High findings from the last CE+ scan closed out before the audit deadline.",
    frameworkRefs: ["Cyber Essentials Plus - Vulnerability Management"],
    qualityExamples: {
      poor: "Critical/high vulnerabilities found during testing are not tracked to remediation.",
      average: "Some remediation happens but is not completed before certification deadlines.",
      good: "All Critical and High severity vulnerabilities found during testing are remediated within the CE+ required timeframe.",
      excellent: "All Critical and High severity vulnerabilities are remediated well within the CE+ timeframe, with a documented remediation tracker and re-test evidence.",
    },
  },
  {
    key: "sec-5-1",
    section: "cyber-controls",
    level: 5,
    question: "Are all internally developed applications externally reviewed regularly?",
    description: "In-house software/scripts are subject to independent security review (code review/pen test), not just internal sign-off.",
    example: "An annual third-party security review/pen test of any bespoke internally-developed application.",
    frameworkRefs: ["CIS Control 16", "CIS IG3"],
    qualityExamples: {
      poor: "In-house developed applications/scripts are never independently reviewed.",
      average: "Internal review takes place but no independent/external review is carried out.",
      good: "In-house developed applications are subject to independent external security review on a regular basis.",
      excellent: "In-house developed applications undergo annual third-party security review/penetration testing, with findings tracked to remediation.",
    },
  },
  {
    key: "sec-5-2",
    section: "cyber-controls",
    level: 5,
    question: "Do you review logs on a regular basis for signs of malicious behaviour?",
    description: "Security/system logs are actively reviewed (not just retained) for indicators of compromise.",
    example: "A weekly log review process (or SOC/SIEM) flagging repeated failed logins, privilege escalation or unusual data access.",
    frameworkRefs: ["CIS Control 8", "CIS IG3"],
    qualityExamples: {
      poor: "Logs are retained but not actively reviewed for signs of malicious activity.",
      average: "Logs are reviewed occasionally/reactively, typically only after an incident.",
      good: "Logs are reviewed on a regular (e.g. weekly) basis for indicators of compromise.",
      excellent: "Logs are continuously monitored (SOC/SIEM) with defined processes for triaging and escalating suspicious activity.",
    },
  },
  {
    key: "sec-5-3",
    section: "cyber-controls",
    level: 5,
    question: "Do you review threat intelligence from vendors and relevant authorities?",
    description: "The organisation actively consumes threat intelligence (vendor advisories, NCSC alerts) to inform defensive priorities.",
    example: "Subscribed to NCSC/vendor threat advisories, with relevant alerts triaged and acted on by the IT/security team.",
    frameworkRefs: ["CIS Control 17", "CIS IG3"],
    qualityExamples: {
      poor: "No threat intelligence sources are monitored or acted upon.",
      average: "Threat intelligence is occasionally reviewed but not acted on consistently.",
      good: "Threat intelligence from vendors and relevant authorities (e.g. NCSC) is subscribed to and reviewed regularly.",
      excellent: "Threat intelligence is actively consumed and triaged, with relevant alerts driving prioritised action across the IT/security team.",
    },
  },
  {
    key: "sec-5-4",
    section: "cyber-controls",
    level: 5,
    question: "Is endpoint security continually monitored by a Security Operations Centre?",
    description: "Endpoint EDR alerts are actively monitored and triaged 24/7 by a SOC, not just left to auto-remediate.",
    example: "EDR telemetry streamed into a SOC-monitored console with 24/7 triage and response to confirmed threats.",
    frameworkRefs: ["CIS Control 17", "CIS IG3"],
    qualityExamples: {
      poor: "Endpoint security alerts are not actively monitored - EDR is left to auto-remediate only.",
      average: "Endpoint alerts are reviewed periodically but not by a dedicated SOC function.",
      good: "Endpoint EDR alerts are actively monitored and triaged by a SOC during business hours.",
      excellent: "Endpoint EDR alerts are continuously monitored and triaged 24/7 by a SOC, with confirmed threats responded to immediately.",
    },
  },
];

export function getQuestionsForSection(section: QuestionnaireSectionSlug) {
  return CYBER_QUESTIONNAIRE.filter((q) => q.section === section);
}

export function getQuestionsForLevel(level: QuestionnaireLevel) {
  return CYBER_QUESTIONNAIRE.filter((q) => q.level === level);
}

/**
 * Which questionnaire "framework" a question belongs to, derived from its
 * frameworkRefs tags. Lets users run the full Unleashed questionnaire, or
 * narrow it down to just the questions relevant to Cyber Essentials (the
 * base self-assessment for IT infrastructure) or Cyber Essentials Plus
 * (the separate, independently-verified certification).
 *
 * These two are kept deliberately non-overlapping: a question is either a
 * Cyber Essentials (infrastructure) control, or a Cyber Essentials Plus
 * (independent technical verification) control - never both. Mixing the
 * two would misrepresent what each certification actually requires, since
 * CE+ questions cover on-site/remote technical testing that has no
 * equivalent in the CE self-assessment.
 */
export type QuestionnaireFramework = "unleashed" | "cyber-essentials" | "cyber-essentials-plus";

export const QUESTIONNAIRE_FRAMEWORK_LABELS: Record<QuestionnaireFramework, string> = {
  unleashed: "Unleashed (All Questions)",
  "cyber-essentials": "Cyber Essentials",
  "cyber-essentials-plus": "Cyber Essentials Plus",
};

/**
 * Short citation shown under the framework filter, and against each
 * Cyber Essentials / Cyber Essentials Plus-tagged question, so clients can
 * see which official document/version the requirement is drawn from.
 */
export const QUESTIONNAIRE_FRAMEWORK_SOURCES: Partial<Record<QuestionnaireFramework, string>> = {
  "cyber-essentials": "Exact IASME Cyber Essentials requirement - reference Danzell questionnaire, April 2026 release.",
  "cyber-essentials-plus": "Exact IASME Cyber Essentials Plus requirement - reference Danzell questionnaire, April 2026 release.",
};

export function getQuestionFrameworks(q: QuestionnaireQuestion): QuestionnaireFramework[] {
  const frameworks: QuestionnaireFramework[] = ["unleashed"];
  const isCEPlus = q.frameworkRefs.some((r) => r.includes("Cyber Essentials Plus"));
  // Base Cyber Essentials matches refs containing "Cyber Essentials" but
  // NOT the "Plus" variant, so the two filters never cross.
  const isCE = !isCEPlus && q.frameworkRefs.some((r) => r.includes("Cyber Essentials"));
  if (isCE) frameworks.push("cyber-essentials");
  if (isCEPlus) frameworks.push("cyber-essentials-plus");
  return frameworks;
}

export function getQuestionsForFramework(framework: QuestionnaireFramework) {
  if (framework === "unleashed") return CYBER_QUESTIONNAIRE;
  return CYBER_QUESTIONNAIRE.filter((q) => getQuestionFrameworks(q).includes(framework));
}

/**
 * Bonus scoring points (client-specified): a question mapped to Cyber
 * Essentials is worth 25 extra points, one mapped to Cyber Essentials Plus
 * is worth 50. Since getQuestionFrameworks() above already guarantees a
 * question is tagged as CE or CE+ but never both, a question can only ever
 * earn one of these bonuses - never both added together.
 */
export const CYBER_ESSENTIALS_BONUS_POINTS = 25;
export const CYBER_ESSENTIALS_PLUS_BONUS_POINTS = 50;

export function getQuestionBonusPoints(q: QuestionnaireQuestion): number {
  const isCEPlus = q.frameworkRefs.some((r) => r.includes("Cyber Essentials Plus"));
  const isCE = !isCEPlus && q.frameworkRefs.some((r) => r.includes("Cyber Essentials"));
  if (isCEPlus) return CYBER_ESSENTIALS_PLUS_BONUS_POINTS;
  if (isCE) return CYBER_ESSENTIALS_BONUS_POINTS;
  return 0;
}
