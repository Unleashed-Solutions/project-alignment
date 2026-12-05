import type { ServiceAssessmentDefinition, ServiceAssessmentQuestion } from "@/lib/service-assessments";
import { M365_CONTROL_SECTIONS } from "@/lib/specialist-assessments";

function questions(sections: Record<string, string[]>): ServiceAssessmentQuestion[] {
  return Object.entries(sections).flatMap(([section, prompts]) =>
    prompts.map((prompt, index) => ({
      id: `${section.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index + 1}`,
      reference: `${section.slice(0, 3).toUpperCase()}-${index + 1}`,
      section,
      prompt,
      evidencePrompt: "Record the current position, named owner, supporting evidence and any agreed improvement action.",
      guidance: "Assess the control against documented evidence rather than intention alone.",
      answerType: "Status and evidence",
    })),
  );
}

function assessment(
  id: string,
  title: string,
  shortTitle: string,
  description: string,
  sections: Record<string, string[]>,
): ServiceAssessmentDefinition {
  return {
    id,
    title,
    shortTitle,
    description,
    sourceLabel: "Unleashed Audit Builder service workbook",
    scoring: "status",
    questions: questions(sections),
  };
}

const m365Questions: ServiceAssessmentQuestion[] = M365_CONTROL_SECTIONS.flatMap((section) =>
  section.controls.map((control, index) => ({
    id: `m365-${section.id}-${index + 1}`,
    reference: `M365-${section.id.toUpperCase()}-${String(index + 1).padStart(2, "0")}`,
    section: section.title,
    prompt: `Is ${control.toLowerCase()} securely configured, consistently applied and supported by current evidence?`,
    evidencePrompt: "Record the current configuration, finding, objective evidence, security risk, recommendation, owner and delivery action.",
    guidance: "Assess the complete tenant scope using Microsoft configuration evidence, Secure Score data, policy exports, logs and representative samples.",
    answerType: "Status and evidence",
  })),
);

