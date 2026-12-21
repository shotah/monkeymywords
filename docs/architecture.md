# MonkeyMyWords — architecture

MonkeyMyWords is a **vinext** application: Next.js-style `app/` routes and React Server Components on **Vite**, running on a **Cloudflare Worker** with **D1** for SQLite-backed storage and **R2** for private profile avatars. It is **not** a Next.js app—the `next` package is not installed.

## Runtime stack

| Layer        | Technology                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| Dev / build  | Vite 8, `vinext()` + `@cloudflare/vite-plugin` (`vite.config.ts`)                                      |
| Worker entry | `vinext/server/fetch-handler` (`cloudflare.config.ts`)                                                 |
| Deploy CLI   | `cf` (`npx cf build`, `npx cf deploy --prebuilt`) and `npm run deploy` (`vinext-cloudflare deploy`)    |
| Database     | Cloudflare D1 binding `DB`, logical name `monkeymywords-db`; app queries via Drizzle ORM (`lib/db.ts`) |
| Object store | Cloudflare R2 bucket `monkeymywords-avatars`, binding `AVATARS` (`cloudflare.config.ts`)               |
| Auth         | Better Auth + admin plugin roles (`lib/auth.ts`, `lib/permissions.ts`)                                 |
| Bindings     | `import { env } from "cloudflare:workers"` in app code                                                 |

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

| Table                | Purpose                                                  |
| -------------------- | -------------------------------------------------------- |
| `groups`             | Named learner groups                                     |
| `group_keywords`     | Tags per group (composite PK `group_id`, `keyword`)      |
| `group_teachers`     | Teacher assignment per group                             |
| `group_students`     | Learner membership (any existing user; historical names) |
| `categories`         | Global category names                                    |
| `student_categories` | Student ↔ category with `assigned_by_user_id`            |

### `0003_rate_limit.sql` — Better Auth rate limit storage

| Table       | Purpose                                            |
| ----------- | -------------------------------------------------- |
| `rateLimit` | Keys, counts, `lastRequest` for auth rate limiting |

### `0004_super_admin.sql` — site super admin

| Table         | Purpose                                                                                |
| ------------- | -------------------------------------------------------------------------------------- |
| `super_admin` | Single row (`id` always `1`); `user_id` of the seeded super admin (`SEED_ADMIN_EMAIL`) |

### `0005_must_change_password.sql` — forced password change

| Table                       | Purpose                                                             |
| --------------------------- | ------------------------------------------------------------------- |
| `user_must_change_password` | Users who must change a server-generated password before using APIs |

### `0006_app_rate_limit.sql` — App API rate limit storage

| Table            | Purpose                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `app_rate_limit` | Keys, counts, `window_start` (epoch seconds) for `/api/*` handlers (`lib/rate-limit.ts`) |

### `0007_progress.sql` — learner practice attempts

| Table                    | Purpose                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| `practice_attempts`      | One completed round per signed-in user: game, lesson, direction, score, pass, start/finish times |
| `practice_attempt_words` | Per-word `correct` for that attempt; PK (`attempt_id`, `word_id`)                                |

Indexes: `practice_attempts(user_id, finished_at)`, `practice_attempts(user_id, lesson_id, game_id, direction)`, `practice_attempt_words(word_id)`. Deleting a user cascades to that user’s attempts and word rows. `group_students` still stores membership; any existing user may be a learner.

### Drizzle query layer

App API routes and `lib/*` helpers read and write D1 through **Drizzle ORM** (`drizzle-orm`) via `getDb()` in `lib/db.ts` and table definitions in `lib/db/schema.ts`, not raw `env.DB.prepare(...)`. Schema changes stay **hand-written SQL** in `migrations/`, applied with `cf d1 migrations apply` (no drizzle-kit). **Better Auth** still passes the raw D1 binding as `database: env.DB` in `lib/auth.ts`. Local seed uses `drizzle-orm/better-sqlite3` against the migrated SQLite file; remote admin seed uses `drizzle-orm/d1` with `scripts/lib/remote-d1.ts` as HTTP transport to production D1. `scripts/db-migrate-local.mjs` still probes internal `d1_migrations` with `.prepare(` when deciding migration state.

## Request path

```text
Browser
  → Cloudflare Worker (vinext fetch handler)
  → vinext App Router (app/**)
       ├─ RSC pages: lib/page-auth.ts, lib/session-server.ts, lib/locale-server.ts
       └─ API routes: app/api/**/route.ts
            → lib/access.ts (session, role, group checks; avatar view/edit)
            → getDb() / Drizzle (D1), env.AVATARS (R2), and/or auth.api.* (Better Auth; raw env.DB)
  → Response (JSON, image bytes, or HTML)
```

### API authorization pattern

