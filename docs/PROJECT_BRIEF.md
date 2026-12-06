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

Proposals follow **Draft -> Finalised in-app snapshot -> Revise as new draft**, retaining the old immutable finalised version and its content/pricing. Finalised is not sent, accepted, approved or won; no client/project/pipeline facts are changed. Conflicting saves retain the user's fields and offer explicit reload or Save as new draft.

The supplied editable **master PowerPoint** is the sole approved slide library; the other proposal is a finished selection example. Explicitly apply the master format, enter bespoke **What we heard** and **What we recommend**, then explicitly select an OFFICIAL quote and its items. Ordered output is **Who are Unleashed -> What we heard -> Our services -> What we recommend (six native tiles per page) -> Pricing (original six-card design) -> individual recommended services -> optional Additional services**. Reusable company/service text remains editable. Apply/refresh never replaces bespoke/company text or optional pages; replacing previously edited core service pages requires confirmation. Quote metadata refresh never changes retained prices.

Customer output captures selected **SELL, quantities, term and immutable quote revision only**, never internal COST/GP or old reference-client/pricing values. Optional/manual pages do not enter quote totals; unknown pricing remains unset. Exact catalogue IDs map standard assessment/security/managed-service items to supplied one-pagers. CTO/CISO yearly allowances, support/onboarding/custom and unsupported-specific services use the supplied editable scope page rather than an unrelated guide. Twenty-four verified service guides plus editable scope are selectable; specific MDR/server backup/DR guides require explicit matching selection. Additional services are independently selected and explicitly not included in selected quote scope. Long edited service copy continues on supplied scope pages.

Saved native proposals provide genuine editable **PowerPoint download** using JSZip to retain master layouts, branding, styles and logo media; the web/print summary is a separate readable view, not a claim of slide fidelity. Original attachments and protected reporting decks are unchanged. Version-1 native content is retained inside existing draft JSON without a schema migration; old manual drafts and finalised snapshots remain readable. The byte-identical private master is required via `ALIGN_IQ_PROPOSAL_MASTER_PATH` and pinned SHA-256; missing/mismatched input fails explicitly. Never track the customer master, generated customer decks or private paths. `node --conditions=react-server --import tsx prisma/master-test-proposal.ts --create-master-test-proposal` adds only three guarded MASTER TEST fixture rows (new project, fictional official quote and editable native draft), preserving all existing records and user edits.

Existing per-person/tool/account browser copies remain available through explicit Save local draft, Load browser draft and recovery/import. Import never clears browser copies or overwrites an existing app record. There are no automatic server writes. **AI generation is deferred**, including provider keys, model/package downloads and inference. Marketing has an internal **Connections / Knowledge sources** pending checklist (AI provider choice, SharePoint, Outlook and LinkedIn), not a new sidebar heading or working connection buttons. The existing Companies House key requirement is listed separately under Lead Finder coverage. No knowledge base, email sending, social publishing or external integration is added.

**Recommendations** has one heading with planned structures for lead qualification/scoring, lead-to-client journey, next-best actions, evidence-backed recommendations, commercial decisions, delivery/benefits and data freshness/provenance. No recommendation engine, access/approval controls, duplicated Lead Finder or new operational backend is introduced.

**Navigation** is grouped into Homepage, Dashboard chooser, Account management, Sales mapping, Opportunity management, Marketing, Pre-sales, Service Desk, Strategic planning, Project management and Reports. Existing destinations remain available. Account links use the actual Client context; inventory/workshops retain the existing context helper. Recommendations sit under Strategic planning, migration readiness under Client inventory, and administration under Account management. The project chooser opens existing Kanban/timeline tabs; live delivery uses existing **Active** project status, not the sales stage named Live project.

Each of the nine section **heading links opens its own metric-and-navigation dashboard**; the adjacent independent chevron only expands/collapses its submenu. Dashboards use actual scoped records, explicitly distinguish selected Client from All accessible Clients, and never fabricate alerts, generated-report history or realised benefits. Marketing shows the loaded latest 100 saved records rather than claiming exhaustive counts. Existing Homepage presentation and all legacy function routes remain available. Account management keeps open tickets/opportunities/pipeline as dashboard summaries with Service Desk / Opportunity management drilldown, not separate sidebar links. Details and Contacts have dedicated `/clients/[id]/details` and `/clients/[id]/contacts` pages; no selection leads to an explicit Client picker, not an arbitrary Client or a services-page anchor. Selecting a Client also aligns its real Parent context. Report entry links retain the selected Client and may preselect the actual report key.

