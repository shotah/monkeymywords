# MonkeyMyWords — repo map for agents

Start here to avoid wandering the tree. This is the MonkeyMyWords repo.

## Directory tree (important paths only)

```text
.
├── AGENTS.md                 Agent guide (points here first)
├── README.md                 Human setup and deploy
├── SECURITY.md               Vulnerability reporting
├── docs/
│   ├── design.md             Product / roles / UX scope
│   ├── architecture.md       Stack, D1, R2 avatars, auth, deploy
│   ├── progress-tracking.md  Learner progress design rules (shipped)
│   └── repo-map.md           This file
├── app/
│   ├── layout.tsx            Root layout, providers, must-change client lock
│   ├── page.tsx              Public home
│   ├── login/page.tsx
│   ├── admin/page.tsx
│   ├── teacher/page.tsx
│   ├── student/page.tsx
│   ├── apps/page.tsx         Practice apps hub
│   ├── apps/flash-cards/page.tsx
│   ├── apps/word-match/page.tsx
│   ├── progress/page.tsx     Own progress
│   ├── progress/[userId]/page.tsx
│   ├── teacher/progress/page.tsx
│   ├── teacher/groups/[groupId]/progress/page.tsx
│   ├── not-found.tsx         App Router 404 UI
│   ├── error.tsx             App Router error boundary UI
│   ├── globals.css
│   └── api/                  JSON and auth routes (see table below)
├── components/               Client UI (dashboards, shell, forms, games)
├── lib/                      Auth, access, Drizzle db, avatars, i18n, theme, HTTP, vocab, games, progress
│   ├── db.ts                 `getDb()` — Drizzle client over D1
│   └── db/schema.ts          Drizzle table definitions
├── translations/             en/, zh/ section JSON + index.ts
├── migrations/               D1 SQL (ordered)
├── pages/                    Static GitHub Pages showcase (public marketing site)
│   └── screenshots/          UI PNG captures per page × locale (`{id}-zh.png`, `{id}-en.png`; `npm run screenshots`)
├── scripts/                  Local migrate/seed, remote admin seed, screenshots, review diff dump
├── tests/                    Vitest unit tests
├── .github/workflows/        deploy.yml (Cloudflare), pages.yml (GitHub Pages)
├── cloudflare.config.ts      Worker, D1, R2 AVATARS, secrets bindings
├── vite.config.ts            vinext + cloudflare plugins
├── next.config.ts            vinext shim (not Next.js runtime)
├── package.json
├── .ncurc.js                 NCU: latest; never add `next`
├── .oxlintrc.json
├── .oxfmtrc.json
├── .markuplintrc.json
├── lefthook.yml
├── .dev.vars.example
└── auth.cli.ts               Better Auth CLI helper (if used)
```

**Skip:** `node_modules/`, `.cloudflare/` (local D1 state and build output), `.next/`, `tsconfig.tsbuildinfo`.

## If you need X, start at Y

