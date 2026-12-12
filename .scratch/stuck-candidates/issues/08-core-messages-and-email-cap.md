# 08: Data Check messages, blank Status, and the email cap

Status: done
Blocked by: none
Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/7
Spec: .scratch/stuck-candidates/spec.md
Decided in: the UI grilling session of 2026-12-12 (findings and decisions in `.scratch/stuck-candidates/ui-refinement-findings.md`)

**What to build:** Core changes the UI redesign (Issue 09) builds on. Work test-first. Read `GLOSSARY.md` first: **Line** is a new term, and **Stuck List** has changed. Do not touch `src/app/` except where a type change forces a compile fix.

This Issue **changes two contracts** (`DataCheckKind` and what `renderEmail` puts in a draft). Say so in the Pull Request summary, and update `spec.md` to match: the Contracts block, the Behaviour section, and the email rule below.

**Checklist:**

- [ ] **New Data Check kind `missing-status`.** An Application whose Status is blank gets a `missing-status` entry, not `unknown-status`. Its outcome stays `unknown-status` (never Stuck, never dropped). The accounting invariant still holds. `missing-fields.csv` covers it.
- [ ] **Messages don't repeat their own lines.** When a message or action only restates the entry's own `rows` (e.g. "2 rows were exact copies of each other (lines 5 and 47).", "(lines 3 and 6)"), drop the line list; the UI shows `rows` once. Keep line numbers that carry meaning beyond `rows`, such as "We kept 'Offer Sent' from line 7" in `conflicting-rows`.
- [ ] **"Line", not "row", in every message and action** the Office Manager reads (e.g. "2 lines were exact copies of each other.", "more values than the file has column names"). Capitalise glossary terms consistently (Application, Status, Status Date, Hiring Manager).
- [ ] **Email cap in `renderEmail`.** The draft names the 50 longest-waiting Stuck Applications (existing order: Days Stuck desc, then name). If there are more, one line follows: "…and 2,527 more Stuck Applications: 912 Interview Scheduled, 688 Send Assessment, …", Statuses ordered by count, largest first. Then the "Check these: no date recorded" section lists Undated Applications in full, capped separately at 50 with the same kind of "and N more" line. No "ask for the full list" sentence. Text, HTML and `.eml` agree. `StuckList` itself is unchanged: the cap is only in the draft.
- [ ] Tests: `missing-status` on `missing-fields.csv`; no message repeats its own `rows`; no Office-Manager-facing string contains "row"; a 60-item list renders 50 names plus the counted remainder; Undated items over 50 are capped the same way; a list of exactly 50 has no "more" line; the `large.csv` e2e test still passes in under 2 seconds.

## Comments

Usage: Implementer 42 input, 22,184 output, 87,657 cache creation, 1,499,827 cache read; Review Session 16 input, 5,030 output, 47,171 cache creation, 382,817 cache read.

**Review Session: Non-critical Findings**

- Duplicated logic: `sameLines` in src/core/parse.ts and `sameSet` in src/test/dataCheckText.ts do the same set comparison. `nameLines`/`showLines` in columnEntries also repeat one idea in two forms. These could share one helper.
- The example comments for DataCheckEntry differ between src/core/types.ts (action example 'Kept the newest line'; rows comment without the 'UI shows these once' note) and the Spec's Contracts block ('We kept one.', plus the new rows note). The coding standards say types.ts matches the Spec's contracts.
- In the email cap's 'more' line, Statuses with equal counts are ordered by `localeCompare` with no locale given, so the order of tied Statuses can depend on the machine's locale. That is a small nondeterminism in a draft that is otherwise locale-independent; `count()` deliberately avoids locale.
- `lineLists` in src/test/dataCheckText.ts does not understand `lineList`'s truncated form ('lines 2, 3, … and 5 more'). It would capture only part of a list of more than 20 lines, so a message that repeats a long `rows` list would not be caught by the test.
- The email body still writes the glossary term in lower case ('This candidate has', 'These candidates have', 'No candidates are overdue', subject 'Stuck candidates for …'). The Issue's capitalisation item names Data Check messages and actions only, so this is a consistency note, not a contradiction.

**Gate passed**: every command exited 0 (log: `.sandcastle/logs/gate-08-2026-12-12T13-41-44-456Z.log`).

Usage: Body writer 2 input, 1,614 output, 34,031 cache creation, 12,015 cache read.

**Could not publish the Pull Request**

```
`gh pr create` failed: pull request create failed: GraphQL: Head sha can't be blank, Base sha can't be blank, No commits between issue/04-fixtures-and-evidence and issue/08-core-messages-and-email-cap, Base ref must be a branch (createPullRequest)
```

**Fixed by hand (2026-12-12):** the Run stacked this branch on `issue/04-fixtures-and-evidence`, which was already merged and deleted on GitHub, so `gh pr create` failed. Its Gate also passed only because that old base had no UI. `main` was merged into the branch, `DataCheckPanel.tsx` got a `missing-status` heading (the compile fix this Issue allows), the Gate passed again (209 tests, build OK), and Pull Request #7 was opened against `main`.

**Marked done by hand (2026-12-12):** Pull Request #7 was merged; the Run could not detect it because this file on `main` differs from the branch tip.