**CTO Foundations** is one workshop entry. CTO Questionnaire, Cyber Essentials Readiness, Brilliant Basics and Backup and DR are its internal component tabs; full Cyber Essentials / Plus and broader Backup & Business Continuity remain separate. Existing questionnaire-based completion values are preserved and labelled as questionnaire capture, not independent assurance of all components.

The **CTO Foundations Report** retains the established questionnaire presentation and adds all four components' detailed evidence for every selected Client/site. Readiness is questionnaire-derived, never certification. Brilliant Basics and Backup/DR use the same existing control mappings as their dashboard components; absent evidence remains Not recorded/Unknown. Component capture counts are shown separately, so a filled questionnaire does not imply the other components are captured or passed. Original saved questionnaire/manual workshop statuses are not rewritten.

**Renewals** under Account management reuses service/licence, task contract-date and MSP supplier registers. Explicit manual expiry, calendar-day/month notice, owner, next action and source facts are saved as retained revisions linked to the original register row. A renewal date is not proof of contract expiry or a signed/start date; free-text notice policy is never guessed. Calendar-month subtraction clamps to month-end; no working-day adjustment, reminders or auto-renewals run. Unknown and upcoming/overdue dates remain distinct.

**Delivered profitability** under Project management uses manually entered incurred labour/supplier/other cost and realised revenue summaries with explicit basis, actual period/as-of date and source. All amounts remain nullable; enter explicit zero when appropriate, never infer actual costs from planned hours or task budgets. Upfront, individual monthly periods and cumulative delivery-to-date are separate. Only the latest retained snapshot per basis/period is current; revisions are not summed. An initial official quote is retained as the comparable upfront/monthly baseline, not as invoiced revenue. Cumulative delivery-to-date is not compared with a whole-contract quote. Baselines, actuals history and original predictions remain unchanged by later quote application.

**MASTER TEST** is the sole authorised comprehensive synthetic test Client, under the existing multi-site Test Parent. `prisma/master-test.ts --create-master-test` requires an explicit local `DATABASE_URL`, private workspace people and explicit `MASTER_TEST_ENGINEER_KEYS` (`FIRST`, `SECOND`, `THIRD`). It never creates staff/Parent records, alters existing records, resets the database or runs at startup. The exact Client ID/marker/Parent are checked before additive, stable-ID fixtures; unknown/manual ownership refuses the whole transaction. Fixtures cover two sites, reserved-domain contacts, inventories/control/questionnaire/assessment evidence, BCDR applications/benchmarks, services/licences, pipeline/quotes/scopes/tasks, synthetic ticket histories, Marketing drafts/revisions and renewal/actuals snapshots. All copy is visibly DEMO; missing/zero/loss scenarios are deliberate, not actual customer or financial activity. No fake vendor, tender, email or AI results are seeded. Rehearse and compare every pre-existing row before any authorised live addition; reruns preserve user edits.

**Service Desk clocks and communications:** configured first-human-response SLA remains P1 15m / P2 1h / P3 4h / P4 24 business hours. Separate INTERNAL resolution targets are P1 1h / P2 4h / P3 24h / P4 48 business hours, starting at the same first triage. Only Closed pauses resolution; waiting for Client info does not. Recorded closed/reopen intervals preserve accumulated time, original start and breaches; exact deadlines are on time. Response stays frozen after human contact, regardless of close/reopen. Legacy resolution/closure history is explicitly Not recorded, never inferred or backfilled. Queue/detail/desk dashboard clocks tick locally using server snapshots and the London working calendar, resync only while visible, and never write each second. Response misses and internal resolution misses have separate filters.

Closing requires a resolution summary and previously recorded actual human contact, prepares an unsent thanks message and retains history. Reopening requires a reason; repeat lifecycle actions do not duplicate closure/history. Editable receipt, priority, assignment, email-diagnostic and closure templates are drafts only; applying/copying notices never stops SLA or claims delivery. The UI requires explicit confirmation for manually recorded actual diagnostic contact. Mail intake/send remains disconnected. `ALIGN_IQ_SUPPORT_ROUTING` optionally maps `FIRST`/`SECOND`/`THIRD` to private configured display keys; suggestions require confirmation and Save, never overwrite actual assignments. `ALIGN_IQ_SUPPORT_HELPLINE` is optional; unset is shown explicitly, not guessed. Internal resolution targets never appear as promises in customer templates.