| You need…                                       | Start at                                                                                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product scope and roles                         | `docs/design.md`                                                                                                                                      |
| Learner progress design and review rules        | `docs/progress-tracking.md`                                                                                                                           |
| Progress write/read helpers                     | `lib/progress.ts`, `tests/progress.test.ts`                                                                                                           |
| Request flow, D1, R2, deploy                    | `docs/architecture.md`                                                                                                                                |
| Avatar upload, view policy, R2 storage          | `lib/avatar-policy.ts`, `lib/avatar-storage.ts`, `lib/access.ts` (`assertCanViewAvatar`, `assertCanEditAvatar`), `app/api/avatars/[userId]/route.ts`  |
| Avatar UI (placeholder, upload controls)        | `components/UserAvatar.tsx`, dashboards / `AppShell.tsx`                                                                                              |
| Change who can call an API                      | `lib/access.ts`, then the `app/api/.../route.ts`                                                                                                      |
| API rate limits (per IP / path)                 | `lib/rate-limit.ts`, `migrations/0006_app_rate_limit.sql`                                                                                             |
| Better Auth config                              | `lib/auth.ts`, `lib/permissions.ts`                                                                                                                   |
| Ban / password / last-admin / super-admin rules | `lib/auth-policy.ts`, `lib/auth-http-guard.ts`, `lib/access.ts`, `tests/access.test.ts`                                                               |
| Page login redirects                            | `lib/page-auth.ts`, `lib/session-server.ts`, `components/MustChangePasswordLock.tsx`                                                                  |
| Dashboard behavior                              | `components/AdminDashboard.tsx`, `TeacherDashboard.tsx`, `StudentDashboard.tsx`                                                                       |
| Practice apps hub / games                       | `app/apps/page.tsx`, `app/apps/flash-cards/page.tsx`, `app/apps/word-match/page.tsx`, `components/FlashCardsGame.tsx`, `components/WordMatchGame.tsx` |
| Starter Animals deck                            | `lib/vocab.ts`                                                                                                                                        |
| Game helpers (direction, shuffle, match round)  | `lib/games.ts`, `tests/games.test.ts`                                                                                                                 |
| Add UI string (zh + en)                         | `translations/en/*.json`, `translations/zh/*.json`, `translations/index.ts`, `lib/i18n.ts`                                                            |
| Theme list or default                           | `lib/themes.ts`, `components/ThemePicker.tsx`                                                                                                         |
| Local first-time setup                          | `.dev.vars.example`, `README.md`, `scripts/seed-local.mts`                                                                                            |
| Review working-tree diffs                       | `scripts/review-diff.mjs`, `.cursor/skills/review-diff/SKILL.md`                                                                                      |
| CI / production seed                            | `.github/workflows/deploy.yml`, `scripts/seed-admin-remote.mts`                                                                                       |
| Public marketing site (GitHub Pages)            | `pages/`, `.github/workflows/pages.yml`                                                                                                               |
| Screenshots for README / Pages gallery          | `scripts/screenshots.mts`, `scripts/lib/screenshot-catalog.ts`, `pages/screenshots/`                                                                  |
| D1 tables                                       | `migrations/*.sql`                                                                                                                                    |
| D1 queries (app / lib)                          | `lib/db.ts` (`getDb()`), `lib/db/schema.ts`                                                                                                           |

## Pages

| Path                                 | File                                             | Gate                                                    |
| ------------------------------------ | ------------------------------------------------ | ------------------------------------------------------- |
| `/`                                  | `app/page.tsx`                                   | Public; redirects signed-in users to role dashboard     |
| `/login`                             | `app/login/page.tsx`                             | Public                                                  |
| `/account/change-password`           | `app/account/change-password/page.tsx`           | Signed in when `user_must_change_password` applies      |
| `/admin`                             | `app/admin/page.tsx`                             | `requirePageRole("admin")`                              |
| `/teacher`                           | `app/teacher/page.tsx`                           | `requirePageRole("teacher")`                            |
| `/student`                           | `app/student/page.tsx`                           | `requirePageRole("student")`                            |
| `/apps`                              | `app/apps/page.tsx`                              | `requirePageSession()` (any signed-in role)             |
| `/apps/flash-cards`                  | `app/apps/flash-cards/page.tsx`                  | `requirePageSession()`                                  |
| `/apps/word-match`                   | `app/apps/word-match/page.tsx`                   | `requirePageSession()`                                  |
| `/progress`                          | `app/progress/page.tsx`                          | `requirePageSession()`                                  |
| `/progress/[userId]`                 | `app/progress/[userId]/page.tsx`                 | `requirePageSession()`; self redirects to `/progress`   |
| `/teacher/progress`                  | `app/teacher/progress/page.tsx`                  | `requirePageRole("teacher")`                            |
| `/teacher/groups/[groupId]/progress` | `app/teacher/groups/[groupId]/progress/page.tsx` | `requirePageRole("teacher")` plus group ownership       |
| (404)                                | `app/not-found.tsx`                              | Public; `redirectIfMustChangePassword` when signed in   |
| (error)                              | `app/error.tsx`                                  | App Router error boundary (client); layout lock applies |

Shared chrome: `components/AppShell.tsx` (nav, theme, language, view-only header avatar, sign out). Signed-in users see **Apps** and **Progress** links. While `mustChangePassword` is set, logo and Home point at `/account/change-password`; dashboard, Apps, and Progress links stay hidden. Root layout mounts `MustChangePasswordLock` so client navigation off that path is sent back. Avatars: `components/UserAvatar.tsx` (initials when `user.image` is missing); admins upload on user rows and group members; teachers on profile and student rows; students view-only on profile. Practice UI: `components/DashboardAppsCard.tsx`, `FlashCardsGame.tsx`, `WordMatchGame.tsx`, `PracticeDirectionToggle.tsx`. Progress UI: `components/ProgressSummary.tsx`, `components/TeacherProgress.tsx`.

