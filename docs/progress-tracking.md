# MonkeyMyWords — progress tracking design

This document records the design rules for learner progress. The feature is **built**. Product scope is [`docs/design.md`](design.md): starter flash cards and word match on a hardcoded Animals list, with completed rounds stored in D1.

Progress belongs to a **user**, not to a role. An admin, teacher, or student who finishes a practice round writes the same attempt rows. Staff roles stay permission labels. Group membership decides who may review whose stats.

## Goals

- Record every completed practice round for the signed-in user.
- Keep enough detail to show missed words, miss counts, scores, and attempts before the first pass.
- Let a learner review their own stats.
- Let the teacher of a group review every learner in that group, including an admin or another teacher who is learning.
- Let an admin review any user.
- Keep Chinese and English UI in sync.
- Reuse session, role, group, rate-limit, and Drizzle helpers already in the repo.

## Shipped status

| Area             | Shipped                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Games            | Flash cards mark Knew it / Missed it. Word match and flash cards post a completed round to `POST /api/progress/attempts`.    |
| Storage          | `practice_attempts` and `practice_attempt_words` in D1 (`migrations/0007_progress.sql`). Deck still lives in `lib/vocab.ts`. |
| Groups           | Any existing user may be a **learner** in a group. Teacher student add/remove still uses `requireExistingStudentUserId`.     |
| Admin membership | Admin adds any existing user to an existing group (`POST /api/admin/groups/:groupId/students`) and may remove any learner.   |
| Review UI        | `/progress`, `/progress/[userId]`, `/teacher/progress`, `/teacher/groups/[groupId]/progress`, plus dashboard links.          |

Table and column names stay `group_students` and `student_user_id`. Those names are historical. The membership rule accepts any user id.

## Product rules

### Who is a learner

A **learner** is any signed-in user who practices. Role does not gate writing progress.

Teachers are assigned to learners **by group**. There is no separate “assign this admin to this teacher” link.

1. Admin creates a group and assigns exactly one teacher. Example names: `Grade 5 A`, `Private lessons with J`.
2. Learners join that group. Students, teachers, and admins use the same membership table.
3. The assigned teacher can review every learner in groups they own.

Admin Joe learning with teacher J:

- Admin creates group `Private lessons with J`.
- Admin assigns teacher J to that group.
- Admin adds Joe as a learner in that group.
- J opens the group and reviews Joe’s progress.

Students work the same way. Admin creates `Grade 5 A`, assigns teacher A, and teacher A manages the students in that group: add existing students, create student accounts, remove students. Teacher A does not add staff learners; an admin places an admin or another teacher into the group.

A teacher may own many groups. Review starts as a rollup of those groups, then dives into one group, then into one learner.

Progress rows stay on the **user**. Practice today is not tagged with a group: any signed-in user can open Animals from `/apps`. If Joe is in two of J’s groups, Joe appears under both groups with the same user-level stats. Group membership is the review scope. It is not a second copy of the scores.

| Action                                        | Who                                                                                 |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| Finish a practice round and save own progress | Any signed-in role                                                                  |
| Read own progress                             | Any signed-in role                                                                  |
| Add or create a **student** in an owned group | Teacher (unchanged)                                                                 |
| Add any existing user to a group as a learner | Admin                                                                               |
| Remove a **student** from an owned group      | Teacher (unchanged)                                                                 |
| Remove any learner from a group               | Admin                                                                               |
| Review a learner’s progress                   | Self; admin for any user; teacher when that learner shares a group the teacher owns |
| Assign categories                             | Unchanged: teachers assign categories to students                                   |

Teacher-to-teacher and admin-as-learner both use the admin membership path. Teachers keep creating student accounts. Teachers do not create teacher or admin accounts, and they do not add staff users to groups.

A teacher reviews only groups they own. Owning `Grade 5 A` and `Private lessons with J` means both groups appear in that teacher’s rollup.

### Group visibility

Group ownership is the visibility boundary. A teacher lists only groups they own. A learner lists only groups they belong to. Admins list every group.

Teacher B needs remediation:

