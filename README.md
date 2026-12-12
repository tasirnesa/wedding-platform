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
- `shared/` — Shared types, enums, validation schemas, and constants across backend, frontend, and mobile.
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

| Command                | What it does                                                    |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev:backend`  | Runs the NestJS API and restarts it when backend code changes.  |
| `npm run dev:frontend` | Runs the web app with hot reload.                               |
| `npm run dev:mobile`   | Runs the Expo app.                                              |
| `npm run dev:shared`   | Rebuilds `shared/` on change. Run it when you edit shared code. |
| `npm run build`        | Builds `shared/`, then the backend, then the web app.           |
| `npm run typecheck`    | Type-checks all four workspaces.                                |
| `npm run lint`         | Lints the whole repository with ESLint.                         |
| `npm run format`       | Formats the whole repository with Prettier.                     |
| `npm run format:check` | Fails if any file is not formatted. Used by CI.                 |

## Workflow

Follow the **WEDORA Step-by-Step AI Development Prompt Playbook**:

1. Place the approved WEDORA SRS in `docs/srs/`.
2. Copy `.env.example` to `.env` with your local `wedding_platform` PostgreSQL connection string.
3. Run **Phase 0 (Read-Only Discovery)** to inspect `wedding_platform` and populate `docs/discovery/`.
4. Proceed one phase at a time with approval checkpoints and commits after each phase.