## API routes

| Method / path                                                 | File                                                                 | Roles                                                                                                       |
| ------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                                             | `app/api/health/route.ts`                                            | Public; Drizzle read on `super_admin` → `200` `{ ok, service, db: true }` or `503` `{ ok: false, service }` |
| `GET/POST /api/auth/*`                                        | `app/api/auth/[...all]/route.ts`                                     | Auth handler                                                                                                |
| `GET /api/account/me`                                         | `app/api/account/me/route.ts`                                        | Signed in (exempt from must-change gate)                                                                    |
| `GET/PUT/DELETE /api/avatars/:userId`                         | `app/api/avatars/[userId]/route.ts`                                  | Signed in; GET `assertCanViewAvatar`; PUT/DELETE `assertCanEditAvatar` (students 403 on edit)               |
| `POST /api/account/change-password`                           | `app/api/account/change-password/route.ts`                           | Signed in (exempt from must-change gate)                                                                    |
| `GET/POST /api/admin/users`                                   | `app/api/admin/users/route.ts`                                       | Admin                                                                                                       |
| `DELETE /api/admin/users/:userId`                             | `app/api/admin/users/[userId]/route.ts`                              | Admin; not self, super admin, or last unbanned admin                                                        |
| `POST/DELETE /api/admin/users/:userId/ban`                    | `app/api/admin/users/[userId]/ban/route.ts`                          | Admin                                                                                                       |
| `GET/POST /api/admin/groups`                                  | `app/api/admin/groups/route.ts`                                      | Admin                                                                                                       |
| `DELETE /api/admin/groups/:groupId`                           | `app/api/admin/groups/[groupId]/route.ts`                            | Admin                                                                                                       |
| `POST /api/admin/groups/:groupId/keywords`                    | `app/api/admin/groups/[groupId]/keywords/route.ts`                   | Admin                                                                                                       |
| `POST /api/admin/groups/:groupId/teacher`                     | `app/api/admin/groups/[groupId]/teacher/route.ts`                    | Admin                                                                                                       |
| `GET/POST /api/admin/categories`                              | `app/api/admin/categories/route.ts`                                  | Admin                                                                                                       |
| `DELETE /api/admin/categories/:categoryId`                    | `app/api/admin/categories/[categoryId]/route.ts`                     | Admin                                                                                                       |
| `POST /api/admin/groups/:groupId/students`                    | `app/api/admin/groups/[groupId]/students/route.ts`                   | Admin; add any existing user as a learner (`requireExistingUserId`)                                         |
| `DELETE /api/admin/groups/:groupId/students/:studentUserId`   | `app/api/admin/groups/[groupId]/students/[studentUserId]/route.ts`   | Admin; removes `group_students` row only (`requireExistingUserId`)                                          |
| `GET /api/teacher/groups`                                     | `app/api/teacher/groups/route.ts`                                    | Teacher                                                                                                     |
| `POST /api/teacher/groups/:groupId/students`                  | `app/api/teacher/groups/[groupId]/students/route.ts`                 | Teacher (owns group)                                                                                        |
| `DELETE /api/teacher/groups/:groupId/students/:studentUserId` | `app/api/teacher/groups/[groupId]/students/[studentUserId]/route.ts` | Teacher (owns group); membership only                                                                       |
| `GET /api/teacher/categories`                                 | `app/api/teacher/categories/route.ts`                                | Teacher                                                                                                     |
| `POST /api/teacher/students/:studentUserId/categories`        | `app/api/teacher/students/[studentUserId]/categories/route.ts`       | Teacher                                                                                                     |
| `GET /api/teacher/progress`                                   | `app/api/teacher/progress/route.ts`                                  | Teacher; rollup of owned groups                                                                             |
| `GET /api/teacher/groups/:groupId/progress`                   | `app/api/teacher/groups/[groupId]/progress/route.ts`                 | Teacher + `requireTeacherGroup`                                                                             |
| `POST /api/progress/attempts`                                 | `app/api/progress/attempts/route.ts`                                 | Signed in; saves for `session.id` (`saveCompletedAttempt`)                                                  |
| `GET /api/progress/me`                                        | `app/api/progress/me/route.ts`                                       | Signed in; own summary                                                                                      |
| `GET /api/progress/users/:userId`                             | `app/api/progress/users/[userId]/route.ts`                           | Signed in + `assertCanViewProgress`                                                                         |
| `GET /api/student/me`                                         | `app/api/student/me/route.ts`                                        | Student                                                                                                     |
| `POST /api/locale`                                            | `app/api/locale/route.ts`                                            | Public                                                                                                      |
| `POST /api/theme`                                             | `app/api/theme/route.ts`                                             | Public                                                                                                      |