- Admin creates `Teacher remediation`.
- Admin assigns teacher A.
- Admin adds teacher B as a learner.
- Teacher A sees the group and can review B.
- Teacher C does not see the group, its members, or B’s review through that group.
- Admins still see the group.

This feature does **not** add a `private` flag. Teacher C already cannot open another teacher’s group. Only admins create groups, assign teachers, and add staff learners.

A later `private` flag, admin-only, would matter if the app gains a school-wide group directory, or if a staff group must refuse student membership. If that flag lands, teachers still must not set it.

Hiding a group does not hide a user’s practice rows from a second teacher who already shares a different group with that user. Progress stays on the user. Teacher C still cannot see B unless C owns a group that includes B.

### Pass, miss, and a completed round

A **lesson** in this plan is a starter deck. Today that is `animals` from `lib/vocab.ts`. A **game** is `flash-cards` or `word-match`. **Direction** is `zh-to-en` or `en-to-zh`. Missing `猫` → `cat` is a different result from missing `cat` → `猫`, so direction is stored on the attempt.

**Word match**

- One attempt is one full round: every word in the lesson, once.
- A word is missed when the chosen answer is wrong.
- The round is complete after the last question.
- The attempt **passes** when every word in that round is correct.
- Leaving mid-round writes nothing.

**Flash cards**

- The learner marks each card **Knew it** or **Missed it**. Flip stays available as a study aid.
- One attempt is one pass through the deck: every word marked once.
- The attempt **passes** when every card is marked Knew it.
- Leaving mid-deck writes nothing.

Pass is computed on the server from the per-word results. The client does not send a `passed` flag. The 100% rule lives in one helper so a later threshold change stays in one place.

Shuffle and direction changes start a new in-memory round. Only a completed round is posted.

### Metrics drawn from the stored rows

| Metric                        | Source                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------- |
| Attempts on a lesson and game | Count of attempt rows                                                            |
| Attempts before first pass    | Attempts until the first `passed = 1` for that user, lesson, game, and direction |
| Latest score and pass rate    | Attempt `correct_count` / `total_count` and `passed`                             |
| Missed words and miss counts  | Attempt-word rows with `correct = 0`                                             |
| Weakest words across games    | Same `word_id` values, grouped for that user                                     |
| Last practiced                | Latest `finished_at`                                                             |
| zh→en vs en→zh weakness       | Split on `direction`                                                             |

Miss counts plus attempt history are enough for teacher review of these starter games. A rollup table is later work if queries get heavy.

## Data model

Store rows. Do not store nested arrays of attempts or missed words on the user.

Keep `lesson_id` and `word_id` stable (`animals`, `cat`, `dog`, …) so the same tables still work when Animals moves from `lib/vocab.ts` into D1.

### Migration `migrations/0007_progress.sql`

Use the same SQL style as `migrations/0002_app_schema.sql`: `IF NOT EXISTS`, `unixepoch()` timestamps, foreign keys with `ON DELETE CASCADE`.

**`practice_attempts`**

| Column          | Type             | Notes                                                     |
| --------------- | ---------------- | --------------------------------------------------------- |
| `id`            | TEXT PK          | `newId()`                                                 |
| `user_id`       | TEXT NOT NULL    | FK `user(id)`                                             |
| `game_id`       | TEXT NOT NULL    | `flash-cards` or `word-match`                             |
| `lesson_id`     | TEXT NOT NULL    | `animals` for the starter deck                            |
| `direction`     | TEXT NOT NULL    | `zh-to-en` or `en-to-zh`                                  |
| `started_at`    | INTEGER NOT NULL | unix seconds; client may send start, server stores finish |
| `finished_at`   | INTEGER NOT NULL | server clock                                              |
| `correct_count` | INTEGER NOT NULL | derived from word rows                                    |
| `total_count`   | INTEGER NOT NULL | deck size                                                 |
| `passed`        | INTEGER NOT NULL | `1` or `0`, server-computed                               |

**`practice_attempt_words`**

| Column       | Type                      | Notes                           |
| ------------ | ------------------------- | ------------------------------- |
| `attempt_id` | TEXT NOT NULL             | FK `practice_attempts(id)`      |
| `word_id`    | TEXT NOT NULL             | deck word id                    |
| `correct`    | INTEGER NOT NULL          | `1` or `0`                      |
| PK           | (`attempt_id`, `word_id`) | one result per word per attempt |

