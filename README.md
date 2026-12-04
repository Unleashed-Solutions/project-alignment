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