1. `requireSessionUser(request)` — session via `auth.api.getSession`; rejects banned users (`isUserBanned`).
2. `requireRole(user, ...roles)` — `admin` / `teacher` / `student`.
3. Domain helpers — e.g. `requireTeacherGroup`, `studentInTeacherGroup`, `learnerInTeacherGroup`, `assertCanViewProgress`, `requireExistingUserId`, `assertCanRemoveUnbannedAdmin`, `assertCanViewAvatar`, `assertCanEditAvatar`.
4. Errors → `jsonError` (`HttpError` or Better Auth `APIError`).

Pages use `getServerSession()` for RSC gating (`lib/page-auth.ts` redirects). Signed-in users with `mustChangePassword` are sent to `/account/change-password` by those page gates, by `redirectIfMustChangePassword` on `app/not-found.tsx`, and by `MustChangePasswordLock` in the root layout (client `router.replace` if the path is not the change-password page). Unauthenticated 404 stays public. JSON APIs must use `lib/access.ts` helpers for consistent ban and role checks.

### Profile avatars (R2)

- **Storage:** Private R2 bucket `monkeymywords-avatars`, Worker binding `AVATARS`. Object key `avatars/${userId}`. Bytes are never served from a public bucket URL—the Worker streams them after auth on `GET /api/avatars/:userId`.
- **Metadata:** Better Auth `user.image` stores the relative URL `/api/avatars/${userId}?v=...` (cache-busting query) or `NULL` when no photo. Helpers: `lib/avatar-policy.ts` (format sniff, size limits, keys), `lib/avatar-storage.ts` (R2 get/put/delete, D1 image field).
- **Upload:** `PUT /api/avatars/:userId` — multipart field `file`; JPEG, PNG, or WebP validated by magic bytes; max **1 MiB**. **Students** always receive 403 on PUT/DELETE.
- **Delete user:** `DELETE /api/admin/users/:userId` also deletes the R2 object (`deleteAvatarObject`).
- **Local vs production:** `vite dev` / Miniflare provides local R2 for the same binding. Production requires the named bucket to exist before deploy: `cf r2 buckets create --name monkeymywords-avatars`. CI `CLOUDFLARE_API_TOKEN` needs R2 edit permission if deploy binds or provisions the bucket.

### Practice apps

`/apps`, `/apps/flash-cards`, and `/apps/word-match` are signed-in pages (`requirePageSession` in `lib/page-auth.ts`; any role). The games run on the client (`components/FlashCardsGame.tsx`, `components/WordMatchGame.tsx`) against the hardcoded Animals deck in `lib/vocab.ts`. Helpers live in `lib/games.ts`. Vocabulary stays hardcoded. Completed rounds persist in D1 (`practice_attempts`, `practice_attempt_words`).

### Learner progress

Write path: a completed flash-card deck or word-match round posts `POST /api/progress/attempts`. The handler uses `requireSessionUser` and `saveCompletedAttempt` in `lib/progress.ts`. `user_id` always comes from the session. Pass, `correct_count`, and `total_count` are computed on the server. Leaving mid-round writes nothing.

Read path:

| Method / path                               | Who                               | Behavior                                          |
| ------------------------------------------- | --------------------------------- | ------------------------------------------------- |
| `POST /api/progress/attempts`               | Any signed-in role                | Save one completed round for the session user     |
| `GET /api/progress/me`                      | Any signed-in role                | Own summary                                       |
| `GET /api/progress/users/:userId`           | Session + `assertCanViewProgress` | Same summary for that user                        |
| `GET /api/teacher/progress`                 | Teacher                           | Rollup of groups this teacher owns                |
| `GET /api/teacher/groups/:groupId/progress` | Teacher + `requireTeacherGroup`   | Learners in that group and each learner’s summary |
| `POST /api/admin/groups/:groupId/students`  | Admin                             | Add an existing user of any role as a learner     |

Pages: `/progress` and `/progress/[userId]` (`requirePageSession`); `/teacher/progress` and `/teacher/groups/[groupId]/progress` (`requirePageRole("teacher")`, group page also checks ownership). UI: `components/ProgressSummary.tsx`, `components/TeacherProgress.tsx`. Must-change-password users cannot post attempts or open progress pages.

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

| Concern           | Local                                              | Production                               |
| ----------------- | -------------------------------------------------- | ---------------------------------------- |
| Secrets           | `.dev.vars` (from `.dev.vars.example`; gitignored) | Worker secrets + GitHub Actions secrets  |
| `BETTER_AUTH_URL` | e.g. `http://localhost:5173`                       | `https://monkeymywords.bldhosting.com`   |
| D1 database id    | `.cloudflare/d1-database-id` (generated)           | `CLOUDFLARE_D1_DATABASE_ID` secret       |
| D1 data file      | Miniflare under `.cloudflare/state/`               | Hosted D1                                |
| R2 avatars        | Miniflare local R2 (`AVATARS` binding)             | Bucket `monkeymywords-avatars` (private) |

`cloudflare.config.ts` picks D1 id: local file first, else `CLOUDFLARE_D1_DATABASE_ID` env (CI on `main`). The `AVATARS` R2 binding is declared in the same file.