Indexes:

- `practice_attempts(user_id, finished_at)`
- `practice_attempts(user_id, lesson_id, game_id, direction)`
- `practice_attempt_words(word_id)`

Deleting a user cascades to that user’s attempts and word rows.

Drizzle definitions go in `lib/db/schema.ts` next to the other app tables. App queries use `getDb()`.

## Authorization

Reuse `lib/access.ts` and `lib/roles.ts`. Add helpers there; do not invent a second access layer.

| Helper                         | Job                                                                                                                           |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `requireExistingUserId`        | Target user exists. Used when admin adds or removes any learner.                                                              |
| `requireExistingStudentUserId` | Keep for teacher student add/remove.                                                                                          |
| `learnerInTeacherGroup`        | Same join as `studentInTeacherGroup`: teacher owns a group that contains this `student_user_id`. The member may be any role.  |
| `assertCanViewProgress`        | Self: allow. Admin: allow. Teacher: allow when `learnerInTeacherGroup`. Student viewing someone else: 403. Missing user: 404. |

`studentInTeacherGroup` can stay for avatar and category checks that still target role `student`. Progress review uses `learnerInTeacherGroup` so an admin or teacher learner is visible to the assigned teacher.

Write path: `user_id` always comes from the session. Ignore any user id in the body.

Every new `/api/*` handler uses `withApiRateLimit`, `requireSessionUser`, and the role/scope helper that matches the route. New pages use `requirePageSession` or `requirePageRole`. Progress pages stay behind the must-change-password gate.

## HTTP API

| Method / path                                               | Who                               | Behavior                                                                  |
| ----------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------- |
| `POST /api/progress/attempts`                               | Any signed-in role                | Save one completed round for the session user.                            |
| `GET /api/progress/me`                                      | Any signed-in role                | Own summary: attempts, passes, missed words.                              |
| `GET /api/progress/users/:userId`                           | Session + `assertCanViewProgress` | Same summary for that user.                                               |
| `GET /api/teacher/progress`                                 | Teacher                           | Rollup of groups this teacher owns, with member counts and last activity. |
| `GET /api/teacher/groups/:groupId/progress`                 | Teacher + `requireTeacherGroup`   | One group: each learner and that learner’s summary.                       |
| `POST /api/admin/groups/:groupId/students`                  | Admin                             | Add an existing user of any role as a learner. Body: `{ userId }`.        |
| `DELETE /api/admin/groups/:groupId/students/:studentUserId` | Admin                             | Remove membership. Stop requiring role `student`.                         |

Teacher student add/remove routes stay student-only.

### `POST /api/progress/attempts` body

```json
{
  "gameId": "word-match",
  "lessonId": "animals",
  "direction": "zh-to-en",
  "startedAt": 1760000000,
  "words": [
    { "wordId": "cat", "correct": true },
    { "wordId": "dog", "correct": false }
  ]
}
```

Server checks:

- `gameId`, `lessonId`, and `direction` are known values.
- `lessonId` resolves through `getStarterDeck`.
- `words` contains each deck `word_id` exactly once.
- `correct` is boolean.
- `correct_count`, `total_count`, and `passed` are computed on the server.
- `finished_at` is the server clock.
- `startedAt` is optional; if missing or invalid, store `finished_at`.

Starter games still grade on the client. The server trusts the boolean results after the checks above. Later authored lessons should grade on the server.

Response: `{ attemptId, correctCount, totalCount, passed }`.

### Progress summary payload

`GET /api/progress/me` and `GET /api/progress/users/:userId` return the same shape:

```json
{
  "user": { "id": "...", "name": "...", "email": "...", "role": "admin" },
  "lessons": [
    {
      "lessonId": "animals",
      "gameId": "word-match",
      "direction": "zh-to-en",
      "attemptCount": 3,
      "passCount": 1,
      "attemptsBeforeFirstPass": 2,
      "latestScore": { "correct": 9, "total": 10 },
      "latestPassed": false,
      "lastFinishedAt": 1760000100,
      "missedWords": [{ "wordId": "dog", "missCount": 2 }]
    }
  ]
}
```

