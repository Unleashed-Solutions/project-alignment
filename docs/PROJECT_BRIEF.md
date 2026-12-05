# Align IQ — Project Brief

Align IQ (this repo, `project-alignment`) is Unleashed's internal platform for managing, mapping and roadmapping clients. It grows the existing Project Alignment audit and roadmap tool into one staff-facing web app with five modules that share a single client record.

## Goal

One place where staff can see everything about a client — its estate, risks, live security and backup posture, projects, workshops, marketing and pipeline — and turn that into a roadmap and revenue.

The core loop:

```
Live data (Visibility) → flags & assessments → recommended projects → opportunities (CRM)
        ↑                                                         ↓
   Workshops  ←──────────── Marketing segments & campaigns ←──────┘
```

## Users

- **Staff only** for now (sales, vCIO/technical, service desk, marketing, admins).
- **Clients may get access later.** Design for it now: every record is scoped to a client, and every query filters by client, so a client login later is a new role, not a rebuild.

## Structure: everything is driven by the client

Landing page → **Enter Align IQ** (person/workstream selection, not sign-in) → **Homepage** → open a Client → everything for that account:

**Homepage** provides display-only executive, technology, client-excellence, service-desk and commercial focuses using existing scoped read models. Sales, Marketing and Senior leadership workstreams are independent of the person's title. Everyone retains full local access and all accounts remain visible; no assignments or permission controls are introduced. Existing Portfolio overview and all operational navigation remain in place. The local backend profile stub remains unchanged; choosing a display identity is not an authenticated identity or a reassignment of existing profile-owned records.

Requested staff display names/titles are supplied privately through `ALIGN_IQ_WORKSPACE_PEOPLE` (a JSON array of `key`, `name`, `title`, `focus`), never tracked in this public repository. Supported focuses: `executive`, `technology`, `client-excellence`, `service-desk`, `commercial`. Without configuration the entry page lists existing local profiles; invalid configuration surfaces an error. Selection uses separate HTTP-only presentation cookies and does not overwrite profile/customer rows.

**Marketing** has one heading with Sales proposal builder, LinkedIn post generator, Email campaign builder and Sales collateral. User-authored drafts use explicit shared app Save/Load/list/edit with a required title, optional Client/project references, updated time and optimistic saved revision. Creator is presentation attribution, never an authentication/privacy boundary. Client references are validated against the central Client scope; project references must match the selected Client or its Parent. Captured labels and historical references are stored independently so later Client/project changes never rewrite a proposal snapshot.

Proposals follow **Draft -> Finalised in-app snapshot -> Revise as new draft**, retaining the old immutable finalised version and its manual content/pricing. Finalised is not sent, accepted, approved or won; no client/project/pipeline facts are changed. A saved/print-friendly view is available without an export dependency or changes to branded reports. Conflicting saves retain the user's fields and offer explicit reload or Save as new draft.

Existing per-person/tool/account browser copies remain available through explicit Save local draft, Load browser draft and recovery/import. Import never clears browser copies or overwrites an existing app record. There are no automatic server writes. **AI generation is deferred**, including provider keys, model/package downloads and inference. Marketing has an internal **Connections / Knowledge sources** pending checklist (AI provider choice, SharePoint, Outlook and LinkedIn), not a new sidebar heading or working connection buttons. The existing Companies House key requirement is listed separately under Lead Finder coverage. No knowledge base, email sending, social publishing or external integration is added.

**Recommendations** has one heading with planned structures for lead qualification/scoring, lead-to-client journey, next-best actions, evidence-backed recommendations, commercial decisions, delivery/benefits and data freshness/provenance. No recommendation engine, access/approval controls, duplicated Lead Finder or new operational backend is introduced.

| Section | Contents | Colour |
|---|---|---|
| **Client overview** | Details, contacts, current services, licensing, activity, opportunities, service health | Navy |
| **Client Inventory** | (was Core IT and Cyber Audit) compute, servers, network, cyber, software | Cyan |
| **CTO Workshops** | AI Copilot Adoption, AI Data Readiness, Backup & Business Continuity, MSP / IT Services Evaluation | Cyan |
| **CISO Workshops** | CTO Foundations (CTO Questionnaire, CE Readiness, Brilliant Basics, Backup & DR), CE Full, CE Plus, ISO 27001, M365 Hardening, Core IT Policy | Purple |
| **Product Consolidation** | (was Project Consolidation) Microsoft, Acronis | Pink |
| **Strategic Planning** | Flagged items, pipeline, projects, roadmap | Blue |
| **Service Reporting** | CyberSmart, HaloPSA, Microsoft Defender, Acronis tiles, trends and connections | Pink |