export const ADDITIONAL_SERVICE_ASSESSMENTS: Record<string, ServiceAssessmentDefinition> = {
  "copilot-adoption": assessment(
    "copilot-adoption",
    "Microsoft Copilot Adoption Assessment",
    "Copilot Adoption",
    "Client-scoped readiness, governance, adoption and value assessment for Microsoft Copilot.",
    {
      "Strategy and Outcomes": [
        "Is there an agreed executive sponsor and accountable business owner for Copilot adoption?",
        "Are priority business outcomes, success measures and expected value clearly documented?",
        "Have suitable high-value use cases been identified and prioritised by role or department?",
        "Is the rollout aligned to the organisation's wider digital, data and AI strategy?",
      ],
      "Licensing and Technical Readiness": [
        "Are Microsoft 365 licensing, identity and application prerequisites confirmed?",
        "Are supported Office applications deployed and kept current across the target user group?",
        "Are Teams, SharePoint and OneDrive adoption levels sufficient to support grounded Copilot use?",
        "Is a controlled pilot group defined with representative users and technical support?",
      ],
      "Data and Security": [
        "Has oversharing across SharePoint, Teams and OneDrive been assessed and remediated?",
        "Are sensitivity labels, retention and data-loss prevention controls appropriate for Copilot?",
        "Are privileged access, conditional access and multi-factor authentication controls mature?",
        "Is there an agreed process for monitoring risky prompts, data exposure and inappropriate use?",
      ],
      "People and Adoption": [
        "Is role-based training available for end users, champions, managers and support teams?",
        "Is there a champion network and structured feedback process for the pilot and wider rollout?",
        "Are acceptable-use guidance, prompt standards and responsible AI expectations published?",
        "Is adoption measured through active use, repeat use, satisfaction and outcome indicators?",
      ],
      "Value and Continuous Improvement": [
        "Are benefits baselined so time savings, quality improvements and risk reduction can be measured?",
        "Is there a process to review licences and recover or reassign underused subscriptions?",
        "Are successful prompts, use cases and lessons learned captured in a reusable library?",
        "Is there a quarterly governance review covering value, risk, adoption and future opportunities?",
      ],
    },
  ),
  "backup-business-continuity": assessment(
    "backup-business-continuity",
    "Backup, Disaster Recovery and Business Continuity Assessment",
    "Backup and Continuity",
    "Detailed resilience assessment covering protection, recovery, testing, crisis response and continuity governance.",
    {
      "Governance and Business Impact": [
        "Is there an approved business continuity policy with named executive ownership?",
        "Has a business impact analysis identified critical services, dependencies and maximum tolerable downtime?",
        "Are recovery time and recovery point objectives agreed with service owners?",
        "Are backup, disaster recovery and business continuity responsibilities documented and understood?",
      ],
      "Backup Coverage": [
        "Are all servers, virtual machines, databases and critical application workloads protected?",
        "Are Microsoft 365 or Google Workspace email, files and collaboration data independently backed up?",
        "Are endpoint or specialist-device backups provided where business data is stored locally?",
        "Are backup schedules, retention periods and exclusions documented and regularly reviewed?",
      ],
      "Security and Resilience": [
        "Are backup administration accounts protected by MFA and separated from production identities?",
        "Are immutable, offline or logically isolated backup copies maintained?",
        "Are backup repositories encrypted in transit and at rest?",
        "Are failed jobs, capacity warnings and suspicious deletion activity monitored and escalated?",
      ],
      "Recovery and Testing": [
        "Are file-level restores tested regularly with results and corrective actions recorded?",
        "Are full server, application and identity recovery tests completed against agreed objectives?",
        "Is a documented disaster recovery plan available offline and accessible during an outage?",
        "Are recovery dependencies, credentials, licences, suppliers and communications documented?",
      ],
      "Continuity and Crisis Management": [
        "Are manual workarounds documented for critical services that cannot be restored immediately?",
        "Are crisis-management roles, escalation routes and communication templates defined?",
        "Are key suppliers included in continuity exercises and contractually aligned to recovery needs?",
        "Is the complete continuity plan exercised at least annually and improved after each test or incident?",
      ],
    },
  ),
  "m365-hardening": {
    id: "m365-hardening",
    title: "Microsoft 365 Tenancy Hardening Assessment",
    shortTitle: "M365 Hardening",
    description: "Specialist Microsoft 365 security assessment combining tenant context, Microsoft Secure Score, 60 detailed controls and a prioritised improvement register.",
    sourceLabel: "Microsoft Secure Score and Unleashed Audit Builder methodology",
    scoring: "status",
    questions: m365Questions,
  },
  "policy-review": assessment(
    "policy-review",
    "Core IT and Cyber Policy Review",
    "Policy Review",
    "Review of the core policy set, ownership, approval, communication, evidence and review lifecycle.",
    {
      "Policy Governance": [
        "Is there an approved policy framework defining ownership, approval, review and exception management?",
        "Does every policy have a named owner, approver, version, approval date and next review date?",
        "Are policy exceptions risk-assessed, time-limited, approved and centrally recorded?",
        "Are policies communicated to staff with acknowledgement and completion evidence retained?",
      ],
      "Acceptable Use and People": [
        "Is an acceptable-use policy in place covering corporate systems, internet, email and collaboration tools?",
        "Are remote-working, home-working and bring-your-own-device expectations documented?",
        "Are joiner, mover and leaver responsibilities documented with clear HR and IT accountabilities?",
        "Are security awareness, data protection and role-specific training requirements defined?",
      ],
      "Identity and Access": [
        "Is there an access-control policy covering least privilege, approvals, reviews and privileged access?",
        "Are password, MFA, service-account and emergency-access requirements documented?",
        "Are periodic access reviews and dormant-account removal required and evidenced?",
        "Is supplier and third-party access governed through documented controls?",
      ],
      "Data and Information": [
        "Is there a data-protection policy aligned to applicable privacy and regulatory obligations?",
        "Are data classification, handling, retention and secure-disposal requirements documented?",
        "Are encryption, removable media and secure-transfer requirements defined?",
        "Are backup, recovery and records-management requirements included in the policy set?",
      ],
      "Operations and Security": [
        "Are patching, vulnerability management and supported-software requirements documented?",
        "Are endpoint, network, cloud and logging security standards defined?",
        "Are change management, asset management and configuration management policies in place?",
        "Are incident reporting, response, evidence preservation and lessons-learned requirements documented?",
      ],
      "Continuity and Suppliers": [
        "Are business continuity and disaster recovery policies aligned to business impact and recovery objectives?",
        "Are supplier assurance, contract security and ongoing review requirements documented?",
        "Are annual exercises, restore tests and continuity reviews mandated with actions tracked?",
        "Is the full policy suite reviewed after major change, incident or regulatory update?",
      ],
    },
  ),
};