`attemptsBeforeFirstPass` is `null` until the first pass. Empty `lessons` is a valid empty state.

Query helpers live in `lib/progress.ts` (write + validation) and the same module may also load summaries, so routes stay thin.

## Pages and UI

| Path                 | Gate                                 | Purpose                                                        |
| -------------------- | ------------------------------------ | -------------------------------------------------------------- |
| `/progress`          | `requirePageSession`                 | Own stats for any role                                         |
| `/progress/[userId]` | `requirePageSession` plus view check | Review another user; self redirects or shows the same own view |

Shared chrome: `AppShell`. Add a **Progress** nav link next to Apps when signed in and password change is complete. Keep the must-change home-href contract in `components/AppShell.tsx`.

Dashboards:

- Student, teacher, and admin: link to `/progress` for **own** stats.
- Teacher review is grouped:
  1. Rollup: every group the teacher owns (`Grade 5 A`, `Private lessons with J`, …), with learner count and latest activity.
  2. Dive into one group: learners in that group, including staff learners, each with a short stats line.
  3. Open one learner: `/progress/[userId]` for missed words, attempts, and passes.
- Admin: each user row, and each group member, gets a progress link. Admin can also open a group and see its learners.

Teacher pages for the rollup and group dive:

| Path                                 | Gate                                        | Purpose                |
| ------------------------------------ | ------------------------------------------- | ---------------------- |
| `/teacher/progress`                  | `requirePageRole("teacher")`                | Rollup of owned groups |
| `/teacher/groups/[groupId]/progress` | `requirePageRole("teacher")` plus ownership | Learners in that group |

Games:

- Word match posts when the round completes, then shows the saved score.
- Flash cards add Knew it / Missed it, post when every card is marked, then show pass or miss counts.

Every user-facing string goes in `translations/en/` and `translations/zh/`. Add a `progress` section, wire it in `translations/index.ts`, and add `"progress"` to `SECTIONS` in `tests/i18n.test.ts`. Game strings stay in `apps`. Dashboard link labels stay in `admin`, `teacher`, `student`, and `common`.

## Security notes

- Progress is private learner data. List endpoints return only the authorized user.
- Teachers see learners in groups they own, including staff learners. Teachers do not see users outside those groups. Group rollup and group dive-in APIs return only owned groups.
- Group lists stay scoped: teacher sees owned groups, learner sees own memberships, admin sees all groups. No extra private flag in this plan.
- Students read only their own progress.
- Admins may read any user, including the super admin’s learning stats. Super-admin ban/delete protection stays unchanged.
- Rate-limit every new API with `withApiRateLimit`.
- Banned users stay unauthenticated through `getSessionUser`.
- Must-change-password users cannot post attempts or open progress pages.

## Out of scope for this plan

- Teacher-authored word lists and D1 vocab tables
- Spaced repetition
- Per-question timers
- Public profiles
- Changing teacher account-creation powers
- Renaming `group_students` / `student_user_id`
- A group `private` flag or school-wide group directory
- PWA, OAuth, public signup

## Implementation steps

These steps landed. Parallel work is grouped in the next section.

