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

## Modules

| # | Module | Scope | Status |
|---|---|---|---|
| 1 | **CRM** | Contacts, opportunities/pipeline (stage, value, close date), activities (calls, meetings, notes), quotes linked to projects and the pricebook, account health | Simple contacts early; full CRM last |
| 2 | **Alignment** | Asset inventory (6 categories), assessments (cyber, M365 hardening, BCDR, Copilot adoption, Cyber Essentials, ISPM/CIS, policy), flagging, recommended projects, Kanban, roadmap, budgets, PPTX/PDF/Excel reports | Exists — harden |
| 3 | **Workshops** | Workshop catalogue, scheduled sessions, attendees, agendas, outputs; findings feed assessments, actions become projects or opportunities | New |
| 4 | **Marketing** | Segments built from app data (e.g. "Windows 10 devices", "no Cyber Essentials", "backup not tested"), campaigns, events, leads, attribution to opportunities. Sending tool TBD (integrate, don't build email sending) | New |
| 5 | **Visibility** | Scheduled syncs from Microsoft Defender (via Graph), Acronis, CyberSmart (REST API) and later HaloPSA. Per-client health, daily snapshots for trends, and assessments updated automatically | New (Microsoft/Acronis partly started) |

## Decisions so far

- **Staff only**, client access possibly later.
- **HaloPSA is undecided** (keep or retire). The app must not depend on Halo: CRM has its own tables; Halo becomes an optional sync source later. CRM and service-desk functions are built last.
- **CyberSmart** via its REST API using an API key — never a user login.
- **Code stays on GitHub** (`Unleashed-Solutions/project-alignment`). The repo is **public**, so it must never contain client data, credentials or `.env` files.
- **Marketing sending tool:** still open (decide before module 4).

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

0. **Foundations** — Entra sign-in and roles, Azure SQL, App Service (UK South), Key Vault, audit log, CI/CD. No real client data until this is done.
1. **Harden Alignment** — move existing modules onto the foundations, enforce role and client scoping, tidy reports. Add a **simple Contacts** table (name, email, role, client) for workshops and marketing.
2. **Visibility** — Defender, Acronis, CyberSmart syncs; client health view; auto-updating assessments. (Halo later.)
3. **Workshops.**
4. **Marketing** (after choosing a sending tool).
5. **CRM and service desk** — full pipeline; Halo decision made by then.

## Open questions

- Keep or retire HaloPSA?
- Marketing sending tool (HubSpot, Mailchimp, Dynamics, or export only)?
- Confirm what the CyberSmart API exposes on the current plan.
- Which Defender data source: per-tenant Graph via GDAP/Lighthouse, or Defender for Business portal APIs?
