# Plan: restructure, format, and build the first ceremony invitation

## Context

The structure review found the folder layout sound but the wiring broken: the frontend cannot build or run (`shared` is CommonJS-only), a fresh clone fails until `shared` is built, lint, tests and CI are missing or inactive, naming is inconsistent, and the mobile workspace is on the wrong React version. You asked to restructure and format the project and to start the ceremony invitation in a simple way.

Your decisions:
- Invitation: a create form plus a public page.
- Database: inspect first, and ask before creating anything.
- Extras: backend tests, web tests, CI, and the mobile fix, all included.
- Git: **commit locally, do not push.**

**Correction to my review:** a hand-written `metro.config.js` is not needed. Expo's installed config already handles monorepos in SDK 52. Only the React version is wrong: Expo 52 pins React `18.3.1`, while `mobile` resolves `19.3.1`.

## Ground rules

- Work on a new branch `chore/restructure-invitation` off `main`, with a commit after each step. Nothing is pushed.
- Your database gets a read-only inspection first. I never run `migrate reset` or `db push`, as `schema.prisma` requires, and I apply no SQL to `wedding_platform` without showing it to you and asking.
- Formatting lands as its own first commit, so later diffs stay reviewable.

## Part A: restructure (commits 1 to 9)

1. **Format.** Add Prettier at the root (`.prettierrc` matching your existing style: single quotes, trailing commas, width 100), plus `format` and `format:check` scripts, and format every file.

2. **`shared` package** (fixes the frontend build).
   - One layout: move `constants/` and `types/` under `shared/src/`, with `src/index.ts` as the barrel.
   - Build twice with `tsc`, no new tool: CommonJS to `dist/cjs`, ESM to `dist/esm`.
   - `package.json` gets an `exports` map (`types`, `import`, `require`) and keeps `main`/`types` for Nest.
   - Add a small Node build script so `dev:shared` can watch both builds.
   - Add `zod` for shared validation schemas, which is what the empty `validation/` folder was for.

3. **Fresh-clone flow.** A root `postinstall` builds `shared` and runs `prisma generate`, so `npm install` is the only setup step. The README gets a "Getting started" section and a commands table.

4. **Lint.** ESLint 9 flat config at the root (`eslint.config.mjs`) with typescript-eslint, react-hooks, react-refresh (web only) and `eslint-config-prettier`. The root `lint` script then really lints.

5. **Naming and hygiene.**
   - `frontend/tests` and `mobile/tests` are renamed to `test`, matching the backend.
   - `mobile/src/services` is renamed to `mobile/src/lib`, matching the frontend.
   - The 9 redundant `.gitkeep` files are removed.
   - `.gitignore` is cleaned: `.pnp*` and `.next/` go, and `*.sql` is replaced with dump patterns so Prisma migrations are tracked.
   - Add `.gitattributes` (LF), `.editorconfig`, `.nvmrc` (22) and an `engines` field.

6. **Backend config, one way.** `backend/src/config/env.config.ts` becomes a zod-validated config registered through the existing `ConfigModule`. `main.ts` and `app.controller.ts` read it via `ConfigService` instead of `process.env`. This sets the pattern the 19 empty modules will follow.

7. **Tests.**
   - Backend: `jest.config.js` with ts-jest and supertest, specs in `test/unit` and `test/integration`.
   - Frontend: Vitest, Testing Library and jsdom, with specs co-located as `*.test.tsx`.
   - Root `npm test` runs both.

8. **CI.** `.github/workflows/ci.yml` runs on Node 22: `npm ci`, typecheck, lint, format check, test, build and a mobile bundle. This can only be proven once you push.

9. **Mobile.** In `mobile/package.json`, `react` becomes `18.3.1` and `@types/react` moves to 18. I verify it by bundling with `expo export`, since I have no device. No Metro config unless the bundle proves it necessary.

## Part B: ceremony invitation (commits 10 and 11)

**10. Inspect the database (read-only)** with `prisma db pull`, then follow this rule:

- Existing tables fit the feature: map onto them and change nothing.
- Database is empty: add one table (below) as a reviewed migration file.
- Existing tables do not fit: stop and show you options.

**Checkpoint:** before anything touches `wedding_platform`, I show you the exact SQL and wait for your OK. Until then everything is proven on a temporary database.

**Data model, if new:** one table `invitations` with:
- `id` and `slug` (a short random public link)
- groom and bride names
- `ceremony_date`, `ceremony_time`, `time_zone` (default from `PLATFORM_DEFAULTS.TIMEZONE`)
- `venue_name`, plus optional `venue_address`, `city` and `message`
- `locale` (`en` or `am`) and timestamps

**Shared contract:** `shared/src/validation/invitation.ts` holds one Zod schema used by both the form and the API. Its types are exported next to `HealthStatusResponse`.

**Backend, in the existing placeholder `backend/src/modules/invitations/`:** module, controller, and a service that injects `PrismaService`. A small `ZodValidationPipe` goes in `src/common/pipes/`.
- `POST /api/invitations`: validates the body, generates the slug, returns 201.
- `GET /api/invitations`: lists invitations.
- `GET /api/invitations/:slug`: public details, or 404.
- `main.ts` sets the global prefix `api` and leaves `/health` where it is.
- Tests: service unit tests with a mocked Prisma client and slug-collision retry; API tests for 201, 400 and 404.

**Frontend** (React Router, plain CSS, no UI framework):
- `/`: `surfaces/public-site/HomePage` shows the brand and a "Create your invitation" button.
- `/create`: `surfaces/customer-dashboard/CreateInvitationPage` validates with the shared schema, then shows the live link with a copy button and a list of invitations made so far.
- `/i/:slug`: `surfaces/invitation-renderer/InvitationPage` shows names, date, time, venue and message, with loading and not-found states.
- `lib/api/` gets a typed client. A Vite proxy forwards `/api` to `localhost:3000`, so no CORS is needed in development.
- The existing locale toggle moves into a `useLocale` hook and a `LocaleToggle` component. New strings are added in `en` and `am`. I draft the Amharic, so please review it.
- Tests: form validation and submit, and the invitation page states.

**Deliberately simple, to flag for later:**
- There is no login, so anyone with the URL can create an invitation.
- Ceremony details live on the invitation row rather than in separate `weddings` and `events` tables.

## Verification

- `npm run typecheck`, `lint`, `format:check`, `test` and `build` all pass, and the mobile bundle succeeds.
- Fresh-clone simulation: remove `shared/dist`, reinstall, and everything still works.
- The frontend dev server serves `shared` as ESM and the app renders.
- Full feature run against a **temporary** PostgreSQL cluster, not your database: apply the SQL there, create an invitation through the UI, open the public link, and confirm the 400 and 404 paths. The cluster is deleted afterwards.
- Startup failure messages (wrong password, missing `.env`) stay clean.

## Not in this round

Login, RSVP, templates and designs, guest list, PDF cards, deployment, an Expo SDK upgrade, and pushing to GitHub.

## After approval I will need to

- install npm dependencies
- run build, typecheck, lint, format and tests
- create a branch and make local commits (no push)
- start and stop local dev servers for verification
- run and delete a temporary PostgreSQL cluster for testing
- run read-only Prisma inspection of your database

Applying SQL to `wedding_platform` is **not** pre-authorized; I stop and ask first.