1. Add `migrations/0007_progress.sql` and Drizzle tables for `practice_attempts` and `practice_attempt_words`.
2. Add access helpers: `requireExistingUserId`, `learnerInTeacherGroup`, `assertCanViewProgress`. Keep `requireExistingStudentUserId` for teacher student routes.
3. Add `lib/progress.ts`: validate a completed round against the starter deck, compute score and pass, insert attempt + word rows, load a user’s summary.
4. Unit-test validation, pass rules, and summary math in `tests/progress.test.ts`. Unit-test the new access helpers next to `tests/access.test.ts` or in the same file if that is where similar checks already live.
5. Add `POST /api/progress/attempts`, `GET /api/progress/me`, `GET /api/progress/users/:userId`, `GET /api/teacher/progress`, and `GET /api/teacher/groups/:groupId/progress`.
6. Add `POST /api/admin/groups/:groupId/students` so admin can add any existing user to an existing group. Relax admin membership delete so a staff learner can be removed.
7. Extend `tests/api-route-auth-contract.test.ts` for the new routes. Admin routes must use `requireRole(actor, "admin")`. Teacher progress routes must use `requireRole(teacher, "teacher")` and `requireTeacherGroup` on the group dive-in. Progress write/read-own routes must use `requireSessionUser` and must not trust a body user id. The user-progress GET must call `assertCanViewProgress`.
8. Add flash-card Knew it / Missed it marks and post a completed deck. Keep flip, direction, and shuffle.
9. Post a completed word-match round.
10. Add `/progress` and `/progress/[userId]`, AppShell link, and bilingual `progress` strings.
11. Add dashboard links for self progress. Teacher review rolls up by owned group, then dives into one group, then one learner. Admin review stays per user and per group member.
12. Update `docs/design.md`, `docs/architecture.md`, `docs/repo-map.md`, `README.md`, and `AGENTS.md` so shipped progress tracking matches the repo.
13. Run `npm run check`. Fix lint, format, typecheck, and tests.

## Parallel agent waves

Each slice lists **owns** (files that slice may edit) and **depends on**. Slices in the same wave may run together. A later wave starts only after the previous wave is merged into the working tree.

Do not let two slices edit the same file in one wave. Translation JSON files are split by section so UI slices can run together. `translations/index.ts` and `tests/i18n.test.ts` belong to the self-progress slice only.

### Wave 0 — foundation (one agent, serial)

Must land before any other slice. Schema and access helpers are shared.

**Slice F1 — schema, access, progress helpers**

- Owns: `migrations/0007_progress.sql`, `lib/db/schema.ts`, `lib/access.ts`, `lib/progress.ts`, `tests/progress.test.ts`, `tests/access.test.ts`, `tests/lib-access-source-contract.test.ts`
- Does: steps 1–4
- Returns: table list, helper names, and test results

### Wave 1 — APIs and membership (parallel)

Depends on Wave 0.

**Slice A1 — progress write and read APIs**

- Owns: `app/api/progress/attempts/route.ts`, `app/api/progress/me/route.ts`, `app/api/progress/users/[userId]/route.ts`, `app/api/teacher/progress/route.ts`, `app/api/teacher/groups/[groupId]/progress/route.ts`
- Does: step 5
- Uses: `lib/progress.ts`, `assertCanViewProgress`, `requireTeacherGroup`, `withApiRateLimit`, `requireSessionUser`
- Teacher progress routes must use `requireRole(teacher, "teacher")`
- Returns: route paths and auth helpers used

**Slice A2 — admin learner membership**

- Owns: `app/api/admin/groups/[groupId]/students/route.ts` (new POST), `app/api/admin/groups/[groupId]/students/[studentUserId]/route.ts`, `app/api/admin/groups/route.ts` (allow any existing user id on create if that path still checks student role)
- Does: step 6
- Uses: `requireExistingUserId`
- Leaves teacher student routes unchanged
- Returns: how admin adds a staff learner to an existing group

**Slice A3 — flash-card marking UI (no persist yet)**

- Owns: `components/FlashCardsGame.tsx`, `translations/en/apps.json`, `translations/zh/apps.json`
- Does: Knew it / Missed it and a completed-deck state. Do not POST yet; Wave 2 slice G1 wires save.
- Returns: how a round is marked complete

A3 may start in Wave 1 because it only changes game UI and `apps` strings. Word match UI stays untouched until Wave 2 so A3 keeps `apps.json` to itself.

### Wave 2 — persist games and review UI (parallel)

Depends on Wave 1 A1 (and A3 for flash cards).

**Slice G1 — save flash-card attempts**

- Owns: `components/FlashCardsGame.tsx`
- Does: step 8 POST on completed deck
- Depends on: A1, A3
- Returns: request body posted and error handling

**Slice G2 — save word-match attempts**

- Owns: `components/WordMatchGame.tsx`, and `apps` strings only if G1 is already done; otherwise add word-match save strings in a follow-up if `apps.json` is busy
- Preferred: run G2 **after** G1 if both need `translations/*/apps.json`. If G2 needs no new strings, it may run beside G1.
- Does: step 9
- Depends on: A1

