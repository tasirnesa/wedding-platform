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

## Workflow

Follow the **WEDORA Step-by-Step AI Development Prompt Playbook**:

1. Place the approved WEDORA SRS in `docs/srs/`.
2. Copy `.env.example` to `.env` with your local `wedding_platform` PostgreSQL connection string.
3. Run **Phase 0 (Read-Only Discovery)** to inspect `wedding_platform` and populate `docs/discovery/`.
4. Proceed one phase at a time with approval checkpoints and commits after each phase.
