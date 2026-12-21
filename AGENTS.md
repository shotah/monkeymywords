# MonkeyMyWords — Agent Guide

This is the MonkeyMyWords repository. Work only in this repo.

**Start with [`docs/repo-map.md`](docs/repo-map.md)** — pages, API routes, lib helpers, scripts, and “if you need X, start at Y.” Product scope is in [`docs/design.md`](docs/design.md). Stack, D1, auth, and deploy are in [`docs/architecture.md`](docs/architecture.md).

## What we are building

MonkeyMyWords will become a language-building app. The fundamentals are in place:

- vinext app that `npm run dev` can stand up
- Chinese and English
- Cloudflare D1
- logins
- roles: admin, teacher, student
- keyword groupings of students, such as `group a` and `grade 5`
- a teacher assigned to a group
- teachers can add students and assign categories
- GitHub Actions deploy to Cloudflare Workers
- two starter practice apps (flash cards and word match) on a hardcoded Animals list

Do not start PWA, OAuth, or a full lesson-authoring system unless asked.

## Stack: vinext, not Next.js

This is a **vinext** app on **Vite**, deployed to **Cloudflare Workers**.

| Use                                              | Do not use                 |
| ------------------------------------------------ | -------------------------- |
| `vinext`                                         | the `next` package         |
| `vite dev` / `npm run dev`                       | `next dev`                 |
| `vite build` / `npm run build`                   | `next build`               |
| `vinext-cloudflare deploy`                       | `next start`               |
| `@cloudflare/vite-plugin`                        | OpenNext                   |
| `cloudflare.config.ts` and the `cf` CLI          | a new Wrangler-first setup |
| Cloudflare D1 (`monkeymywords-db`, binding `DB`) | another database           |

vinext reimplements the App Router. Files such as `app/`, `next.config.ts`, and `next/*` imports exist because vinext loads and shims them. The `next` package is not installed and must stay uninstalled. If both `vinext` and `next` are present, vinext can start using Next.js types and internals. Keep this a vinext project.

`vite.config.ts` must keep `vinext()` and `cloudflare()`. The Worker entrypoint is `vinext/server/fetch-handler`.

Prefer standard `Request` / `Response` in route handlers. vinext shims such as `next/headers` and `next/server` are allowed when a vinext API needs them.

Cloudflare bindings come from `import { env } from "cloudflare:workers"`. Do not add `getPlatformProxy()` or a custom Worker entry unless vinext requires it.

## Languages

The UI is bilingual: Chinese (`zh`) and English (`en`). Default to Chinese, matching the bilingual template pattern of a primary language plus a toggle. Every user-facing string needs both languages.

## Auth, roles, and groups

- Auth: Better Auth, email/password, D1 via `env.DB`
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
- Bilingual UI (`zh` default, `en`), theme catalog with split-circle picker (default dark)
- Account controls: change password, admin ban/unban, last active admin protection
- GitHub Actions: lint, fmt:check, typecheck, test, audit, dry-run deploy on PRs; migrate, admin seed, deploy on `main`
- Public GitHub Pages showcase in `pages/` (`.github/workflows/pages.yml`); live app remains on Cloudflare
- `README.md`, `SECURITY.md`, and `docs/design.md`, `docs/architecture.md`, `docs/repo-map.md`

Not started (see `docs/design.md`):

- OAuth, public signup, authored lessons / progress tracking, PWA

## Commands

Run these from the repo root:

```bash
npm run dev        # migrate local D1, seed, start vinext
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
npm run deploy
```

Use `cf` for D1 and Worker commands. Local D1 id is stored in `.cloudflare/d1-database-id`. Secrets stay in `.dev.vars`, never in source.

Remote D1 in CI: `CLOUDFLARE_D1_DATABASE_ID` plus `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`. Admin seed also needs `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `SEED_ADMIN_*` (HTTP API via `scripts/lib/remote-d1.ts`, equivalent to `cf d1 query`). Production origin is `https://monkeymywords.bldhosting.com`.

## When changing this app

1. Stay on vinext + Vite + Workers + D1.
2. Keep Chinese and English in sync.
3. Reuse existing objects and helpers; do not add a parallel auth or role system.
4. Run lint, typecheck, and tests before calling a change done.
5. Stay on this vinext app; do not import React Router, Vietnamese translations, or Pages Functions from other projects.