**Slice U1 — self and shared progress pages**

- Owns: `app/progress/page.tsx`, `app/progress/[userId]/page.tsx`, `components/ProgressSummary.tsx`, `components/AppShell.tsx`, `translations/en/progress.json`, `translations/zh/progress.json`, `translations/en/common.json`, `translations/zh/common.json`, `translations/index.ts`, `tests/i18n.test.ts`, `tests/page-auth-source-contract.test.ts`
- Does: step 10
- Depends on: A1
- `/progress/[userId]` loads `GET /api/progress/users/:userId` and shows 403/404 without leaking another user’s stats
- Returns: paths and nav behavior, including must-change password

**Slice U2 — teacher group rollup and dive-in**

- Owns: `components/TeacherDashboard.tsx`, `app/teacher/progress/page.tsx`, `app/teacher/groups/[groupId]/progress/page.tsx`, `translations/en/teacher.json`, `translations/zh/teacher.json`
- Does: step 11 for teacher. Dashboard links to `/teacher/progress`. Rollup lists owned groups. Group page lists learners. Learner opens `/progress/[userId]`.
- Depends on: A1 teacher progress APIs, and the `/progress/[userId]` URL contract
- Can run beside U1 if the learner URL is already agreed

**Slice U3 — admin dashboard membership and review links**

- Owns: `components/AdminDashboard.tsx`, `translations/en/admin.json`, `translations/zh/admin.json`
- Does: admin UI to add any existing user to a group; progress links on users and members; self `/progress` link
- Depends on: A2, and the same URL contract as U2
- Can run beside U1 and U2

**Slice U4 — student dashboard self link**

- Owns: `components/StudentDashboard.tsx`, `translations/en/student.json`, `translations/zh/student.json`
- Does: link to `/progress`
- Can run beside U1–U3

If U2–U4 start before U1 lands, they only add links. They do not create the pages.

### Wave 3 — contracts, docs, full check (serial)

Depends on Waves 1 and 2.

**Slice C1 — auth contracts and docs**

- Owns: `tests/api-route-auth-contract.test.ts`, `docs/design.md`, `docs/architecture.md`, `docs/repo-map.md`, `docs/progress-tracking.md` (mark shipped pieces), `README.md`, `AGENTS.md`
- Does: steps 7 and 12
- Returns: files updated

**Slice C2 — verify**

- Owns: no product files unless a check fails
- Does: step 13, `npm run check`
- If UI changed, exercise `/apps/flash-cards`, `/apps/word-match`, `/progress`, teacher review of a student, and admin review of a staff learner
- Returns: command results and any remaining failure

### Wave diagram

```text
Wave 0   F1 schema + access + lib/progress
           │
Wave 1     ├── A1 progress APIs
           ├── A2 admin learner membership
           └── A3 flash-card marks (UI only)
           │
Wave 2     ├── G1 save flash cards     (after A1 + A3)
           ├── G2 save word match      (after A1; after G1 if apps.json strings needed)
           ├── U1 progress pages + nav + progress i18n
           ├── U2 teacher group rollup and dive-in
           ├── U3 admin membership UI + links
           └── U4 student self link
           │
Wave 3     C1 contracts + docs  →  C2 npm run check
```

### Suggested agent briefs

Each worker prompt should include: repo root `/home/deck/repos/monkeymywords`, vinext (do not install `next`), Drizzle `getDb()`, `withApiRateLimit`, zh+en strings, least change, and the owns list. Ask the worker to return files changed and how it verified.

Workers must not edit files outside their owns list.

## Done when

The feature is built when:

- A student, teacher, or admin can finish Animals flash cards or word match and see the attempt on `/progress`.
- Missed words, miss counts, attempt counts, and attempts before first pass are visible.
- Admin can add the super admin or a teacher to a group as a learner.
- A teacher who owns several groups sees a rollup of those groups, can open one group, and can open a learner in that group.
- That group’s teacher can open `/progress/[userId]` for the staff learner.
- A teacher cannot open progress for a user outside their groups.
- A student cannot open another user’s progress.
- `npm run check` passes.
- Design, architecture, repo-map, README, and AGENTS describe the shipped behavior.
