# Security Policy

## Supported versions

| Version / branch                                  | Support       |
| ------------------------------------------------- | ------------- |
| `main` of this repository                         | Supported     |
| Older snapshots, forks, or local-only experiments | Not supported |

Security fixes land on the supported branch above. We do not backport fixes to unmaintained copies.

## Reporting a vulnerability

**Do not open a public GitHub issue** for an unfixed security vulnerability.

When this repository is hosted on GitHub:

1. Use **[Private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)** for this repository (Security → Report a vulnerability), if enabled.
2. Until private reporting is available, contact the **repository owner through GitHub** (e.g. a private channel they provide in the repository description or organization profile). Do not post exploit details in issues, discussions, or pull requests.

We aim to acknowledge reports within a reasonable time and will coordinate disclosure after a fix is ready.

### What to include

- A clear description of the issue and the impact (confidentiality, integrity, availability).
- Steps to reproduce, including environment (local `vite dev`, preview, or deployed Worker).
- Affected routes or APIs (e.g. `/api/auth/*`, `/api/admin/*`, `/api/teacher/*`, `/api/student/*`, `/api/avatars/*`).
- Any proof-of-concept only if needed to demonstrate impact—keep it minimal.
- Your preferred contact for follow-up (GitHub handle is fine).

### What not to do

- Do not disclose the vulnerability publicly before we have released a fix (unless we agree otherwise).
- Do not access, modify, or exfiltrate data that is not yours.
- Do not perform denial-of-service testing against production.
- Do not spam or send reports to unrelated channels.

## Scope

In scope for this policy:

- The **vinext** application (Vite build, Cloudflare Worker via `vinext/server/fetch-handler`).
- **Cloudflare D1** data access, migrations, and bindings.
- **Cloudflare R2** avatar storage (`monkeymywords-avatars`, binding `AVATARS`) and authenticated `/api/avatars/*` delivery (private bucket; role-scoped view/edit).
- **Better Auth** (sessions, email/password, role checks).
- **Role-protected HTTP APIs** (`lib/access.ts`, `lib/roles.ts`, admin / teacher / student routes).
- **GitHub Actions** workflows that build, test, audit, and deploy this app.

Out of scope unless they directly affect this app: general Cloudflare platform bugs (report to Cloudflare), and third-party npm advisories without a demonstrated exploit in our configuration.

## Rate limiting

- **Better Auth** enforces its own database-backed limits on `/api/auth/*` (`rateLimit` table).
- **App JSON APIs** (`/api/*` route handlers) use D1 table `app_rate_limit` via `lib/rate-limit.ts`: by default **60 requests per 60 seconds** per client IP (`cf-connecting-ip`, else `unknown`) per URL path; **10 per 60 seconds** for `POST /api/auth/sign-in/email`. Over limit: HTTP 429 with `{ error: "Too many requests" }`. HTML pages are not rate limited.

## Authentication and roles

- Roles: `admin`, `teacher`, `student`.
- **Public signup is disabled.** Only admins and teachers create accounts through the app’s APIs.
- Authorization must go through existing helpers; do not bypass role checks in custom deployments.

## Local seed credentials (development only)

- The first **admin** comes from `.dev.vars` (`SEED_ADMIN_*`). Copy `.dev.vars.example` to `.dev.vars`; **do not commit** `.dev.vars`.
- Demo **teacher** and **student** are hardcoded in the local seed script (see `README.md`).

Admins and teachers must not choose another user’s initial password: app creation APIs generate a one-time password and return it once; Better Auth HTTP `POST /api/auth/admin/create-user` and `POST /api/auth/admin/set-user-password` are rejected server-side. New accounts must change that password before using dashboards or role APIs.

Demo teacher/student accounts exist **only for local development** (`db:seed:local`). Production CI (`db:seed:admin:remote`) ensures a single **super admin** from `SEED_ADMIN_EMAIL` on each deploy: it records `super_admin.user_id` and recovers role, ban, and password from `SEED_ADMIN_*` only when the account is demoted, banned, or missing a credential login—not on every deploy for an already-healthy admin. That super admin cannot be banned, demoted, or deleted through the app or Better Auth admin HTTP APIs. **Never** reuse local demo passwords in production; use unique `SEED_ADMIN_*` values and rotate secrets for every deployed environment.

## Secrets

Never commit secrets to git.

| Location                         | Purpose                                                                                                                                                                                                                                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.dev.vars`                      | Local Worker secrets and first-admin seed (`BETTER_AUTH_*`, `SEED_ADMIN_*`; see `.dev.vars.example`)                                                                                                                                                                                                                  |
| GitHub Actions secrets           | Deploy: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`. First admin seed (CI): same Cloudflare vars plus `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` (same names as `.dev.vars`; production seed creates **only** the admin). |
| Cloudflare Worker secrets / vars | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and other production bindings                                                                                                                                                                                                                                                |

If you believe a secret was committed or leaked, report it privately (see above) and rotate the credential immediately.

## Secure development

- Run `npm audit --omit=dev` before release; CI enforces high/critical findings on production dependencies.
- Keep dependencies updated via Dependabot (`.github/dependabot.yml`).
- Treat `.dev.vars`, API tokens, and auth secrets as production-equivalent in sensitivity even during development.

Thank you for helping keep MonkeyMyWords safe.
