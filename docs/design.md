# MonkeyMyWords — product and design

MonkeyMyWords is a bilingual (Chinese and English) school-style platform for organizing learners into keyword-tagged groups, assigning teachers, and labeling students with categories. It will grow into a full language-building app. Today’s scope is the fundamentals plus two starter practice apps—flash cards and word match—using a hardcoded Animals list. Practice direction can be Chinese → English or English → Chinese.

## Now vs later

| Now (shipped in this repo)                                                    | Later (intentionally not built yet)                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Email/password login via Better Auth; no public signup                        | OAuth, social login, magic links                             |
| Roles: admin, teacher, student                                                | Spaced repetition, progress tracking                         |
| Admin-managed users, groups, keywords, categories                             | Public self-registration                                     |
| Teacher workflows on assigned groups                                          | PWA install flows, offline mode                              |
| Student read-only view of groups and categories                               | Parent/guardian roles                                        |
| UI themes and zh/en locale                                                    | Content authoring beyond category names / teacher word lists |
| Starter practice apps: flash cards and word match on a hardcoded Animals list | Teacher-authored word lists and D1 vocab tables              |

## Roles and who creates whom

Accounts are created by staff, not by visitors.

```text
Seed admin (.dev.vars / CI SEED_ADMIN_*)
    │
    ├── creates admins, teachers, students  (POST /api/admin/users)
    │
Teachers (assigned to groups by admin)
    │
    └── create students and add them to own groups
        (POST /api/teacher/groups/:groupId/students)
```

| Role    | Creates users                | Manages groups                              | Assigns categories                            |
| ------- | ---------------------------- | ------------------------------------------- | --------------------------------------------- |
| Admin   | Admins, teachers, students   | Create groups; set keywords; assign teacher | Create category names (global list)           |
| Teacher | Students only (default role) | Add students to **their** groups only       | Assign categories to students in their groups |
| Student | —                            | Read own groups                             | Read own categories                           |

Production links the **super admin** on each deploy via `db:seed:admin:remote` (`super_admin.user_id` for `SEED_ADMIN_EMAIL`). Seed creates the user when missing; it recovers role, ban, and password from `SEED_ADMIN_*` only when the account is demoted, banned, or lacks a credential login—otherwise the current password is kept. That super admin is protected from ban, demote, and delete. Local `db:seed:local` also seeds demo teacher/student and sample group data.

## Groups, keywords, and teachers

- A **group** has a display **name** (e.g. “Group A”) and one or more **keywords** stored normalized (lowercase, collapsed spaces), e.g. `group a`, `grade 5`.
- An admin assigns exactly one **teacher** per group via `group_teachers` (API allows setting teacher on create or update).
- Students are linked through `group_students`. Teachers may add an existing student by ID or create a new student account in the same request.
- **Categories** are a global named list (e.g. “Animals”). Teachers assign categories to students they can reach through a shared group (`student_categories` records who assigned).

Authorization for “does this teacher own this group?” and “is this student in my group?” lives in `lib/access.ts`, not in ad hoc route checks.

## Language (zh / en)

- Supported locales: `zh` (default), `en`.
- Copy lives in `translations/en/` and `translations/zh/` (one JSON file per section); `translations/index.ts` assembles catalogs. Server helpers use `lib/i18n.ts` and `lib/locale.ts`.
- Locale is persisted in cookie `mmw-locale` (`POST /api/locale`). Default is **Chinese**.

## Themes

- Catalog defined in `lib/themes.ts`: light, dark (default), warm-dark, high-contrast light/dark, ocean.
- Default theme id: **`dark`** (`DEFAULT_THEME_ID`).
- UI: header **split-circle picker** (`components/ThemePicker.tsx`)—each swatch is a 50/50 background/foreground gradient.
- Preference: cookie `mmw-theme` plus client `localStorage` key `mmw-theme`; `POST /api/theme` sets the cookie.

## Account controls

| Feature                     | Who                           | Behavior                                                                                                                                                                                                                                                         |
| --------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change password             | Any signed-in user            | `POST /api/account/change-password`; min 8 characters; requires current password; forms on admin/teacher/student dashboards                                                                                                                                      |
| Create user / student       | Admin or teacher              | App routes generate a one-time password (`generatePassword`); clients cannot send `password`. Row in `user_must_change_password` forces change at first login. Only the seeded super admin may have a chosen initial password (`SEED_ADMIN_*`).                  |
| First-login password change | Users with generated password | Sign-in works; `/account/change-password` until flag cleared; role APIs return 403; auth/locale/theme/health still allowed                                                                                                                                       |
| Ban user                    | Admin                         | `POST /api/admin/users/:userId/ban`; cannot ban self; not offered for super admin in UI                                                                                                                                                                          |
| Unban user                  | Admin                         | `DELETE /api/admin/users/:userId/ban`                                                                                                                                                                                                                            |
| Super admin                 | System                        | Seeded account (`SEED_ADMIN_EMAIL`, row in `super_admin`); routine seed keeps password if already an unbanned admin; `SEED_ADMIN_PASSWORD` used for create/recovery only; cannot be banned, demoted, or deleted via app APIs or Better Auth admin HTTP endpoints |
| Last admin protection       | System                        | Banning or demoting an active admin is rejected if they are the **only** unbanned admin (`assertCanRemoveUnbannedAdmin`, `LAST_ADMIN_ERROR`), including on Better Auth `/api/auth/admin/*` mutations                                                             |
| Banned session handling     | API layer                     | `getSessionUser` treats banned (non-expired) users as unauthenticated                                                                                                                                                                                            |

Password rules are centralized in `lib/auth-policy.ts` (`MIN_PASSWORD_LENGTH = 8`, `generatePassword()` for provisioning). Better Auth HTTP `POST /api/auth/admin/create-user` and `POST /api/auth/admin/set-user-password` are blocked in `lib/auth-http-guard.ts`; app routes use `auth.api.createUser` instead.

## Practice apps

Signed-in admin, teacher, and student users can open the hub at `/apps` and play two starter games:

| App         | Path                | Behavior                                                         |
| ----------- | ------------------- | ---------------------------------------------------------------- |
| Flash cards | `/apps/flash-cards` | Show a word, flip the card, and check the other language         |
| Word match  | `/apps/word-match`  | Read the prompt and pick the matching word in the other language |

Both games use the hardcoded Animals deck in `lib/vocab.ts` (10 words). A shared direction toggle (`components/PracticeDirectionToggle.tsx`) switches Chinese → English or English → Chinese. Dashboards link to the hub via `components/DashboardAppsCard.tsx`; the header **Apps** link appears when signed in. Pages are gated with `requirePageSession()` (any signed-in role).

## Out of scope (for now)

Do not implement these until the fundamentals are stable and product asks for them:

- OAuth and third-party identity providers
- Public signup or email verification flows beyond Better Auth defaults
- Teacher-authored word lists, progress tracking, or media assets
- PWA manifests, service workers, or install prompts
- Multi-tenant schools or billing

See `AGENTS.md` and `SECURITY.md` for agent constraints and reporting vulnerabilities.