**Reports** is the central reporting section. The existing catalogue supports **All reports** and functional-section filters, without altering selected Parent/Clients/report or export content. Product alignment reports also support Sales; inventory/migration reports support Account management; workshops support Sales mapping; strategy supports Strategic planning and Project management. Empty Marketing/Pre-sales/internal Service Desk generated-report sections are explicit, not invented outputs. Existing service, budget, multi-Client and combined reporting views remain accessible.

Service tickets start **New / unrouted** and are explicitly routed to **1st / 2nd / 3rd line or Change** independently of priority/engineer. Existing tickets receive no guessed line. Change clears the current support line but history preserves the old routing; Problems remain non-destructive references. Routing never resets SLA. **Missed SLA** includes unanswered overdue tickets, late completed responses and retained prior breaches, with current/history distinctions and Client/line filters; on-time stopped responses never become overdue. **Alerts** is pending-only for Acronis, Microsoft Defender and CyberSmart; no live feed, summary-to-alert fabrication, external calls or automatic ticket creation.

**Service Desk** is an internal, Client-scoped manual ticket workspace: triage P1/P2/P3/P4, staff display assignment, Incident/Change classification, immutable event history and same-Client Problem references. Problem grouping retains individual tickets, Client references and response histories; there are no destructive merges. Email-to-ticket intake and engineer email sending are explicitly pending in Marketing's Connections checklist. No mailbox, Halo or sending connection is activated.

The **first human response SLA** starts once on first triage. Targets are P1 15 minutes, P2 1 hour, P3 4 hours and P4 **24 business hours**, all Monday-Friday **09:00-17:30 Europe/London**, excluding England/Wales bank holidays. Time outside that window does not accrue. Published GOV.UK dates are held locally for **2026-2029**, verified 5 December 2026; update the local calendar when additional holidays are announced. Dates outside coverage surface a calendar-required state, never a holiday-free assumption. Deadlines/countdowns use server timestamps and calendar calculations, not browser timers; a deadline already missed remains breached even when the working clock is paused.

Reprioritisation uses the **new target with the original triage start and retained breach history**. The first explicit human Customer communication records author/time/text, moves to Customer contacted and permanently freezes the first-response snapshot. Internal notes, automatic acknowledgements and status changes do not stop it. Further lifecycle is In progress / Waiting Client info / Closed; reopen, assignment, classification and Problem changes never restart the first-response clock. There is no resolution SLA. Staff selection is display attribution, not authentication.

**Pre-sales Scope of Works** has its own Pre-sales navigation section; existing `/marketing/scopes` URLs remain intact. Shared, user-authored scopes hold Client/opportunity references, description, deliverables, assumptions, exclusions, optional manual pricing and planned tasks/engineers/hours. Save explicitly; **Add to projects** requires a saved scope, a Client, description/deliverables and named tasks with positive planned hours. It adds tasks once to the linked existing Client/Parent project, or creates one new planned Client project. Repeated handover returns the same project without duplicating tasks. The original scope becomes a retained read-only snapshot; project tasks remain editable through existing Projects, including explicit planned-hours Save. Tasks have **PRESALES** origin, not audit evidence. No sale is marked won, existing opportunity facts overwritten, costs invented from hours, scope generated or scheduling/invoicing engine added.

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

**Pipeline:** projects are the opportunities. Stages: **Flagged → Live project → Quoting → Forecast → Closed won / Closed lost.** Assessment flags and service gaps enter as Flagged; Closed won makes the project live delivery work. Saved manual leads have a separate service/offering type: Managed service, Fractional CTO, Fractional CISO, Licensing, Engineering or Cybersecurity; company/charity/recruitment/tender discovery types remain unchanged. Explicit prediction Save retains nullable monthly cost/sell, upfront cost/sell, a positive whole-month contract term and an optional VAT/pricing note. GP is sell minus cost, with GP/sell margin percentage (not markup); zero sell has no margin. Negative GP is visible. Blank amounts or term stay unknown, never zero or a default 12-month contract.

**Commercial handover / quotes:** explicitly convert a saved lead to one opportunity for an existing selected Client. No Client is automatically created; repeated conversion returns the same linked opportunity. Its original prediction becomes read-only. Opportunity management's manual quote builder saves editable drafts separately; draft Save does not change active figures/stage. Explicit **Apply saved quote as official figures** requires a term and complete described offering/billing/quantity/unit-cost/unit-sell lines. It retains an immutable official financial snapshot, overrides current figures and moves open opportunities to Quoting, never sends, accepts or marks won. Closed stages remain closed. Linked draft revisions preserve older official quotes and predictions; a previous official quote can be explicitly selected again. New Quoting transitions need an official quote; existing legacy Quoting records remain editable and clearly unquoted. Opportunities with retained quote/converted-lead history cannot be deleted.

