# Project Alignment

Project Alignment is a lifecycle management & cybersecurity assessment tool for IT audits. It lets you import audit data (from Excel spreadsheets or manual entry), maintain an asset inventory across six categories, automatically flag risk items, and convert flagged items into drag-and-drop projects with Kanban boards and a roadmap timeline.

## Tech Stack

- **Next.js 16 (App Router)** + **TypeScript**
- **Tailwind CSS** + **shadcn/ui** (built on `@base-ui/react` primitives)
- **Prisma 6** ORM with **SQLite**
- **@dnd-kit** for drag and drop
- **SheetJS (xlsx)** for Excel import
- **Recharts** for dashboard visualisations
- **date-fns** for date handling

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local `.env` file containing the SQLite connection:

   ```dotenv
   DATABASE_URL="file:./dev.db"
   ```

   Keep environment files and databases out of Git. A recovered source checkout
   does not include customer databases, backups, or the original environment file.

3. Generate the Prisma client and initialize a new, empty local database from the current schema:

   ```bash
   npx prisma generate
   npx prisma db push
   ```

   This creates an empty `prisma/dev.db`. The historical migrations do not fully
   reproduce the current schema (including `UserProfile`), so migration deployment
   alone is insufficient for a fresh checkout. Use this initialization only for
   a new local database; do not point it at the original or a customer database.
   Sample data is optional:
   `npx prisma db seed` deletes existing data, so run it only against a disposable database.

4. Run the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

   If another checkout already runs on port 3000, leave it running and use
   `npm run dev -- --port 3001`, then open `http://localhost:3001`.

## Lead Finder (local, staff-only)

`/lead-finder` provides bounded Companies House incorporation/SIC searches and
explicitly saved, profile-owned reviews. Configure `COMPANIES_HOUSE_API_KEY`
privately in the server environment (Azure Key Vault at deployment), then restart.
Do not paste keys into the UI, chat or tracked files. Missing configuration and
upstream failures are shown explicitly; no demo results replace real searches.

The five shared windows are last 12/6/3 calendar months, seven inclusive UK
calendar dates, and Today, using Europe/London. Month ends are clamped safely.
Company searches request 25 records per click, cap coverage at 500, and use
incorporation dates, not retrieval dates. Sector filters accept official
five-digit SIC codes. Registered offices are not proof of trading location.

Headcount remains Unknown unless explicitly saved as a manual exact count or
range with a user-reviewed organisation source/date. LinkedIn, Beauhurst and
CompanyData links are labelled searches, not verified matches or paid API access.
Find a Tender is fetched directly on demand without a key: 100 candidate notices
per click, capped at 500, filtered in-app by original tender-release publication
date and managed-IT/cyber keywords. API update filters only bound candidate
retrieval; package export dates and amendments never become new listing dates.
Coverage, exclusions, last-fetched time and failures are explicit. Pagination
tokens expire after 15 minutes or a server restart. Public data is used under OGL.
All leads combines actual loaded company/tender records and saved reviews, with
source-identifier deduplication. Other tender portals remain supplementary links.

Charity, recruitment and CEO appointment discovery use manual source guidance in
this version, not automated UK-wide feeds. OSCR restricts marketing
use, so Scottish register data is not ingested as leads. Guardian Jobs has closed.
Source dates, unknown dates, future starts, awards, closing dates and unconfirmed
status remain distinct; All leads covers only the displayed saved dataset.

Apply the additive `20261205030000_lead_reviews` migration only after backing up
an existing database and rehearsing on a separate copy. Never seed/reset customer
data. The table uses client-independent staff-profile ownership, not automatic
client creation. This app must remain localhost-only until sign-in is implemented.

Official references: [Companies House search](https://developer-specs.company-information.service.gov.uk/companies-house-public-data-api/reference/search/advanced-company-search),
[rate limits](https://developer.company-information.service.gov.uk/developer-guidelines/),
[SIC codes](https://resources.companieshouse.gov.uk/sic/),
[Charity Commission API](https://api-portal.charitycommission.gov.uk/),
[OSCR usage restrictions](https://www.oscr.org.uk/about-charities/search-the-register/download-the-scottish-charity-register/oscr-public-apis/),
[CCNI register](https://www.charitycommissionni.org.uk/charity-search/),
[Find a Tender API](https://www.find-tender.service.gov.uk/Developer/Documentation),
[Contracts Finder API](https://www.contractsfinder.service.gov.uk/apidocumentation/Notices/1/GET-Published-Notice-OCDS-Search).

Focused checks (Node 24 / PowerShell):
`node --conditions=react-server --import tsx --test tests\lead-finder.test.ts`.

## Data Model

The app models six IT audit asset categories, each with its own field set and enum lookups (Status, Warranty Status, Criticality, Risk Rating, Migration Status):

1. **Data Infrastructure** — servers, physical/virtual, OS/hypervisor, warranty & EOS/EOSL dates
2. **Network & WiFi** — switches, firewalls, access points, firmware, PoE
3. **Client Compute** — end-user devices, quantity, replacement priority
4. **Software** — systems/licences, hosting model, contract renewal dates
5. **Cyber Security Controls** — control coverage, MFA, testing cadence, risk rating
6. **Migration Readiness** — checks, evidence, remediation status per migration area

See `prisma/schema.prisma` for the full schema.

## Features

- **Client/Site Management** — manage multiple audited clients/sites
- **Asset Inventory** — tabbed views per category with inline click-to-edit cells
- **Excel Import** — upload `.xlsx` audit workbooks; sheets are auto-mapped to categories by column-header scoring
- **Auto-Assessment Engine** — flags expired warranties, lapsed EOS/EOSL dates, missing cyber controls, High/Critical risk ratings, Blocked status, and renewals due within 90 days — recomputed on every create/update
- **Assessment Dashboard** — traffic-light summary cards + chart of flagged items per category
- **Flagged Items View** — filterable, cross-category list of everything needing attention
- **Drag & Drop Project Builder** — drag flagged items onto a new or existing project to create tasks
- **Projects** — Kanban board (To Do / In Progress / Done) and timeline view per project, with notes and priority tracking
- **Roadmap** — cross-project timeline of all active work

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npx prisma studio` — browse/edit the SQLite database
- `npx prisma migrate dev` — apply schema migrations
- `npx prisma db seed` — (re)seed sample data
