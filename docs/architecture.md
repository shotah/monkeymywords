# MonkeyMyWords — architecture

MonkeyMyWords is a **vinext** application: Next.js-style `app/` routes and React Server Components on **Vite**, running on a **Cloudflare Worker** with **D1** for SQLite-backed storage. It is **not** a Next.js app—the `next` package is not installed.

## Runtime stack

| Layer        | Technology                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------- |
| Dev / build  | Vite 8, `vinext()` + `@cloudflare/vite-plugin` (`vite.config.ts`)                                   |
| Worker entry | `vinext/server/fetch-handler` (`cloudflare.config.ts`)                                              |
| Deploy CLI   | `cf` (`npx cf build`, `npx cf deploy --prebuilt`) and `npm run deploy` (`vinext-cloudflare deploy`) |
| Database     | Cloudflare D1 binding `DB`, logical name `monkeymywords-db`                                         |
| Auth         | Better Auth + admin plugin roles (`lib/auth.ts`, `lib/permissions.ts`)                              |
| Bindings     | `import { env } from "cloudflare:workers"` in app code                                              |

Worker name: `monkeymywords`. Production hostname: `monkeymywords.bldhosting.com` (`domains` in `cloudflare.config.ts`). Assets are served through the Worker with `runWorkerFirst` for app routes; static `_next` paths are exceptions (`cloudflare.config.ts`).

## D1 schema overview

Migrations run in order under `migrations/`:

### `0001_better_auth.sql` — auth tables

| Table          | Purpose                                                                |
| -------------- | ---------------------------------------------------------------------- |
| `user`         | Accounts; `role`, `banned`, `banReason`, `banExpires` for admin plugin |
| `session`      | Session tokens                                                         |
| `account`      | Credential records (password hash for email provider)                  |
| `verification` | Email verification tokens (unused for signup while signup is disabled) |

### `0002_app_schema.sql` — app tables

| Table                | Purpose                                             |
| -------------------- | --------------------------------------------------- |
| `groups`             | Named learner groups                                |
| `group_keywords`     | Tags per group (composite PK `group_id`, `keyword`) |
| `group_teachers`     | Teacher assignment per group                        |
| `group_students`     | Student membership                                  |
| `categories`         | Global category names                               |
| `student_categories` | Student ↔ category with `assigned_by_user_id`       |

### `0003_rate_limit.sql` — Better Auth rate limit storage

| Table       | Purpose                                            |
| ----------- | -------------------------------------------------- |
| `rateLimit` | Keys, counts, `lastRequest` for auth rate limiting |

### `0006_app_rate_limit.sql` — App API rate limit storage

| Table            | Purpose                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `app_rate_limit` | Keys, counts, `window_start` (epoch seconds) for `/api/*` handlers (`lib/rate-limit.ts`) |

## Request path

```text
Browser
  → Cloudflare Worker (vinext fetch handler)
  → vinext App Router (app/**)
       ├─ RSC pages: lib/page-auth.ts, lib/session-server.ts, lib/locale-server.ts
       └─ API routes: app/api/**/route.ts
            → lib/access.ts (session, role, group checks)
            → env.DB (D1) and/or auth.api.* (Better Auth)
  → Response (JSON or HTML)
```

### API authorization pattern

1. `requireSessionUser(request)` — session via `auth.api.getSession`; rejects banned users (`isUserBanned`).
2. `requireRole(user, ...roles)` — `admin` / `teacher` / `student`.
3. Domain helpers — e.g. `requireTeacherGroup`, `studentInTeacherGroup`, `assertCanRemoveUnbannedAdmin`.
4. Errors → `jsonError` (`HttpError` or Better Auth `APIError`).

Pages use `getServerSession()` for RSC gating (`lib/page-auth.ts` redirects). JSON APIs must use `lib/access.ts` helpers for consistent ban and role checks.

### Practice apps

`/apps`, `/apps/flash-cards`, and `/apps/word-match` are signed-in pages (`requirePageSession` in `lib/page-auth.ts`; any role). The games run on the client (`components/FlashCardsGame.tsx`, `components/WordMatchGame.tsx`) against the hardcoded Animals deck in `lib/vocab.ts`. Helpers live in `lib/games.ts`. There are no new D1 tables for vocabulary or scores.

### Auth, session, cookies