Monthly, upfront and whole-term cost/sell/GP are separate: whole term = monthly × explicit months + upfront once. GBP unit prices use integer pence, quantities use thousandths, and line totals round once to the penny. VAT is not inferred/calculated. Pipeline precedence is official sell → retained predicted sell → existing legacy task/project pricing, without adding tasks again. Existing **year-one annualisation** (upfront + 12 monthly sells) is explicitly not contract term; unknown values are labelled and excluded from known-value sums. Existing legacy pricing fields, task data and protected report exports remain unchanged.

**Design:** Unleashed brand from the proposal decks — navy `#071A3F`, cyan `#12C7E9`, purple `#7B36EE`, pink `#FF229E`, plus green `#138C68` and blue `#0B5BAD`; flat bold tiles, navy title bands.

**Project Gantt** enhances the existing Timeline tab (and accepts `tab=gantt`) without replacing Kanban or task/pricing records. Day/week zoom, horizontal scrolling, a London Today marker, task status/engineer and explicitly planned hours use recorded dates only. Two dates create an inclusive bar; a single date is a labelled milestone. Undated or invalid/reversed tasks remain visible and unscheduled/invalid, never given guessed dates or dependencies. Selecting a task opens explicit Save dates with revision conflict protection; only start/due dates change, preserving all other task facts.

**Pre-sales project starting points** reuse the 14 names and short non-financial descriptions in the public Unleashed quote builder (`Unleashed-Solutions/unleashed-quote-builder`, index blob `8b503ccfc64e1c96830ee288f3824e6232afe320`). The old personal GitHub Pages URL no longer resolves; the repository redirects to the organisation. Explicit preview/apply changes the type/title/description only, with confirmation before replacing existing text. Saved drafts retain the type and tailored content; old scopes and handover snapshots remain compatible. There are no complete deliverable/assumption/exclusion templates in that source: these remain manual. Historic money, effort/day defaults and unverified licence entitlement claims are omitted; actual-migration scope is blank because its source description is only a pricing rule. The original Wi-Fi ranges overlap at 9 access points and are labelled for review, not silently redefined.

**Grouped quote selection** uses the actual workshop/managed-service catalogue, separate CTO/CISO packages of 4/12/36 days **per year**, one support base plus independent bolt-ons, separate one-off onboarding and verified project types. Selecting items adds editable lines; existing descriptions/manual prices are never replaced. All unit cost/sell and contract term start blank; support unit quantities also remain unknown. Annual allowance is immutable catalogue scope metadata, never a quantity/price multiplier or inferred short-term prorating. Saved optional catalogue IDs retain exact type-aware service mapping; manual/legacy quotes remain compatible and official snapshots/revisions are unchanged. Changing offering/billing clears mapping; Make manual keeps all user-entered values. No historic rates, included bolt-ons, onboarding scopes, quantities or contracted statuses are inferred.

## Decisions so far

- **Staff only**, client access possibly later.
- **HaloPSA is undecided** (keep or retire). The app must not depend on Halo: CRM and the internal Service Desk own their records. Halo and mailbox connections remain optional, deferred sources.
- **CyberSmart** via its REST API using an API key — never a user login.
- **Code stays on GitHub** (`Unleashed-Solutions/project-alignment`). The repo is **public**, so it must never contain client data, credentials or `.env` files.
- **Build the platform first, sign-in last.** Features are built and used locally without auth; Entra ID, roles and the audit log are added before the app is hosted in Azure. Code keeps user and client-scope lookups in single helpers so this is a drop-in change.
- **Repo goes private at launch** (when hosting in Azure). Until then real client data stays in the git-ignored local database only.
- **Everything is client-driven** (see Structure). Opportunities live in Strategic Planning as project pipeline stages, not a separate CRM table.
- **A workshop is an assessment**; if an assessment flags something, that's an opportunity.
- **Marketing internal shared drafts and proposal snapshots are available.** AI generation, external connections, knowledge sources and sending/posting remain deferred.
- **Internal Service Desk and pre-sales handover are available locally.** Business-calendar first-response SLA and reprioritisation policy are defined above; mailbox intake/replies remain pending. No new auth/approval controls or integrations are introduced.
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
