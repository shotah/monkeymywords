# MonkeyMyWords — product and design

MonkeyMyWords is a bilingual (Chinese and English) school-style platform for organizing learners into keyword-tagged groups, assigning teachers, and labeling students with categories. It will grow into a full language-building app. Today’s scope is the fundamentals plus two starter practice apps—flash cards and word match—using a hardcoded Animals list, with completed rounds saved as learner progress. Practice direction can be Chinese → English or English → Chinese.

## Now vs later

| Now (shipped in this repo)                                                    | Later (intentionally not built yet)                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Email/password login via Better Auth; no public signup                        | OAuth, social login, magic links                             |
| Roles: admin, teacher, student                                                | Spaced repetition                                            |
| Admin-managed users, groups, keywords, categories                             | Public self-registration                                     |
| Teacher workflows on assigned groups                                          | PWA install flows, offline mode                              |
| Student read-only view of groups and categories                               | Parent/guardian roles                                        |
| Profile avatars (initials placeholder when no photo; role-based upload rules) | Content authoring beyond category names / teacher word lists |
| UI themes and zh/en locale                                                    | Teacher-authored word lists and D1 vocab tables              |
| Starter practice apps: flash cards and word match on a hardcoded Animals list | Lesson media and teacher-authored word-list assets           |
| Learner progress: saved attempts, self review, teacher rollup by group        | Group `private` flag or school-wide group directory          |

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

| Role    | Creates users                | Manages groups                                                                                          | Assigns categories                                                 |
| ------- | ---------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Admin   | Admins, teachers, students   | Create/delete groups; set keywords; assign teacher; add any existing user as a learner; remove learners | Create/delete category names (global list); delete users (guarded) |
| Teacher | Students only (default role) | Add/remove students in **their** groups only; review learners in owned groups                           | Assign categories to students in their groups                      |
| Student | —                            | Read own groups                                                                                         | Read own categories                                                |

**Avatars:** Every user has an avatar in the UI. Missing photos show an **initials placeholder** (`components/UserAvatar.tsx`). **Students cannot upload** their own photo. **Admins** can upload, replace, or remove photos for any user. **Teachers** can upload, replace, or remove their own photo and photos of **students in their groups**. View access: self; admin for any user; teacher for self plus students in their groups; student for self only. APIs: `GET/PUT/DELETE /api/avatars/:userId` (session + `assertCanViewAvatar` / `assertCanEditAvatar`; students always 403 on PUT/DELETE).

Production links the **super admin** on each deploy via `db:seed:admin:remote` (`super_admin.user_id` for `SEED_ADMIN_EMAIL`). Seed creates the user when missing; it recovers role, ban, and password from `SEED_ADMIN_*` only when the account is demoted, banned, or lacks a credential login—otherwise the current password is kept. That super admin is protected from ban, demote, and delete. Local `db:seed:local` also ensures demo teacher/student, Group A, and Animals exist without wiping other local data.

## Groups, keywords, and teachers

- A **group** has a display **name** (e.g. “Group A”) and one or more **keywords** stored normalized (lowercase, collapsed spaces), e.g. `group a`, `grade 5`.
- An admin assigns exactly one **teacher** per group via `group_teachers` (API allows setting teacher on create or update).
- Learners are linked through `group_students`. Table and column names stay historical (`student_user_id`); membership accepts any existing user so an admin or another teacher can be a **staff learner** in a group.
- Teachers may add an existing student by ID or create a new student account in the same request. Teachers do not add staff learners.
- Admins add any existing user to an existing group (`POST /api/admin/groups/:groupId/students`) and may also pass `studentUserId` on group create. Admins may remove any learner.
- **Categories** are a global named list (e.g. “Animals”). Teachers assign categories to students they can reach through a shared group (`student_categories` records who assigned).

Authorization for “does this teacher own this group?” and “is this learner in my group?” lives in `lib/access.ts`, not in ad hoc route checks. There is no group `private` flag: a teacher already lists only groups they own.

## Language (zh / en)

- Supported locales: `zh` (default), `en`.
- Copy lives in `translations/en/` and `translations/zh/` (one JSON file per section); `translations/index.ts` assembles catalogs. Server helpers use `lib/i18n.ts` and `lib/locale.ts`.
- Locale is persisted in cookie `mmw-locale` (`POST /api/locale`). Default is **Chinese**.

## Themes

- Catalog defined in `lib/themes.ts`: light, dark (default), warm-dark, high-contrast light/dark, ocean.
- Accent colors: **light** and **dark** use brand orange (`#c2410c`); **warm-dark** uses fuchsia (`#c026d3`); **ocean** uses cyan (`#06b6d4`) with dark button text; **high-contrast-light** uses black (`#000000`) and **high-contrast-dark** uses white (`#ffffff`) accents so picker swatches stay visually distinct. Button label contrast meets WCAG AA (4.5:1). Each theme defines `accentHover` in the catalog (no color-mix for hover). Primary buttons use `accentForeground` for label color (`--theme-accent-fg` / Tailwind `mmw-accent-fg`) so light accents can use dark button text. Link text still derives from `--theme-accent` (`--theme-accent-text`, `mmw-accent-text`). Error text uses `--theme-danger` (`text-mmw-danger`).
- Default theme id: **`dark`** (`DEFAULT_THEME_ID`).
- UI: header **split-circle picker** (`components/ThemePicker.tsx`)—each swatch is a 50/50 background/accent gradient. Font (foreground) color is used for text only and is not shown in the picker.
- Preference: cookie `mmw-theme` plus client `localStorage` key `mmw-theme`; `POST /api/theme` sets the cookie.

