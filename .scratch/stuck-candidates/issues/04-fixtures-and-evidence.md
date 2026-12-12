# 04: Messy fixtures, 10k generator, end-to-end tests

Status: done
Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/4
Blocked by: 02, 03
Spec: .scratch/stuck-candidates/spec.md

**What to build:** CSV fixtures for every robustness case and end-to-end tests that run each one through `parseExport` then `evaluate` via `src/core/index.ts` only. These tests are the evidence that the tool copes with messy Exports. All data is fake (`example.com` emails). Fixtures live in `src/core/fixtures/`, tests in `src/core/e2e/`, and both run as part of `npm test`.

If a test here shows that 02 or 03 got something wrong, fix the code and say what was wrong in your summary. Don't weaken the test.

**Checklist:**

- [ ] `src/core/fixtures/README.md` lists every fixture, what it tests, and the expected result.
- [ ] Fixtures: `normal.csv` (every status and rule, two managers), `missing-fields.csv` (blank manager, date, email, status), `mixed-dates.csv` (all supported formats plus one unreadable date), `dmy-dates.csv`, `duplicates.csv` (exact copies, a conflict, one Candidate on three jobs), `reordered-extra-columns.csv` (shuffled, header case changed, extra "Source" and "Phone" columns), `missing-required-column.csv`, `empty.csv` (0 bytes), `header-only.csv`, `blank-lines.csv`, `quoted.csv` (commas and newlines in quotes, `\r\n`, BOM), `unknown-status.csv` ("Hired", "On Hold").
- [ ] `scripts/generate-large.ts` deterministically generates `large.csv` with 12,000 rows, mixed date formats and about 2% messiness. Do not commit `large.csv` (it is in `.gitignore`): a 1 MB fixture swamps every diff, Pull Request and review prompt. The test generates the rows in memory; `npm run generate:large` writes the file for anyone who wants to open it.
- [ ] For every fixture, with a fixed As-of Date: no throw, and the accounting invariant holds (every data line accounted for; outcomes sum to Applications).
- [ ] Per-fixture assertions on counts of stuck, undated and unassigned, and on which Data Check kinds appear.
- [ ] The 10k file parses and evaluates in under 2 seconds, and the test logs the time.
- [ ] Sample file with As-of Date `2026-11-30`: the expected Stuck List per manager and the Unassigned List are written as literals, **worked out by hand from the rules table**, with a comment showing the working for Tara Reyes, Lena Lee and Pia Lee.

**Checklist: fixes from the review of PRs #2 and #3** (test-first: add a test that fails, then fix the code)

- [ ] The `unknown-column` action says what was done once. Today, when a file has both an unknown column and rows with extra cells, it repeats itself ("We kept the values with each application… We kept the extra values with that application…").
- [ ] The `future-date` message writes the As-of Date like every other message ("30 Nov 2026"), not as `2026-11-30`.
- [ ] When conflicting rows are merged, the losing row's extra values are either kept or the Data Check says they were dropped. No message may claim values were kept when they were not.
- [ ] The `missing-email` action uses glossary words: "two different Candidates with the same name", not "people".
- [ ] An Assessment Score that can't be read is mentioned in the Data Check rather than silently becoming empty. There is no Data Check kind for it, so use the closest existing kind and say which one and why in your summary (do not add a kind to `types.ts`). If no existing kind fits honestly, leave the code as it is and raise it as a Spec disagreement instead.

## Comments

Usage: Implementer 10 input, 1,972 output, 23,311 cache creation, 127,722 cache read; Review Session 18 input, 6,911 output, 62,156 cache creation, 529,091 cache read.

**Review Session: Non-critical Findings**

- When a losing conflicting row has an unreadable Assessment Score, the unknown-column action says 'We left that score blank' while the Application carries the winning row's score (e.g. 85); the conflicting-rows entry does not mention the score difference. Literally true of that line but could mislead.
- `npm run generate:large` runs `node scripts/generate-large.ts`, which relies on Node's built-in type stripping (Node >= 22.18). No `engines` field or README note says so.
- Older than this branch: the conflicting-rows action names `winner.lastLine` as the line kept, but the values come from `winner.rows[0]`. Rows in one variant differ only by case, spacing or date format, so this is cosmetic.
- reordered-extra-columns.csv uses a lowercase 'phone' heading while the Issue names the extra column 'Phone'; apparently deliberate to show header case changing, and the README matches the fixture.

**Gate passed**: every command exited 0 (log: `.sandcastle/logs/gate-04-2026-12-11T12-34-11-907Z.log`).

Usage: Body writer 2 input, 1,604 output, 42,287 cache creation, 12,003 cache read.

**Pull Request opened**: https://github.com/layugjohann/discovered-ai-tool/pull/4

**Marked done by hand (2026-12-12):** Pull Request #4 was merged on 2026-12-11; the Run could not detect it because the local branch had been deleted.
