# Retro: Issues 01–09 and their agent sessions

_Written 2026-12-12. To be done in version 2 of the project._

Sources: the 9 Issue files and their Run comments, the 6 gate logs in `.sandcastle/logs/`, `.sandcastle/CODING_STANDARDS.md`, `sandcastle-pro.config.json`, and the tool calls of every Implementer and Review Session (33 sessions). Ordered by severity.

## 1. Browsers can't start in the sandbox (Information access)

**What happened:** Issues 06 and 09 reached review without their screenshot evidence. Chromium fails in the sandbox with `bootstrap_check_in … Permission denied`. In each Issue the Implementer tried Chromium, then Firefox, then WebKit, about 8 calls each time. The Issue 06 Reviewer tried again. Three problems only showed up once things ran outside the sandbox:

- the "2 these Applications have" text bug;
- the screenshot script timing out on the Data Check groups;
- nobody having checked the layout at 1440, 1280 or 768 px.

**Fix, pick one:**

- Let the sandbox allow the Mach-port lookups the browser needs, if sandcastle-pro's `"sandbox"` setting supports it.
- Add `npm run screenshots` to the Gate, if the Gate runs on the host. The gate logs suggest it does; confirm first.
- Put screenshot and visual-check items in their own `ready-for-human` Issue.

Found later, in Issue 11 (2026-12-13), the first check at 768 px: the Stuck table's Next Action column is cut off at that width (the table overflows its box). This comes from the Issue 09 layout.

Whichever you pick, also add one line to `docs/agents/sandcastle-pro-issues.md`: browsers don't launch in a Run, so screenshot items are left to the human.

## 2. Stacking on a merged branch let a bad Gate pass (tool config)

**What happened:** `"stack": "run"` built Issue 08 on `issue/04-fixtures-and-evidence`, which had already been merged and deleted. The Gate passed only because that old base had no UI. `gh pr create` then failed, and the compile error only appeared once `main` was merged in by hand.

**Related:** the Run failed to spot that Issues 04 and 08 were merged, so both were marked done by hand. For 04, the local branch had been deleted. For 08, the Issue file on `main` differed from the branch.

**Fix:** PRs are merged between Runs, so use `"stack": true` or `false` instead of `"run"`.

## 3. No checks run on pull requests (Automated checks)

**What happened:** `.github/workflows/pages.yml` only runs on push to `main`. PRs #7 and #8 were both fixed by hand outside a Run, and nothing checked them before merge.

**Fix:** add a `pull_request:` job that runs `npm ci && npm test && npm run build`, the same commands as the Gate. The repo also has no linter; see #6.

## 4. Glossary "avoid" words are checked by hand (Coding standards → test)

**What happened:** reviews flagged these words in 02 ("person"), 06 ("row") and 08 (lowercase "candidate"). In Issue 09 the Implementer and the Reviewer each ran the same grep by hand: `overdue|limit|stale|rows?`.

**Why a test works:** every term in `GLOSSARY.md` has an `_Avoid_:` line, so a test can read the list from there.

**Fix:** write a test that reads those lines and scans the text in `src/app/*.tsx` and the message strings in core. Start with words that are never right: row, record, stale, overdue, limit, invalid, applicant, person. Leave out the ones that depend on context, like "candidate" when the job matters. The Writing rule in the coding standards then becomes a mechanical check.

## 5. Gaps in the boundary checks (Automated checks)

- **Node types:** `tsconfig.json` loads Node types for all of `src`, so core could import `node:fs` and still typecheck. This was raised in Issue 01's review and never fixed. `src/core/boundary.test.ts` doesn't ban `node:` imports either. Fix it with a separate tsconfig for core, or one more regex in that test.
- **Network test:** `src/app/noNetwork.test.ts` only looks at files directly in `src/app`, not subfolders. That's the same bug that was fixed in the boundary test after Issue 01.
- **Imports through `index.ts`:** the rule "`src/app/` imports core only through `src/core/index.ts`" has no check. Nothing breaks it today; one assertion in the boundary test would keep it that way.

## 6. The same review findings keep coming back (Coding standards)

- **Long functions:** "X is one long function" was flagged 5 times (02 twice, 03 twice, 05) and nobody acted on it. Either make it a check (ESLint `max-lines-per-function`) or tell the Reviewer to stop reporting it.
- **Duplicate helpers:** `sameLines`/`sameSet` (Issue 08) and `count` (Issue 09). If these should be fixed, add a judgement rule to `CODING_STANDARDS.md`: look for an existing helper before writing a new one.
- **Vite config warning:** the `__dirname` warning in `vite.config.ts` has been in every gate log since Issue 01. That config's `rename-output` plugin also hard-codes `dist`, so the Issue 09 Reviewer's `vite build --outDir $TMPDIR/dist` crashed with `PLUGIN_ERROR`. Fix both by using `import.meta.dirname` and the configured `outDir`.

## 7. Wasted runs and oversized Issues (Tool economy)

- **Issue 04 ran three times:** session `ec16dc31` did the work. Sessions `39b41092` and `0c495262` found it already committed, re-ran the full Gate, and stopped. This looks like a sandcastle-pro problem: it should notice that a branch is already finished before starting an Implementer.
- **Issue 09 was the most expensive:** its Implementer used 7.5M cache-read tokens, against 0.1–1.7M for every other Issue. It replaced the whole UI, fixed three items left over from Issue 08's review, and edited the Spec and README. Issue 04 also included the fixes from the review of PRs #2 and #3.
- **Fix:** write smaller Issues, and put leftover review fixes in their own Issue.

## 8. Two docs describe the Issue format (Navigation)

**What happened:** `CLAUDE.md` points to `docs/agents/issue-tracker.md`, which is generic and includes a wayfinder section. The real format for Runs (statuses, `Stacked on:`, Comments) is in `docs/agents/sandcastle-pro-issues.md`, and nothing points to it. The Issue 09 Implementer read `issue-tracker.md` to work out how to write its comment.

**Fix:** point the `CLAUDE.md` line at `sandcastle-pro-issues.md`, or merge the two files.

## Not covered

The two grilling sessions (`0a68e5c6`, `78e128b6`) were planning, not implementation, and were not reviewed closely.