## `lib/` helpers

| File                                       | Role                                                                                       |
| ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `db.ts`, `db/schema.ts`                    | Drizzle client (`getDb()` over D1) and app table definitions                               |
| `access.ts`                                | Session user, roles, group checks, progress view, avatar view/edit, `jsonError`, id helper |
| `progress.ts`                              | Validate/save a completed round, load summaries, teacher rollup and group dive-in          |
| `avatar-policy.ts`                         | Avatar keys, image path, magic-byte validation, multipart read, 1 MiB cap                  |
| `avatar-storage.ts`                        | R2 get/put/delete (`env.AVATARS`), sync `user.image`                                       |
| `auth-policy.ts`                           | Password min length, `generatePassword`, ban helpers, last-admin assertion                 |
| `must-change-password-policy.ts`           | Must-change gate message, API exempt paths                                                 |
| `must-change-password.ts`                  | D1 `user_must_change_password` read/write                                                  |
| `create-app-user.ts`                       | `createAppUserWithGeneratedPassword` for admin/teacher routes                              |
| `auth.ts`                                  | Better Auth server instance                                                                |
| `auth-client.ts`                           | Browser auth client                                                                        |
| `permissions.ts`                           | Better Auth access-control role definitions                                                |
| `roles.ts`                                 | `AppRole`, `primaryRole`, `normalizeKeyword`                                               |
| `http.ts`, `http-error.ts`                 | JSON response helpers                                                                      |
| `rate-limit-policy.ts`                     | Pure window/limit decisions (unit tested)                                                  |
| `rate-limit.ts`                            | D1-backed limits for `/api/*` (`withApiRateLimit`, `enforceApiRateLimit`)                  |
| `fetch-json.ts`                            | Client fetch wrapper for dashboards                                                        |
| `page-auth.ts`                             | RSC redirects for pages, including `redirectIfMustChangePassword`                          |
| `session-server.ts`                        | RSC session                                                                                |
| `paths.ts`                                 | Role → dashboard path                                                                      |
| `locale.ts`, `locale-server.ts`, `i18n.ts` | Locale cookie and translations                                                             |
| `theme.ts`, `themes.ts`, `theme-server.ts` | Theme ids and document styling                                                             |
| `vocab.ts`                                 | Hardcoded starter Animals deck (10 words)                                                  |
| `games.ts`                                 | Practice direction, shuffle, prompt/answer, match rounds                                   |

## Scripts

| Script                 | File                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `db:migrate:local`     | `scripts/db-migrate-local.mjs`                                                           |
| `db:seed:local`        | `scripts/seed-local.mts`                                                                 |
| `db:seed:admin:remote` | `scripts/seed-admin-remote.mts`                                                          |
| Local D1 id bootstrap  | `scripts/ensure-local-d1-id.mjs`, `scripts/resolve-local-d1-id.mjs`                      |
| Shared seed helpers    | `scripts/lib/seed-auth.ts`, `seed-config.ts`, `remote-d1.ts` (Drizzle local / remote D1) |
| Review dump            | `scripts/review-diff.mjs`                                                                |
| `screenshots`          | `scripts/screenshots.mts` (Playwright; writes `pages/screenshots/` from catalog)         |

## Config and tooling