## Account controls

| Feature                       | Who                           | Behavior                                                                                                                                                                                                                                                         |
| ----------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change password               | Any signed-in user            | `POST /api/account/change-password`; min 8 characters; requires current password; forms on admin/teacher/student dashboards                                                                                                                                      |
| Create user / student         | Admin or teacher              | App routes generate a one-time password (`generatePassword`); clients cannot send `password`. Row in `user_must_change_password` forces change at first login. Only the seeded super admin may have a chosen initial password (`SEED_ADMIN_*`).                  |
| First-login password change   | Users with generated password | Sign-in works; `/account/change-password` until flag cleared; other pages including 404 redirect there; AppShell Home stays on that path; client lock returns stray navigations; role APIs return 403; auth/locale/theme/health still allowed; sign-out allowed  |
| Ban user                      | Admin                         | `POST /api/admin/users/:userId/ban`; cannot ban self; not offered for super admin in UI                                                                                                                                                                          |
| Unban user                    | Admin                         | `DELETE /api/admin/users/:userId/ban`                                                                                                                                                                                                                            |
| Delete user                   | Admin                         | `DELETE /api/admin/users/:userId`; not self, super admin, or last unbanned admin; also deletes R2 avatar object if present                                                                                                                                       |
| Delete group                  | Admin                         | `DELETE /api/admin/groups/:groupId`                                                                                                                                                                                                                              |
| Delete category               | Admin                         | `DELETE /api/admin/categories/:categoryId`                                                                                                                                                                                                                       |
| Add learner to existing group | Admin                         | `POST /api/admin/groups/:groupId/students` with `{ userId }`; any existing user, including staff                                                                                                                                                                 |
| Remove learner from group     | Admin or teacher              | `DELETE .../groups/:groupId/students/:studentUserId` — removes `group_students` membership only (does not delete the user account); teachers limited to their own groups and student members                                                                     |
| Super admin                   | System                        | Seeded account (`SEED_ADMIN_EMAIL`, row in `super_admin`); routine seed keeps password if already an unbanned admin; `SEED_ADMIN_PASSWORD` used for create/recovery only; cannot be banned, demoted, or deleted via app APIs or Better Auth admin HTTP endpoints |
| Last admin protection         | System                        | Banning or demoting an active admin is rejected if they are the **only** unbanned admin (`assertCanRemoveUnbannedAdmin`, `LAST_ADMIN_ERROR`), including on Better Auth `/api/auth/admin/*` mutations                                                             |
| Banned session handling       | API layer                     | `getSessionUser` treats banned (non-expired) users as unauthenticated                                                                                                                                                                                            |

Password rules are centralized in `lib/auth-policy.ts` (`MIN_PASSWORD_LENGTH = 8`, `generatePassword()` for provisioning). Better Auth HTTP `POST /api/auth/admin/create-user` and `POST /api/auth/admin/set-user-password` are blocked in `lib/auth-http-guard.ts`; app routes use `auth.api.createUser` instead.

## Practice apps

Signed-in admin, teacher, and student users can open the hub at `/apps` and play two starter games:

| App         | Path                | Behavior                                                                                             |
| ----------- | ------------------- | ---------------------------------------------------------------------------------------------------- |
| Flash cards | `/apps/flash-cards` | Show a word, flip the card, mark Knew it or Missed it; a completed deck saves an attempt             |
| Word match  | `/apps/word-match`  | Read the prompt and pick the matching word in the other language; a completed round saves an attempt |

Both games use the hardcoded Animals deck in `lib/vocab.ts` (10 words). A shared direction toggle (`components/PracticeDirectionToggle.tsx`) switches Chinese → English or English → Chinese. Dashboards link to the hub via `components/DashboardAppsCard.tsx`; the header **Apps** link appears when signed in. Pages are gated with `requirePageSession()` (any signed-in role). Leaving mid-round writes nothing.

## Learner progress

Progress belongs to a **user**. Any signed-in role who finishes a practice round writes the same attempt rows. Group membership decides who may review whose stats. Design rules live in [`docs/progress-tracking.md`](progress-tracking.md).

- Own stats: `/progress` (`GET /api/progress/me`). The header **Progress** link appears when signed in and password change is complete.
- Another user’s stats: `/progress/[userId]` (`GET /api/progress/users/:userId`). Self redirects to `/progress`. Review is allowed for self; admin for any user; teacher when that learner shares a group the teacher owns. Students read only their own progress.
- Teacher review is grouped: `/teacher/progress` rolls up owned groups, `/teacher/groups/[groupId]/progress` lists learners in one owned group (including staff learners), then the learner opens `/progress/[userId]`.
- Admin review is per user and per group member. Admin can add a staff learner so that group’s teacher can review them.

A group `private` flag is out of scope. Teacher C already cannot open another teacher’s group.

## Out of scope (for now)

Do not implement these until the fundamentals are stable and product asks for them:

- OAuth and third-party identity providers
- Public signup or email verification flows beyond Better Auth defaults
- Teacher-authored word lists or lesson / word-list media (profile avatars are in scope; see Avatars above)
- A group `private` flag or school-wide group directory
- PWA manifests, service workers, or install prompts
- Multi-tenant schools or billing

See `AGENTS.md` and `SECURITY.md` for agent constraints and reporting vulnerabilities.