- Routes: `app/api/auth/[...all]/route.ts` runs super-admin and last-admin checks on Better Auth admin HTTP mutations (`/admin/set-role`, `/admin/update-user`, `/admin/ban-user`, `/admin/remove-user`) only after `requireSessionUser` + admin role, then before `auth.handler`. Server-side `auth.api.*` calls from app routes bypass this HTTP layer.
- Email/password enabled; **`disableSignUp: true`** — only `createUser` APIs with proper roles create accounts.
- `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are required Worker secrets.
- IP for rate limiting: `cf-connecting-ip` header (`lib/auth.ts` `advanced.ipAddress`).
- **Auth rate limit** (Better Auth): enabled, `storage: "database"` → `rateLimit` table.
- **App API rate limit**: every `app/api/**/route.ts` handler is wrapped with `withApiRateLimit` (`lib/rate-limit.ts`). Client IP from `cf-connecting-ip`, else `unknown`. Defaults: **60 requests / 60s / IP / path**; **10 / 60s** for `POST /api/auth/sign-in/email`. Over limit: HTTP 429 JSON `{ error: "Too many requests" }` and `Retry-After` when computable. HTML pages are not rate limited.
- Client sign-in: `lib/auth-client.ts` from dashboards and `LoginForm`.

### Locale and theme cookies

| Cookie              | Set by             | Purpose                       |
| ------------------- | ------------------ | ----------------------------- |
| Better Auth session | `/api/auth/*`      | Login state                   |
| `mmw-locale`        | `POST /api/locale` | `zh` or `en`                  |
| `mmw-theme`         | `POST /api/theme`  | Theme id from `lib/themes.ts` |

## Local vs production configuration

| Concern           | Local                                              | Production                              |
| ----------------- | -------------------------------------------------- | --------------------------------------- |
| Secrets           | `.dev.vars` (from `.dev.vars.example`; gitignored) | Worker secrets + GitHub Actions secrets |
| `BETTER_AUTH_URL` | e.g. `http://localhost:5173`                       | `https://monkeymywords.bldhosting.com`  |
| D1 database id    | `.cloudflare/d1-database-id` (generated)           | `CLOUDFLARE_D1_DATABASE_ID` secret      |
| D1 data file      | Miniflare under `.cloudflare/state/`               | Hosted D1                               |

`cloudflare.config.ts` picks D1 id: local file first, else `CLOUDFLARE_D1_DATABASE_ID` env (CI on `main`).

Required seed/auth variables (same names locally and in CI):

- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`

## Seed flows

| Command                        | When                 | What it does                                                                                                                                                                                                              |
| ------------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate:local`     | `predev`             | Applies migrations to local D1 via `cf d1 migrations apply`                                                                                                                                                               |
| `npm run db:seed:local`        | `predev`             | Creates super admin if missing; always writes `super_admin.user_id`; recovers role/ban/password from `.dev.vars` only when demoted, banned, or no credential account; demo teacher/student; resets sample group “Group A” |
| `npm run db:seed:admin:remote` | CI on push to `main` | Same super-admin rules for production; uses D1 HTTP API (`scripts/lib/remote-d1.ts`)                                                                                                                                      |

`npm run dev` runs migrate + seed, then `vite dev`.

## Deploy (GitHub Actions)

### Cloudflare Worker (app)

Workflow: `.github/workflows/deploy.yml`

**Every PR and push to `main`:**

- `npm ci`, `npm audit --omit=dev --audit-level=high`
- `npm run lint` (Oxlint, type-aware, warnings fail), `npm run fmt:check`, `npm run typecheck`, `npm test`
- `npx cf build` (production D1 id on `main` push only)
- `npx cf deploy --prebuilt --dry-run` (no Cloudflare credentials)

**Push to `main` only:**

1. `npx cf d1 migrations apply` (remote id from secrets)
2. `npm run db:seed:admin:remote`
3. `npx cf deploy --prebuilt` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`

Telemetry disabled in CI: `CF_SEND_TELEMETRY=false`.

### GitHub Pages (static showcase)

Workflow: `.github/workflows/pages.yml` (separate from the Cloudflare deploy). Triggers on push to `main` and `workflow_dispatch`; it does not run on pull requests. The job uploads only the `pages/` directory (HTML/CSS/JS marketing site) to GitHub Pages. The vinext Worker app is not built or published to Pages. Expected public URL when enabled: `https://shotah.github.io/monkeymywords/`.

**Local git hooks (not CI):** `lefthook.yml` runs Oxfmt then Oxlint on staged files at pre-commit. `npm install` installs hooks via the `prepare` script.

## Security controls in place

| Control               | Implementation                                                                                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No public signup      | `emailAndPassword.disableSignUp` in `lib/auth.ts`                                                                                                                                                               |
| Role-based APIs       | `requireRole` + Better Auth admin plugin roles                                                                                                                                                                  |
| Teacher scope         | Group ownership checks before mutating students or categories                                                                                                                                                   |
| Password policy       | Min length 8 on change password; server-generated 16-char initial passwords for admin/teacher provisioning; `user_must_change_password` (migration `0005`); direct Better Auth HTTP create/set-password blocked |
| Auth rate limiting    | Better Auth DB-backed `rateLimit` table                                                                                                                                                                         |
| App API rate limiting | D1 `app_rate_limit` via `lib/rate-limit.ts` on every `/api/*` route                                                                                                                                             |
| Ban / unban           | App ban route + Better Auth admin HTTP APIs; super-admin and last-admin guards in `lib/access.ts` / `lib/auth-http-guard.ts`                                                                                    |
| Banned users on APIs  | `getSessionUser` returns null when `isUserBanned`                                                                                                                                                               |
| Secrets hygiene       | `.dev.vars` gitignored; `SECURITY.md` reporting policy                                                                                                                                                          |
| Dependency audit      | CI `npm audit` high+; Dependabot for npm and Actions                                                                                                                                                            |

For vulnerability reporting and supported versions, see `SECURITY.md`.