| File                   | Purpose                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `package.json`         | Scripts: dev, build, check, review:diff, lint, a11y, lint:fix, fmt, fmt:fix, ncu, typecheck, test, deploy |
| `.ncurc.js`            | `npm-check-updates` config; rejects `next` and the TypeScript 6/7 side-by-side aliases                    |
| `cloudflare.config.ts` | Worker name, custom domain `monkeymywords.bldhosting.com`, D1 + R2 `AVATARS` bindings, secrets            |
| `vite.config.ts`       | vinext + Cloudflare Vite plugin                                                                           |
| `tsconfig.json`        | Path alias `@/*`                                                                                          |
| `.oxlintrc.json`       | Oxlint: type-aware TS, React, jsx-a11y, import; warnings fail                                             |
| `.oxfmtrc.json`        | Oxfmt                                                                                                     |
| `.markuplintrc.json`   | Markuplint: React/HTML accessibility and markup rules; warnings fail                                      |
| `lefthook.yml`         | Git pre-commit: Oxfmt, Oxlint, and Markuplint on staged files                                             |
| `vitest.config.ts`     | Unit tests                                                                                                |
| `.dev.vars.example`    | Local secret template                                                                                     |

## Tests

| File                                       | Covers                                                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `tests/access.test.ts`                     | Keywords, roles, password length, ban, last-admin, super-admin HTTP guard parsing             |
| `tests/avatar-policy.test.ts`              | Avatar object keys, image paths, byte validation                                              |
| `tests/theme.test.ts`                      | Theme parsing / document style                                                                |
| `tests/seed-config.test.ts`                | `.dev.vars` parsing for seed                                                                  |
| `tests/i18n.test.ts`                       | Translation section parity (en/zh keys) and dotted keys                                       |
| `tests/api-route-auth-contract.test.ts`    | Every `app/api/**/route.ts` uses expected auth helpers (avatars, progress, admin learner add) |
| `tests/lib-access-source-contract.test.ts` | `lib/access.ts` session, role, ban, must-change contracts                                     |
| `tests/page-auth-source-contract.test.ts`  | Page gates, 404 must-change redirect, layout lock, AppShell home href                         |
| `tests/db-query-source-contract.test.ts`   | App/lib/seed sources avoid raw D1 `.prepare(` (allowlisted remote transport only)             |
| `tests/games.test.ts`                      | Starter deck, direction, shuffle, match rounds                                                |
| `tests/progress.test.ts`                   | Attempt validation, pass rules, summary math                                                  |
| `tests/rate-limit.test.ts`                 | Windowed API rate-limit decision logic                                                        |
| `tests/screenshot-catalog.test.ts`         | Screenshot catalog ids, themes, output paths under `pages/screenshots/`                       |

## Translations

| Path                     | Locale                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `translations/zh/*.json` | Chinese (default), one file per section (`common`, `account`, `home`, `login`, `admin`, `teacher`, `student`, `apps`, `progress`) |
| `translations/en/*.json` | English, same section files                                                                                                       |
| `translations/index.ts`  | Assembles `en` and `zh` catalogs for `lib/i18n.ts`                                                                                |

Add keys to the matching section file in **both** locales for every user-visible string.

## Commands

Run from the repo root:

```bash
npm run dev          # migrate + seed local D1, vite dev
npm run build
npm run lint
npm run lint:fix
npm run a11y
npm run fmt
npm run fmt:fix
npm run fmt:check
npm run ncu
npm run ncu:update
npm run typecheck
npm test
npm run check        # lint + a11y + fmt:check + typecheck + test
npm run review:diff  # staged, unstaged, and untracked diffs for review
npm run deploy       # vinext-cloudflare deploy
npm run db:migrate:local
npm run db:seed:local
npm run db:seed:admin:remote   # production admin only (needs Cloudflare env)
npm run secret                 # print a new BETTER_AUTH_SECRET
npm run screenshots            # Playwright UI captures into pages/screenshots/
```

## Do not touch / generated

| Path                         | Why                                 |
| ---------------------------- | ----------------------------------- |
| `.dev.vars`                  | Secrets; never commit               |
| `.cloudflare/d1-database-id` | Local UUID; gitignored              |
| `.cloudflare/state/**`       | Local D1 SQLite and Miniflare state |
| `.cloudflare/output/**`      | `cf build` artifacts                |
| `node_modules/`              | Dependencies                        |
| `.next/`                     | vinext build types/cache            |

Do not install the `next` npm package. Stay on vinext + Vite + Workers + D1 + R2 (avatars).