Required seed/auth variables (same names locally and in CI):

- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`

## Seed flows

| Command                        | When                 | What it does                                                                                                                                                                                                                                                                                                                  |
| ------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate:local`     | `predev`             | Applies migrations to local D1 via `cf d1 migrations apply`                                                                                                                                                                                                                                                                   |
| `npm run db:seed:local`        | `predev`             | Creates super admin if missing; always writes `super_admin.user_id`; recovers role/ban/password from `.dev.vars` only when demoted, banned, or no credential account; ensures demo teacher/student, Group A (keywords, teacher, student membership), and Animals category; leaves other local groups/categories/data in place |
| `npm run db:seed:admin:remote` | CI on push to `main` | Same super-admin rules for production; uses D1 HTTP API (`scripts/lib/remote-d1.ts`)                                                                                                                                                                                                                                          |

`npm run dev` runs migrate + seed, then `vite dev`.

## Deploy (GitHub Actions)

### Cloudflare Worker (app)

Workflow: `.github/workflows/deploy.yml`

Concurrency: `cancel-in-progress` is **true** for non-`main` refs (superseded PR runs are cancelled); **false** for `main` so an in-flight production deploy is not cancelled by a newer push.

**Every PR and push to `main`:**

- `npm ci`, `npm audit --omit=dev --audit-level=high`
- `npm run check` (lint, a11y, fmt:check, typecheck, test)
- `npx cf build` (production D1 id on `main` push only)
- `npx cf deploy --prebuilt --dry-run` (no Cloudflare credentials)

**Push to `main` only:**

1. `npx cf d1 migrations apply` (remote id from secrets)
2. `npm run db:seed:admin:remote`
3. `npx cf deploy --prebuilt` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`

Telemetry disabled in CI: `CF_SEND_TELEMETRY=false`.

### GitHub Pages (static showcase)

Workflow: `.github/workflows/pages.yml` (separate from the Cloudflare deploy). Triggers on pull requests, push to `main`, and `workflow_dispatch`. **Pull requests** run a `sanity` job only (verifies `pages/` files are present and self-contained); they do **not** deploy to GitHub Pages. **Push to `main`** uploads only the `pages/` directory (HTML/CSS/JS marketing site). The vinext Worker app is not built or published to Pages. Expected public URL when enabled: `https://shotah.github.io/monkeymywords/`.

**Local git hooks (not CI):** `lefthook.yml` runs Oxfmt, Oxlint, then Markuplint on staged files at pre-commit. `npm install` installs hooks via the `prepare` script.

## Security controls in place

| Control               | Implementation                                                                                                                                                                                                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No public signup      | `emailAndPassword.disableSignUp` in `lib/auth.ts`                                                                                                                                                                                                                                                                                                       |
| Role-based APIs       | `requireRole` + Better Auth admin plugin roles                                                                                                                                                                                                                                                                                                          |
| Teacher scope         | Group ownership checks before mutating students or categories; progress review uses `learnerInTeacherGroup` / `assertCanViewProgress`                                                                                                                                                                                                                   |
| Private progress      | Attempt writes use the session user id; teachers see learners only in groups they own; students read only their own progress                                                                                                                                                                                                                            |
| Password policy       | Min length 8 on change password; server-generated 16-char initial passwords for admin/teacher provisioning; `user_must_change_password` (migration `0005`); page gates, 404 redirect, AppShell home href, and layout client lock keep the user on `/account/change-password` until the flag clears; direct Better Auth HTTP create/set-password blocked |
| Auth rate limiting    | Better Auth DB-backed `rateLimit` table                                                                                                                                                                                                                                                                                                                 |
| App API rate limiting | D1 `app_rate_limit` via `lib/rate-limit.ts` on every `/api/*` route                                                                                                                                                                                                                                                                                     |
| Ban / unban           | App ban route + Better Auth admin HTTP APIs; super-admin and last-admin guards in `lib/access.ts` / `lib/auth-http-guard.ts`                                                                                                                                                                                                                            |
| Banned users on APIs  | `getSessionUser` returns null when `isUserBanned`                                                                                                                                                                                                                                                                                                       |
| Secrets hygiene       | `.dev.vars` gitignored; `SECURITY.md` reporting policy                                                                                                                                                                                                                                                                                                  |
| Dependency audit      | CI `npm audit` high+; Dependabot for npm and Actions                                                                                                                                                                                                                                                                                                    |
| Private avatars       | R2 bucket not public; `GET /api/avatars/:userId` requires session + `assertCanViewAvatar`; object bytes only after authorization                                                                                                                                                                                                                        |
| Student upload ban    | `assertCanEditAvatar` rejects students on PUT/DELETE; teachers limited to self and students in their groups; admins any user                                                                                                                                                                                                                            |

For vulnerability reporting and supported versions, see `SECURITY.md`.
