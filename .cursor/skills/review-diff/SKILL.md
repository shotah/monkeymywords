---
name: review-diff
description: Dump and review every working-tree diff, then edit the files that fail the checklist. Use when reviewing local changes, uncommitted work, a self-review before finishing, or when the user asks to inspect diffs.
---

# Review working-tree diffs

## Dump the diffs

From the repo root:

```bash
npm run review:diff
```

Optional path filters:

```bash
npm run review:diff -- app components lib
```

Read the whole dump: status, staged, unstaged, and untracked. Do not review from memory of the edits.

## Judge each changed file

Mark a finding only when the dump shows it.

1. **Scope** — The change belongs to the requested task. Unrelated files stay out.
2. **Security** — Auth, roles, groups, avatars, and progress still go through existing helpers. No secrets in source.
3. **Stack** — Stay on vinext, D1, and R2. Do not add `next`.
4. **Reuse** — Extend the existing object or helper. Do not add a parallel type or one-off copy.
5. **i18n** — Every new user-facing string has `zh` and `en`.
6. **UI** — Theme tokens, contrast, labels, and bilingual copy still hold.
7. **Tests** — Behavior changes have coverage. Contracts still match new routes and helpers.
8. **Docs** — `docs/repo-map.md` and the matching design doc stay true when the public surface changed.

## Edit

- Fix the file that owns the problem. Do not paper over it in a caller.
- Keep the edit as small as the finding.
- After edits, run `npm run review:diff` again, then `npm run check`.
- Report remaining findings with file paths. Do not claim a clean review if the second dump still shows them.

## Do not

- Commit, push, or change branches.
- Print or copy `.dev.vars` or other secrets.
- Treat a passing dump as a substitute for `npm run check`.
