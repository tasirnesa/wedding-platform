# WEDORA – Digital Wedding Invitation & Celebration Management Platform

Initial market: Ethiopia (`ETB`, `Africa/Addis_Ababa`, Amharic & English).

## Project Structure

- `backend/` — Modular monolith API, database schema introspection/migrations (`prisma/`), domain modules, guards, and external provider adapters.
- `frontend/` — Web client covering the 4 web surfaces:
  - `public-site/` (marketing, pricing, template catalogue preview)
  - `customer-dashboard/` (weddings, events, editor, guests, RSVP stats, orders)
  - `invitation-renderer/` (public wedding invitation pages & guest RSVP)
  - `admin-console/` (operations, templates, packages, payment reconciliation, audit)
- `mobile/` — Mobile application for couple/organizer workflows (weddings, guest management, sharing invitation links, venue RSVP check-in).
- `shared/` — Types, constants and validation schemas used by all three apps. It is compiled twice: CommonJS for the backend and ES modules for the web and mobile bundlers.
- `docs/` — SRS (`srs/`), Phase 0 discovery reports (`discovery/`), and Phase 1 architecture docs (`architecture/`).

## Getting Started

You need Node.js 22 and a PostgreSQL server that already holds the `wedding_platform` database.

1. Install everything. This also builds `shared/` and generates the Prisma client:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your `wedding_platform` connection string.

3. Start the apps (each in its own terminal):

   ```bash
   npm run dev:backend    # API on http://localhost:3000 - check /health
   npm run dev:frontend   # web app on http://localhost:5173
   ```

If you install with `--ignore-scripts`, run `npm run build:shared` and `npm run prisma:generate` once afterwards.

### Commands

| Command                 | What it does                                                                |
| ----------------------- | --------------------------------------------------------------------------- |
| `npm run dev:backend`   | Runs the NestJS API and restarts it when backend code changes.              |
| `npm run dev:frontend`  | Runs the web app with hot reload.                                           |
| `npm run dev:mobile`    | Runs the Expo app.                                                          |
| `npm run dev:shared`    | Rebuilds `shared/` on change. Run it while the dev servers are open.        |
| `npm run build`         | Builds `shared/`, then the backend, then the web app.                       |
| `npm test`              | Builds `shared/`, then runs the backend (Jest) and web (Vitest) suites.     |
| `npm run mobile:bundle` | Bundles the mobile app with Metro, proving it resolves inside the monorepo. |
| `npm run typecheck`     | Builds `shared/`, then type-checks all four workspaces.                     |
| `npm run lint`          | Lints the whole repository with ESLint.                                     |
| `npm run lint:fix`      | Lints and repairs what can be repaired automatically.                       |
| `npm run format`        | Formats the whole repository with Prettier.                                 |
| `npm run format:check`  | Fails if any file is not formatted. Used by CI.                             |

## Conventions

**Backend modules.** Each domain lives in `backend/src/modules/<name>/` with
`<name>.module.ts`, `<name>.controller.ts` and `<name>.service.ts`. Controllers stay thin: they
validate input and delegate to the service, and only services talk to the database through
`PrismaService`. Code shared across modules goes in `backend/src/common/`, and adapters for outside
providers go in `backend/src/integrations/`.

**Configuration.** Environment variables are validated once, in `backend/src/config/env.config.ts`.
Inject `ConfigService<AppEnv, true>` and read values with `config.get('NAME')`. Do not read
`process.env` elsewhere.

**Validation.** Request bodies are validated with Zod schemas from `shared/src/validation/`, so the
web form and the API enforce the same rules.

**Uploaded photos.** A photo the couple adds is checked by what the file contains, saved on the
server's disk under a name the server generates, and recorded in the existing `design_assets`
table. The API then serves it from `/media/…`. The folder is named by `UPLOAD_DIR`
(`backend/uploads/` by default) and is never committed. Only
`backend/src/modules/media/photo-storage.service.ts` knows where the bytes go, so moving photos
to cloud storage before launch is a change in one place. Photos are stored as uploaded: they are
not resized, and the location and camera details inside the file stay in it.

**Web app.** A page belongs to one of the four surfaces in `frontend/src/surfaces/`. Code used by
more than one surface goes in `frontend/src/components/` or `frontend/src/lib/`. User-facing strings
live in `frontend/src/i18n/` in both `en` and `am`.

**Tests.** Backend specs live in `backend/test/` (`unit/`, `integration/`, `security/`) and mirror
the `src/` layout. Web specs sit next to the file they test, named `*.test.tsx`.

**One React version.** Expo SDK 52 pins React 18.3.1, so the web app uses the same version. Do not
change React in one workspace alone: move both together when Expo is upgraded to a React 19 SDK.

## Workflow

Follow the **WEDORA Step-by-Step AI Development Prompt Playbook**:

1. Place the approved WEDORA SRS in `docs/srs/`.
2. Copy `.env.example` to `.env` with your local `wedding_platform` PostgreSQL connection string.
3. Run **Phase 0 (Read-Only Discovery)** to inspect `wedding_platform` and populate `docs/discovery/`.
4. Proceed one phase at a time with approval checkpoints and commits after each phase.
