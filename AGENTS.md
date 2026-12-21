# MonkeyMyWords — Agent Guide

This is the MonkeyMyWords repository. Work only in this repo.

**Start with [`docs/repo-map.md`](docs/repo-map.md)** — pages, API routes, lib helpers, scripts, and “if you need X, start at Y.” Product scope is in [`docs/design.md`](docs/design.md). Stack, D1, R2 avatars, auth, and deploy are in [`docs/architecture.md`](docs/architecture.md). Learner progress tracking is in [`docs/progress-tracking.md`](docs/progress-tracking.md). Vulnerability reporting and secret handling are in [`SECURITY.md`](SECURITY.md).

## Security first

Consider security before implementing anything. Every page, API route, and helper that touches auth, roles, groups, or user data must be secure by default.

- Read [`SECURITY.md`](SECURITY.md) and the security controls in [`docs/architecture.md`](docs/architecture.md) before changing auth, APIs, pages, D1 access, or deploy.
- Every HTTP endpoint must be secure. Wrap `/api/*` handlers with `withApiRateLimit`. Gate pages with `lib/page-auth.ts`. Authorize JSON APIs with `lib/access.ts` and `lib/roles.ts`. Public endpoints (`/api/health`, locale, theme, login) still need rate limits and must not leak private data.
- Reuse existing session, role, ban, must-change-password, and group-ownership checks. A new route is incomplete until its auth, role, and data-scope rules are in place and covered by tests (`tests/api-route-auth-contract.test.ts`).
- Secrets stay in `.dev.vars` and GitHub/Cloudflare secrets. Never commit credentials.

## What we are building

MonkeyMyWords will become a language-building app. The fundamentals are in place:

- vinext app that `npm run dev` can stand up
- Chinese and English
- Cloudflare D1 and R2 profile avatars
- logins
- roles: admin, teacher, student
- keyword groupings of students, such as `group a` and `grade 5`
- a teacher assigned to a group
- teachers can add students and assign categories
- GitHub Actions deploy to Cloudflare Workers
- two starter practice apps (flash cards and word match) on a hardcoded Animals list
- learner progress: saved attempts, `/progress`, teacher rollup by group (see [`docs/progress-tracking.md`](docs/progress-tracking.md))

Do not start PWA, OAuth, or a full lesson-authoring system unless asked.

## Stack: vinext, not Next.js

This is a **vinext** app on **Vite**, deployed to **Cloudflare Workers**.

| Use                                                                      | Do not use                        |
| ------------------------------------------------------------------------ | --------------------------------- |
| `vinext`                                                                 | the `next` package                |
| `vite dev` / `npm run dev`                                               | `next dev`                        |
| `vite build` / `npm run build`                                           | `next build`                      |
| `vinext-cloudflare deploy`                                               | `next start`                      |
| `@cloudflare/vite-plugin`                                                | OpenNext                          |
| `cloudflare.config.ts` and the `cf` CLI                                  | a new Wrangler-first setup        |
| Cloudflare D1 (`monkeymywords-db`, binding `DB`) + Drizzle (`lib/db.ts`) | another database                  |
| Cloudflare R2 (`monkeymywords-avatars`, binding `AVATARS`)               | another object store for this app |

vinext reimplements the App Router. Files such as `app/`, `next.config.ts`, and `next/*` imports exist because vinext loads and shims them. The `next` package is not installed and must stay uninstalled. If both `vinext` and `next` are present, vinext can start using Next.js types and internals. Keep this a vinext project.

`vite.config.ts` must keep `vinext()` and `cloudflare()`. The Worker entrypoint is `vinext/server/fetch-handler`.

Prefer standard `Request` / `Response` in route handlers. vinext shims such as `next/headers` and `next/server` are allowed when a vinext API needs them.

Cloudflare bindings come from `import { env } from "cloudflare:workers"`. Do not add `getPlatformProxy()` or a custom Worker entry unless vinext requires it.

## Languages

The UI is bilingual: Chinese (`zh`) and English (`en`). Default to Chinese, matching the bilingual template pattern of a primary language plus a toggle. Every user-facing string needs both languages.

## Auth, roles, and groups

