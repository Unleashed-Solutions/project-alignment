@AGENTS.md

# Align IQ (project-alignment)

Internal Unleashed platform: client CRM, alignment/assessments/roadmaps, workshops, marketing and live visibility (Defender, Acronis, CyberSmart, later HaloPSA). Full context, modules and build order: `docs/PROJECT_BRIEF.md`. Read it before starting a new feature.

## Non-negotiable rules

1. **This repo is public.** Never commit client data, real names/emails of client staff, exported reports, database files, API keys, tokens, passwords or `.env` files. Real client data may live in the local database (`prisma/*.db`, git-ignored) or, later, Azure SQL — never in tracked files. Seeds, fixtures and examples use invented demo data only (see `prisma/seed.ts`). Before every commit, check `git status` for `.db`, `.xlsx`, `.csv`, `.pdf`, `.pptx` or `.env` files and leave them out. If you notice any of these in the repo, stop and tell the user.
2. **Secrets live in Azure Key Vault** (read via environment variables at runtime). Never hard-code them, never log them, never write them to the database in plain text.
3. **Every query is scoped by client.** Any read or write of client-owned data must filter by the client(s) the signed-in user is allowed to see. Build so a client-facing login can be added later without rewriting queries.
4. **Sign-in comes later — build so it drops in.** Current phase is building features locally with no auth (Entra ID SSO is added before hosting). Until then: get the current user only via `lib/current-profile.ts` and client scope only via a single helper, never ad hoc, so Entra and roles (`Admin`, `Sales`, `Technical`, `ServiceDesk`, `Marketing`) can replace them in one place. **Never deploy or expose the app beyond localhost without sign-in.**
5. **Audit sensitive actions** (once sign-in exists). Viewing, changing, exporting or deleting client data writes to the audit log (who, what, when, which client).
6. **Data stays in the UK.** Azure resources in UK South; don't add third-party services that store client data outside the UK/EU without asking.
7. **No hard dependency on HaloPSA.** CRM owns its own tables; Halo (if kept) is an optional sync source.

## Stack

- Next.js (App Router) + TypeScript, Tailwind + shadcn/ui, Recharts, @dnd-kit
- Prisma 6 — **moving from SQLite to Azure SQL (`sqlserver` provider)**. Write migrations that work on SQL Server; avoid SQLite-only behaviour.
- Hosting: Azure App Service (UK South); integrations as Azure Functions on timers; files in Azure Blob Storage.
- Deploy: GitHub Actions → staging slot → production.

## Integrations

- Each vendor (Defender/Graph, Acronis, CyberSmart, HaloPSA) gets its own module under `lib/integrations/<vendor>/` with a client, a mapper and a sync job.
- Syncs write **snapshots** (dated rows) so trends can be reported; they never overwrite manual assessment answers without recording the source.
- Use API keys / app registrations only — never a person's login.

## Working practice

- Work on a branch and open a pull request; don't push straight to `main`.
- Plan first for anything touching the schema, auth or integrations.
- Run `npm run lint` and `npm run build` before committing.
- Keep the brief's "Decisions so far" and "Open questions" up to date when the user decides something.
