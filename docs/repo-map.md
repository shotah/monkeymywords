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
│   ├── architecture.md       Stack, D1, auth, deploy
│   └── repo-map.md           This file
├── app/
│   ├── layout.tsx            Root layout, providers
│   ├── page.tsx              Public home
│   ├── login/page.tsx
│   ├── admin/page.tsx
│   ├── teacher/page.tsx
│   ├── student/page.tsx
│   ├── apps/page.tsx         Practice apps hub
│   ├── apps/flash-cards/page.tsx
│   ├── apps/word-match/page.tsx
│   ├── globals.css
│   └── api/                  JSON and auth routes (see table below)
├── components/               Client UI (dashboards, shell, forms, games)
├── lib/                      Auth, access, i18n, theme, HTTP, vocab, games
├── translations/             en/, zh/ section JSON + index.ts
├── migrations/               D1 SQL (ordered)
├── pages/                    Static GitHub Pages showcase (public marketing site)
├── scripts/                  Local migrate/seed, remote admin seed
├── tests/                    Vitest unit tests
├── .github/workflows/        deploy.yml (Cloudflare), pages.yml (GitHub Pages)
├── cloudflare.config.ts      Worker, D1, secrets bindings
├── vite.config.ts            vinext + cloudflare plugins
├── next.config.ts            vinext shim (not Next.js runtime)
├── package.json
├── .ncurc.js                 NCU: latest; never add `next`
├── .oxlintrc.json
├── .oxfmtrc.json
├── lefthook.yml
├── .dev.vars.example
└── auth.cli.ts               Better Auth CLI helper (if used)
```

**Skip:** `node_modules/`, `.cloudflare/` (local D1 state and build output), `.next/`, `tsconfig.tsbuildinfo`.

## If you need X, start at Y

| You need…                                       | Start at                                                                                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product scope and roles                         | `docs/design.md`                                                                                                                                      |
| Request flow, D1, deploy                        | `docs/architecture.md`                                                                                                                                |
| Change who can call an API                      | `lib/access.ts`, then the `app/api/.../route.ts`                                                                                                      |
| API rate limits (per IP / path)                 | `lib/rate-limit.ts`, `migrations/0006_app_rate_limit.sql`                                                                                             |
| Better Auth config                              | `lib/auth.ts`, `lib/permissions.ts`                                                                                                                   |
| Ban / password / last-admin / super-admin rules | `lib/auth-policy.ts`, `lib/auth-http-guard.ts`, `lib/access.ts`, `tests/access.test.ts`                                                               |
| Page login redirects                            | `lib/page-auth.ts`, `lib/session-server.ts`                                                                                                           |
| Dashboard behavior                              | `components/AdminDashboard.tsx`, `TeacherDashboard.tsx`, `StudentDashboard.tsx`                                                                       |
| Practice apps hub / games                       | `app/apps/page.tsx`, `app/apps/flash-cards/page.tsx`, `app/apps/word-match/page.tsx`, `components/FlashCardsGame.tsx`, `components/WordMatchGame.tsx` |
| Starter Animals deck                            | `lib/vocab.ts`                                                                                                                                        |
| Game helpers (direction, shuffle, match round)  | `lib/games.ts`, `tests/games.test.ts`                                                                                                                 |
| Add UI string (zh + en)                         | `translations/en/*.json`, `translations/zh/*.json`, `translations/index.ts`, `lib/i18n.ts`                                                            |
| Theme list or default                           | `lib/themes.ts`, `components/ThemePicker.tsx`                                                                                                         |
| Local first-time setup                          | `.dev.vars.example`, `README.md`, `scripts/seed-local.mts`                                                                                            |
| CI / production seed                            | `.github/workflows/deploy.yml`, `scripts/seed-admin-remote.mts`                                                                                       |
| Public marketing site (GitHub Pages)            | `pages/`, `.github/workflows/pages.yml`                                                                                                               |
| D1 tables                                       | `migrations/*.sql`                                                                                                                                    |

## Pages

| Path                       | File                                   | Gate                                                |
| -------------------------- | -------------------------------------- | --------------------------------------------------- |
| `/`                        | `app/page.tsx`                         | Public; redirects signed-in users to role dashboard |
| `/login`                   | `app/login/page.tsx`                   | Public                                              |
| `/account/change-password` | `app/account/change-password/page.tsx` | Signed in when `user_must_change_password` applies  |
| `/admin`                   | `app/admin/page.tsx`                   | `requirePageRole("admin")`                          |
| `/teacher`                 | `app/teacher/page.tsx`                 | `requirePageRole("teacher")`                        |
| `/student`                 | `app/student/page.tsx`                 | `requirePageRole("student")`                        |
| `/apps`                    | `app/apps/page.tsx`                    | `requirePageSession()` (any signed-in role)         |
| `/apps/flash-cards`        | `app/apps/flash-cards/page.tsx`        | `requirePageSession()`                              |
| `/apps/word-match`         | `app/apps/word-match/page.tsx`         | `requirePageSession()`                              |

Shared chrome: `components/AppShell.tsx` (nav, theme, language, sign out). Signed-in users see an **Apps** link. Practice UI: `components/DashboardAppsCard.tsx`, `FlashCardsGame.tsx`, `WordMatchGame.tsx`, `PracticeDirectionToggle.tsx`.

## API routes

| Method / path                                          | File                                                           | Roles                                    |
| ------------------------------------------------------ | -------------------------------------------------------------- | ---------------------------------------- |
| `GET /api/health`                                      | `app/api/health/route.ts`                                      | Public                                   |
| `GET/POST /api/auth/*`                                 | `app/api/auth/[...all]/route.ts`                               | Auth handler                             |
| `GET /api/account/me`                                  | `app/api/account/me/route.ts`                                  | Signed in (exempt from must-change gate) |
| `POST /api/account/change-password`                    | `app/api/account/change-password/route.ts`                     | Signed in (exempt from must-change gate) |
| `GET/POST /api/admin/users`                            | `app/api/admin/users/route.ts`                                 | Admin                                    |
| `POST/DELETE /api/admin/users/:userId/ban`             | `app/api/admin/users/[userId]/ban/route.ts`                    | Admin                                    |
| `GET/POST /api/admin/groups`                           | `app/api/admin/groups/route.ts`                                | Admin                                    |
| `POST /api/admin/groups/:groupId/keywords`             | `app/api/admin/groups/[groupId]/keywords/route.ts`             | Admin                                    |
| `POST /api/admin/groups/:groupId/teacher`              | `app/api/admin/groups/[groupId]/teacher/route.ts`              | Admin                                    |
| `GET/POST /api/admin/categories`                       | `app/api/admin/categories/route.ts`                            | Admin                                    |
| `GET /api/teacher/groups`                              | `app/api/teacher/groups/route.ts`                              | Teacher                                  |
| `POST /api/teacher/groups/:groupId/students`           | `app/api/teacher/groups/[groupId]/students/route.ts`           | Teacher (owns group)                     |
| `GET /api/teacher/categories`                          | `app/api/teacher/categories/route.ts`                          | Teacher                                  |
| `POST /api/teacher/students/:studentUserId/categories` | `app/api/teacher/students/[studentUserId]/categories/route.ts` | Teacher                                  |
| `GET /api/student/me`                                  | `app/api/student/me/route.ts`                                  | Student                                  |
| `POST /api/locale`                                     | `app/api/locale/route.ts`                                      | Public                                   |
| `POST /api/theme`                                      | `app/api/theme/route.ts`                                       | Public                                   |

## `lib/` helpers

| File                                       | Role                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| `access.ts`                                | Session user, roles, group checks, `jsonError`, id helper                  |
| `auth-policy.ts`                           | Password min length, `generatePassword`, ban helpers, last-admin assertion |
| `must-change-password-policy.ts`           | Must-change gate message, API exempt paths                                 |
| `must-change-password.ts`                  | D1 `user_must_change_password` read/write                                  |
| `create-app-user.ts`                       | `createAppUserWithGeneratedPassword` for admin/teacher routes              |
| `auth.ts`                                  | Better Auth server instance                                                |
| `auth-client.ts`                           | Browser auth client                                                        |
| `permissions.ts`                           | Better Auth access-control role definitions                                |
| `roles.ts`                                 | `AppRole`, `primaryRole`, `normalizeKeyword`                               |
| `http.ts`, `http-error.ts`                 | JSON response helpers                                                      |
| `rate-limit-policy.ts`                     | Pure window/limit decisions (unit tested)                                  |
| `rate-limit.ts`                            | D1-backed limits for `/api/*` (`withApiRateLimit`, `enforceApiRateLimit`)  |
| `fetch-json.ts`                            | Client fetch wrapper for dashboards                                        |
| `page-auth.ts`                             | RSC redirects for pages                                                    |
| `session-server.ts`                        | RSC session                                                                |
| `paths.ts`                                 | Role → dashboard path                                                      |
| `locale.ts`, `locale-server.ts`, `i18n.ts` | Locale cookie and translations                                             |
| `theme.ts`, `themes.ts`, `theme-server.ts` | Theme ids and document styling                                             |
| `vocab.ts`                                 | Hardcoded starter Animals deck (10 words)                                  |
| `games.ts`                                 | Practice direction, shuffle, prompt/answer, match rounds                   |

## Scripts

| Script                 | File                                                                |
| ---------------------- | ------------------------------------------------------------------- |
| `db:migrate:local`     | `scripts/db-migrate-local.mjs`                                      |
| `db:seed:local`        | `scripts/seed-local.mts`                                            |
| `db:seed:admin:remote` | `scripts/seed-admin-remote.mts`                                     |
| Local D1 id bootstrap  | `scripts/ensure-local-d1-id.mjs`, `scripts/resolve-local-d1-id.mjs` |
| Shared seed helpers    | `scripts/lib/seed-auth.ts`, `seed-config.ts`, `remote-d1.ts`        |

## Config and tooling

| File                   | Purpose                                                                         |
| ---------------------- | ------------------------------------------------------------------------------- |
| `package.json`         | Scripts: dev, build, lint, lint:fix, fmt, fmt:fix, ncu, typecheck, test, deploy |
| `.ncurc.js`            | `npm-check-updates` config; rejects `next`                                      |
| `cloudflare.config.ts` | Worker name, custom domain `monkeymywords.bldhosting.com`, D1 binding, secrets  |
| `vite.config.ts`       | vinext + Cloudflare Vite plugin                                                 |
| `tsconfig.json`        | Path alias `@/*`                                                                |
| `.oxlintrc.json`       | Oxlint: type-aware TS, React, jsx-a11y, import; warnings fail                   |
| `.oxfmtrc.json`        | Oxfmt                                                                           |
| `lefthook.yml`         | Git pre-commit: Oxfmt + Oxlint on staged files                                  |
| `vitest.config.ts`     | Unit tests                                                                      |
| `.dev.vars.example`    | Local secret template                                                           |

## Tests

| File                        | Covers                                                                            |
| --------------------------- | --------------------------------------------------------------------------------- |
| `tests/access.test.ts`      | Keywords, roles, password length, ban, last-admin, super-admin HTTP guard parsing |
| `tests/theme.test.ts`       | Theme parsing / document style                                                    |
| `tests/seed-config.test.ts` | `.dev.vars` parsing for seed                                                      |
| `tests/i18n.test.ts`        | Translation section parity and dotted keys                                        |
| `tests/games.test.ts`       | Starter deck, direction, shuffle, match rounds                                    |
| `tests/rate-limit.test.ts`  | Windowed API rate-limit decision logic                                            |

## Translations

| Path                     | Locale                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `translations/zh/*.json` | Chinese (default), one file per section (`common`, `account`, `home`, `login`, `admin`, `teacher`, `student`, `apps`) |
| `translations/en/*.json` | English, same section files                                                                                           |
| `translations/index.ts`  | Assembles `en` and `zh` catalogs for `lib/i18n.ts`                                                                    |

Add keys to the matching section file in **both** locales for every user-visible string.

## Commands

Run from the repo root:

```bash
npm run dev          # migrate + seed local D1, vite dev
npm run build
npm run lint
npm run lint:fix
npm run fmt
npm run fmt:fix
npm run fmt:check
npm run ncu
npm run ncu:update
npm run typecheck
npm test
npm run deploy       # vinext-cloudflare deploy
npm run db:migrate:local
npm run db:seed:local
npm run db:seed:admin:remote   # production admin only (needs Cloudflare env)
npm run secret                 # print a new BETTER_AUTH_SECRET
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

Do not install the `next` npm package. Stay on vinext + Vite + Workers + D1.