- Auth: Better Auth, email/password, raw `env.DB`; other app D1 access via Drizzle `getDb()` (`lib/db.ts`, `lib/db/schema.ts`); migrations stay SQL in `migrations/`
- Public signup is disabled. Admins and teachers create accounts.
- Roles: `admin`, `teacher`, `student`
- Groups have a name, keyword tags, and an assigned teacher
- Teachers may add students to their own groups and assign categories
- Students can read their own groups and categories
- Authorization lives in `lib/access.ts` and `lib/roles.ts`. Reuse those helpers.

Local development credentials:

- Copy `.dev.vars.example` to `.dev.vars` (gitignored; never commit `.dev.vars`).
- First **admin** user: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` in `.dev.vars` (see `.dev.vars.example` for placeholders). Production uses the same variable names as GitHub Actions secrets; `npm run db:seed:admin:remote` seeds only that admin (no demo users).
- Demo **teacher** / **student** (hardcoded in `scripts/seed-local.mts`, local only):
  - `fiona.g@example.net` / `MonkeyTeacher123!`
  - `nina.v@example.com` / `MonkeyStudent123!`

## Current status

In place:

- vinext + Vite + Cloudflare Worker (`npm run dev` migrates, seeds local D1, serves)
- D1 migrations (Better Auth, app schema, rate limit table)
- Better Auth email/password (signup disabled), roles admin / teacher / student
- JSON APIs and role dashboards: home, login, `/admin`, `/teacher`, `/student`
- Starter practice apps: `/apps`, `/apps/flash-cards`, `/apps/word-match` (hardcoded Animals deck; zh→en or en→zh)
- Learner progress: `/progress`, `/progress/[userId]`, `/teacher/progress`, `/teacher/groups/[groupId]/progress`; APIs under `/api/progress` and `/api/teacher/progress`; `lib/progress.ts`; design rules in [`docs/progress-tracking.md`](docs/progress-tracking.md)
- Bilingual UI (`zh` default, `en`), theme catalog with split-circle picker (default dark)
- Account controls: change password, admin ban/unban, last active admin protection
- Profile avatars: private R2, role-based upload (`/api/avatars/:userId`); students view-only; `components/UserAvatar.tsx`, `lib/avatar-policy.ts`, `lib/avatar-storage.ts`
- GitHub Actions: `npm run check`, audit, dry-run deploy on PRs (concurrency cancels superseded non-main runs); migrate, admin seed, deploy on `main` (in-progress main deploy not cancelled)
- Public GitHub Pages showcase in `pages/` (`.github/workflows/pages.yml`); live app remains on Cloudflare
- `README.md`, `SECURITY.md`, and `docs/design.md`, `docs/architecture.md`, `docs/repo-map.md`, `docs/progress-tracking.md`

Not started (see `docs/design.md`):

- OAuth, public signup, authored lessons, PWA

## Commands

Run these from the repo root:

```bash
npm run dev        # migrate local D1, seed, start vinext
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
npm run screenshots  # local Playwright captures into pages/screenshots/
npm run check      # lint + a11y + fmt:check + typecheck + test
npm run review:diff  # staged, unstaged, and untracked diffs for review
npm run deploy
```

Use `cf` for D1 and Worker commands. Local D1 id is stored in `.cloudflare/d1-database-id`. Secrets stay in `.dev.vars`, never in source.

Remote D1 in CI: `CLOUDFLARE_D1_DATABASE_ID` plus `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`. Admin seed also needs `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `SEED_ADMIN_*` (HTTP API via `scripts/lib/remote-d1.ts`, equivalent to `cf d1 query`). Production origin is `https://monkeymywords.bldhosting.com`.

## When changing this app

1. Consider security first. Design the auth, role, and data-scope checks before writing the feature. Every endpoint must stay secure.
2. Stay on vinext + Vite + Workers + D1 + R2 (avatars bucket only; do not add another database).
3. Keep Chinese and English in sync.
4. Reuse existing objects and helpers; do not add a parallel auth or role system.
5. Run lint, a11y, typecheck, and tests before calling a change done. Review the working tree with `npm run review:diff` and `.cursor/skills/review-diff/SKILL.md`.
6. Stay on this vinext app; do not import React Router, Vietnamese translations, or Pages Functions from other projects.
