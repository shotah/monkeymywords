# MonkeyMyWords

Bilingual vocabulary practice (prototype) built with **[vinext](https://vinext.dev)** — Next.js-style `app/` routes and React Server Components on **Vite**, deployed to **Cloudflare Workers**. This is not a Next.js app: dev/build use `vite`, and the Worker entrypoint is `vinext/server/fetch-handler`.

Signed-in users can open two starter practice apps from `/apps`: flash cards (`/apps/flash-cards`) and word match (`/apps/word-match`), using a hardcoded Animals list. Direction can be Chinese → English or English → Chinese. A completed round is saved as learner progress. Own stats are at `/progress`. Teachers review owned groups at `/teacher/progress`.

## Screenshots

Local demo mobile captures (390×844 PNG) in different themes. `npm run screenshots` writes both Chinese (`*-zh.png`) and English (`*-en.png`) for each page (Playwright; starts the local dev server if health is down; first run may need `npx playwright install chromium`). This README shows the English shots; GitHub Pages switches with the language toggle.

<table>
  <tr>
    <td>
      <img src="pages/screenshots/login-en.png" width="280" alt="Sign-in page with email and password fields, dark theme." /><br />
      <strong>Login</strong> — dark theme
    </td>
    <td>
      <img src="pages/screenshots/admin-users-en.png" width="280" alt="Admin dashboard header and users list, light theme." /><br />
      <strong>Admin users</strong> — light theme
    </td>
  </tr>
  <tr>
    <td>
      <img src="pages/screenshots/student-progress-en.png" width="280" alt="Student progress summary with practice stats, ocean theme." /><br />
      <strong>Student progress</strong> — ocean theme
    </td>
    <td>
      <img src="pages/screenshots/teacher-progress-en.png" width="280" alt="Teacher group progress rollup for owned groups, warm-dark theme." /><br />
      <strong>Teacher progress</strong> — warm-dark theme
    </td>
  </tr>
  <tr>
    <td>
      <img src="pages/screenshots/flash-cards-en.png" width="280" alt="Flash cards practice for the Animals deck, high-contrast light theme." /><br />
      <strong>Flash cards</strong> — high-contrast light theme
    </td>
    <td>
      <img src="pages/screenshots/word-match-en.png" width="280" alt="Word match pairing game for the Animals deck, high-contrast dark theme." /><br />
      <strong>Word match</strong> — high-contrast dark theme
    </td>
  </tr>
</table>

## Docs

| Document                                               | Contents                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------- |
| [docs/design.md](docs/design.md)                       | Product scope, roles, groups, themes, account controls, out-of-scope items |
| [docs/architecture.md](docs/architecture.md)           | vinext + Workers + D1 + R2, request path, auth, seeds, CI deploy, security |
| [docs/progress-tracking.md](docs/progress-tracking.md) | Learner progress, teacher review by group, and shipped design rules        |
| [docs/repo-map.md](docs/repo-map.md)                   | Agent-oriented map: routes, libs, scripts, commands                        |

## Stack

- vinext + Vite + `@cloudflare/vite-plugin`
- Cloudflare D1 (`DB` binding in `cloudflare.config.ts`); app queries via Drizzle (`lib/db.ts`, `lib/db/schema.ts`)
- Cloudflare R2 private bucket `monkeymywords-avatars` (`AVATARS` binding in `cloudflare.config.ts`) for profile photos served via `/api/avatars/:userId`
- Better Auth (email/password, admin plugin roles: `admin`, `teacher`, `student`)

## Prerequisites

- Node.js 24 (matches `package.json` `engines`, `.nvmrc`, and CI)
- `cf` CLI (from the `cf` npm package / devDependency)
- Copy `.dev.vars.example` to `.dev.vars` for local secrets (`BETTER_AUTH_*` plus `SEED_ADMIN_*` for the first admin). Do not commit `.dev.vars`.

## Scripts

| Command                        | Description                                                                                                                                                |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                  | Apply local D1 migrations + seed, then `vite dev`                                                                                                          |
| `npm run build`                | `vite build` (Worker + assets)                                                                                                                             |
| `npm run start`                | `vite preview`                                                                                                                                             |
| `npm run deploy`               | `vinext-cloudflare deploy`                                                                                                                                 |
| `npm run db:migrate:local`     | `cf d1 migrations apply <id> --local`                                                                                                                      |
| `npm run db:seed:local`        | Idempotent local seed: super admin, demo users, Group A, Animals (does not wipe other local data)                                                          |
| `npm run check`                | Lint, a11y, fmt:check, typecheck, and test (same as CI before build)                                                                                       |
| `npm run db:seed:admin:remote` | Seed first admin in production D1 (CI / secrets; admin only)                                                                                               |
| `npm run secret`               | Print a new `BETTER_AUTH_SECRET` (does not write files)                                                                                                    |
| `npm run typecheck`            | `cf workers types` + `tsc --noEmit`                                                                                                                        |
| `npm run lint`                 | Oxlint (type-aware; warnings fail)                                                                                                                         |
| `npm run lint:fix`             | Oxlint with auto-fix (type-aware; warnings fail)                                                                                                           |
| `npm run a11y`                 | Markuplint on `app/`, `components/`, and `pages/` (warnings fail)                                                                                          |
| `npm run fmt`                  | Oxfmt (format in place)                                                                                                                                    |
| `npm run fmt:fix`              | Oxfmt (same as `fmt`)                                                                                                                                      |
| `npm run fmt:check`            | Oxfmt check only                                                                                                                                           |
| `npm run ncu`                  | Show newer dependency versions                                                                                                                             |
| `npm run ncu:update`           | Write latest versions to `package.json` and install                                                                                                        |
| `npm run test`                 | Vitest: access/auth policy, avatar policy, games, i18n parity, rate limits, API/access source contracts                                                    |
| `npm run screenshots`          | Capture local UI screenshots into `pages/screenshots/` for this README and GitHub Pages (Playwright; first run may need `npx playwright install chromium`) |

`npm install` runs `lefthook install` so pre-commit hooks format staged files with Oxfmt, lint them with Oxlint, and check markup accessibility with Markuplint.

## Local D1 database ID

`cf d1 migrations apply` requires a **version-4 UUID** that matches `bindings.d1({ id })` in `cloudflare.config.ts`.

On first migrate, `scripts/ensure-local-d1-id.mjs` writes `.cloudflare/d1-database-id` (gitignored). Point production at a real ID from `cf d1 create --name monkeymywords-db`.

## Local seed accounts

The seeded **super admin** is created or maintained from `.dev.vars` (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`). Defaults match `.dev.vars.example` (e.g. `zoe.m@example.net`). Each seed run records that email’s user id as the site super admin (`super_admin` table). If the user is missing, seed creates them with `SEED_ADMIN_PASSWORD`. If they already exist as an **unbanned admin** with a credential account, seed **does not** change their password (you can change it in the app). If they are demoted, banned, or have no credential account, seed **recovers** admin role, clears the ban, and sets the password from `SEED_ADMIN_PASSWORD` so secrets work as a break-glass login. Super admins cannot be banned, demoted, or deleted through the app.

Demo **teacher** and **student** (local-only, hardcoded in the seed script):

| Role    | Email               | Password          |
| ------- | ------------------- | ----------------- |
| Teacher | fiona.g@example.net | MonkeyTeacher123! |
| Student | nina.v@example.com  | MonkeyStudent123! |

When an **admin** or **teacher** creates a user through the app, the server generates a one-time password and shows it once in the UI (no password field in the form). That user must change the password at first sign-in (`/account/change-password`) before using dashboards or other APIs. Only the seeded super admin uses a chosen password from `SEED_ADMIN_*`.

Public sign-up is disabled; admins/teachers create accounts via API.

### Production first admin

The same `SEED_ADMIN_*` keys as `.dev.vars` live in GitHub Actions secrets for CI. On each push to `main`, after D1 migrations, `db:seed:admin:remote` applies the same super-admin rules as local seed (create, link `super_admin`, recover only when needed). Demo teacher/student accounts are **not** seeded in production.

## API (JSON)

All `/api/*` handlers apply per-IP, per-path rate limits (see [docs/architecture.md](docs/architecture.md) and `lib/rate-limit.ts`).

- `GET /api/health` — pings D1 via Drizzle (`super_admin`); `200` `{ ok: true, service, db: true }`; D1 failure `503` `{ ok: false, service }`
- `/api/auth/*` — Better Auth
- Admin: `POST /api/admin/users`, `DELETE /api/admin/users/:userId` (not self, super admin, or last unbanned admin); groups/categories CRUD including `DELETE /api/admin/groups/:groupId`, `DELETE /api/admin/categories/:categoryId`; group keywords/teacher; `POST /api/admin/groups/:groupId/students` (add any existing user as a learner); `DELETE /api/admin/groups/:groupId/students/:studentUserId` (membership only)
- Teacher: `GET /api/teacher/groups`, add students, `DELETE /api/teacher/groups/:groupId/students/:studentUserId` (own group, membership only), assign categories; `GET /api/teacher/progress`, `GET /api/teacher/groups/:groupId/progress`
- Student: `GET /api/student/me`
- Progress: `POST /api/progress/attempts` (session user), `GET /api/progress/me`, `GET /api/progress/users/:userId` (`assertCanViewProgress`)
- Avatars: `GET/PUT/DELETE /api/avatars/:userId` — session required; view/edit rules in `lib/access.ts` (students cannot upload; JPEG/PNG/WebP, max 1 MiB, multipart field `file`)

## GitHub Pages (public showcase)

The **live app** stays on Cloudflare at [https://monkeymywords.bldhosting.com](https://monkeymywords.bldhosting.com). Static marketing copy for prospects lives in [`pages/`](pages/) (including a bilingual screenshot gallery under `pages/screenshots/`) and deploys separately via [`.github/workflows/pages.yml`](.github/workflows/pages.yml). Pull requests run a sanity job on `pages/` only (no Pages deploy). After you enable **GitHub Pages** with **GitHub Actions** as the source, pushes to `main` publish only that folder—never the Worker app, `app/`, or `lib/`.

Expected site URL: [https://shotah.github.io/monkeymywords/](https://shotah.github.io/monkeymywords/). The repository can stay private; the published Pages site is **public**. Hosting Pages from a private repo requires a [GitHub plan](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) that includes it.

## Deploy (GitHub Actions)

CI is defined in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). It follows the [Cloudflare `cf` in CI](https://developers.cloudflare.com/cf/ci/) flow:

- **Pull requests** and **pushes to `main`**: Node 24, `npm ci`, `npm run check`, `npx cf build`, then `npx cf deploy --prebuilt --dry-run` (no Cloudflare credentials; safe for fork PRs). Workflow concurrency cancels superseded runs on non-`main` refs and does not cancel an in-progress `main` deploy.
- **Push to `main` only**: apply remote D1 migrations, seed the first admin (if missing), then `npx cf deploy --prebuilt` with API credentials.

Production admin seeding uses `npm run db:seed:admin:remote`, which writes to remote D1 through the [Cloudflare D1 HTTP API](https://developers.cloudflare.com/d1/best-practices/query-d1/) (`POST /accounts/{account_id}/d1/database/{database_id}/query`), the same endpoint behind `npx cf d1 query`. Better Auth creates the user and hashes the password; no demo teacher/student are seeded in production.

Telemetry is off in CI (`CF_SEND_TELEMETRY=false`).

### GitHub repository secrets

| Secret                      | Purpose                                                                                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`      | API token for deploy and D1 migrations ([create token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/); include Workers Scripts, D1 edit, and **R2 edit** so deploy can bind the avatars bucket). |
| `CLOUDFLARE_ACCOUNT_ID`     | Cloudflare account ID for non-interactive `cf` ([find account ID](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/)).                                                                          |
| `CLOUDFLARE_D1_DATABASE_ID` | Version-4 UUID of the **production** D1 database named `monkeymywords-db`.                                                                                                                                                      |
| `BETTER_AUTH_SECRET`        | Same secret the production Worker uses for Better Auth (must match Worker binding).                                                                                                                                             |
| `BETTER_AUTH_URL`           | Production origin: `https://monkeymywords.bldhosting.com`.                                                                                                                                                                      |
| `SEED_ADMIN_EMAIL`          | Email for the first production admin (same names as `.dev.vars`).                                                                                                                                                               |
| `SEED_ADMIN_PASSWORD`       | Password for the first production admin (min 8 characters; never logged).                                                                                                                                                       |
| `SEED_ADMIN_NAME`           | Display name for the first production admin.                                                                                                                                                                                    |

`cf d1 migrations apply` requires this UUID, not the database name. Do not commit production IDs in the repo. After creating the database (`cf d1 create --name monkeymywords-db` or the dashboard), list IDs with `cf d1 list` and store the matching UUID in `CLOUDFLARE_D1_DATABASE_ID`. CI passes it to `cf d1 migrations apply` and, on `main` builds only, to `cloudflare.config.ts` via the `CLOUDFLARE_D1_DATABASE_ID` environment variable so the Worker `DB` binding uses the same ID as migrations.

### Worker secrets and auth URL (production)

Set these in the Cloudflare dashboard (Workers → **monkeymywords** → Settings → Variables) or with `cf` — never commit real values:

| Name                 | Notes                                                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET` | High-entropy secret, at least 32 characters. Generate with `npm run secret`. Do not use a short nonce. A UUID is long enough but weaker than a random 32-byte secret. |
| `BETTER_AUTH_URL`    | `https://monkeymywords.bldhosting.com` — the public origin of this same vinext app. Better Auth uses it for origin checks and Secure cookies.                         |

Local values live in `.dev.vars` (`http://localhost:5173`). Production uses the custom domain above. The zone `bldhosting.com` must be on the same Cloudflare account for the Worker custom domain to attach.

## First GitHub push

Use this when copying the app into a new GitHub repository.

1. Copy source only. Do not copy `.dev.vars`, `node_modules/`, `.cloudflare/`, `.next/`, or `tsconfig.tsbuildinfo`.
2. Recreate `.dev.vars` from `.dev.vars.example` in the new checkout.
3. Create the GitHub repository. Enable Dependabot and private vulnerability reporting.
4. Create the production D1 database `monkeymywords-db`. Store its UUID in `CLOUDFLARE_D1_DATABASE_ID`.
5. Create the private R2 bucket for avatars: `cf r2 buckets create --name monkeymywords-avatars` (must exist before the Worker deploy that binds `AVATARS`).
6. Add the GitHub repository secrets listed above.
7. Set Worker secrets `BETTER_AUTH_SECRET` (`npm run secret`) and `BETTER_AUTH_URL=https://monkeymywords.bldhosting.com`. See the Worker secrets table above.
8. `bldhosting.com` must be on the same Cloudflare account for the custom domain.
9. A push to `main` migrates, seeds the admin if missing, and deploys. Missing secrets make that first `main` run fail. Pull requests can still lint, test, and dry-run.

## Security

How to report vulnerabilities, supported versions, secrets handling, and scope are in [SECURITY.md](SECURITY.md). CI runs `npm audit --omit=dev --audit-level=high` on pull requests and `main`. Dependency updates are automated via [Dependabot](.github/dependabot.yml) for npm and GitHub Actions.