Cross-client views: **All-client pipeline**, **Service reporting (all clients)**, Portfolio overview, Report Centre.

**Current services** on each client record: Fractional CTO workshops, Fractional CISO workshops (status each), Managed IT services (Core IT Support, RMM, 365 Backup, EDR, Email Security, ISPM, XDR, MDR, Security Awareness Training, Local Backup, Cloud Backup, Disaster Recovery), and Licensing (Microsoft/Google licence types, seats, cost, renewal). Managed-service presence derives only from explicitly mapped Cyber Controls Installed Yes/No, or an explicit manual override. Missing/unanswered evidence stays Unknown; conflicting records and incomplete site coverage are labelled separately. Provider/product evidence never establishes whether Unleashed provides it.

**Provided by Unleashed** is a separate nullable Yes/No choice, blank until explicitly recorded. Existing explicit provider choices are retained. Only Yes counts as "with us"; only an explicit No enables a service-gap opportunity. CTO Foundations defaults to questionnaire completeness: every current question answered means Complete even with negative findings, not compliant/certified. Partial questionnaires stay In progress. Manual workshop overrides are retained and can be reset to questionnaire completeness; other workshops are not inferred from Foundations.

**Pipeline:** projects are the opportunities. Stages: **Flagged → Live project → Quoting → Forecast → Won / Closed lost.** Assessment flags and service gaps enter as Flagged; Won makes the project live delivery work. Value = priced tasks (or the project's one-off + 12 × monthly).

**Design:** Unleashed brand from the proposal decks — navy `#071A3F`, cyan `#12C7E9`, purple `#7B36EE`, pink `#FF229E`, plus green `#138C68` and blue `#0B5BAD`; flat bold tiles, navy title bands.

## Decisions so far

- **Staff only**, client access possibly later.
- **HaloPSA is undecided** (keep or retire). The app must not depend on Halo: CRM has its own tables; Halo becomes an optional sync source later. CRM and service-desk functions are built last.
- **CyberSmart** via its REST API using an API key — never a user login.
- **Code stays on GitHub** (`Unleashed-Solutions/project-alignment`). The repo is **public**, so it must never contain client data, credentials or `.env` files.
- **Build the platform first, sign-in last.** Features are built and used locally without auth; Entra ID, roles and the audit log are added before the app is hosted in Azure. Code keeps user and client-scope lookups in single helpers so this is a drop-in change.
- **Repo goes private at launch** (when hosting in Azure). Until then real client data stays in the git-ignored local database only.
- **Everything is client-driven** (see Structure). Opportunities live in Strategic Planning as project pipeline stages, not a separate CRM table.
- **A workshop is an assessment**; if an assessment flags something, that's an opportunity.
- **Marketing page structures are available.** Functional generation, external connections, sending/posting and document workflows remain deferred.
- **Microsoft Defender is in Service Reporting** alongside CyberSmart, HaloPSA and Acronis. Connectors are stubbed and run on demo data until API keys are added.
- **Halo opportunities later:** stages will map to Halo, and creating an opportunity here should create one in Halo (`haloOpportunityId` field and `HALO_STAGE_MAP` placeholder in place).

## Target architecture

| Layer | Choice |
|---|---|
| App | Next.js (current stack), Azure App Service, **UK South** |
| Database | **Azure SQL** (UK South), via Prisma — migrating from SQLite |
| Files | Azure Blob Storage (documents, workshop decks, exports) |
| Sign-in | **Microsoft Entra ID** SSO with MFA; app roles: Admin, Sales, Technical/vCIO, ServiceDesk, Marketing |
| Integrations | Azure Functions on timers pulling vendor APIs into snapshot tables |
| Secrets | **Azure Key Vault** for every API key and connection string |
| Deploy | GitHub Actions → App Service staging slot → production |
| Backup | Azure SQL point-in-time restore + long-term retention / immutable copies outside day-to-day admin reach |
| Compliance | Audit log of who viewed, changed or exported client data (UK GDPR) |

## Build order

1. **Platform (local, no auth)** — client-driven structure, rebrand, client record, current services, licensing, pipeline, service reporting on demo data. ← in review
2. **Connectors** — CyberSmart, HaloPSA, Defender, Acronis APIs replacing demo data; Halo opportunity sync.
3. **Launch foundations** — Entra sign-in and roles, audit log, Azure SQL, Key Vault, App Service (UK South), CI/CD, repo private. No hosting before this is done.

## Open questions

- Keep or retire HaloPSA?
- Confirm what the CyberSmart API exposes on the current plan.
- Which Defender data source: per-tenant Graph via GDAP/Lighthouse, or Defender for Business portal APIs?
