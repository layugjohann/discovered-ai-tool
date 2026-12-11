# 02: Parse and normalize the Export, with the Data Check

Status: awaiting-merge
Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/2
Blocked by: 01
Spec: .scratch/stuck-candidates/spec.md

**What to build:** `parseExport(csvText, profile): ParseResult` in `src/core/parse.ts` (helpers under `src/core/parse/` as you like: columns, dates, dedupe). It turns a messy Export into Applications plus plain-English Data Check entries, following the Spec's Behaviour section. Work test-first. Do not change `src/core/types.ts`; if the Spec's contract is wrong, say so instead.

**Checklist:**

- [ ] The sample `docs/samples/sample_export.csv` parses: a test pins the number of Applications and the set of Data Check kinds.
- [ ] Columns are matched by alias in any order, ignoring case, spacing and punctuation. Unknown columns are kept in `extra` and reported once as `unknown-column`.
- [ ] A missing required column gives one `missing-required-column` entry whose `rows` lists every data line, and no Applications.
- [ ] `''`, whitespace only, and header only each give `empty-file` and never throw.
- [ ] A BOM, `\r\n` line endings, and quoted fields with commas and newlines are handled.
- [ ] Blank rows are dropped and reported as `blank-row` with their line numbers.
- [ ] Dates: `YYYY-MM-DD`, `D Mon YYYY`, `D Month YYYY`, and slash dates with the per-file order rule from the Spec, including `date-order-assumed`. In the sample, `11/30/2026` proves MDY.
- [ ] A blank date gives `missing-status-date`; an unreadable date gives `statusDate: null` plus `unreadable-date`.
- [ ] Exact duplicate rows are merged (`duplicate-row`). Hana Lee in the sample is one.
- [ ] Conflicting rows for one Application keep the newest Status Date (undated loses to dated; ties go to the later line), and `conflicting-rows` names the candidate, job, both statuses and what was kept. Tara Reyes and Rosa Lopez (Plumber) in the sample are tested.
- [ ] The same Candidate on several jobs stays as separate Applications, reported once as `multiple-jobs`.
- [ ] A missing email falls back to the name for `candidateKey`, with a `missing-email` entry.
- [ ] `sourceRows` and entry `rows` are 1-based CSV line numbers (header = 1), correct even with quoted multi-line fields.
- [ ] When several columns match the same field (e.g. both "Status Date" and "Date"), the one whose alias comes first in the profile wins; the others are kept in `extra` and reported in the Data Check.
- [ ] A row with more cells than there are headings keeps the extra values in `extra` under keys that cannot clash with a real (or blank) heading, and the lines are named in the Data Check (`unknown-column`).
- [ ] `src/core/boundary.test.ts` checks every file under `src/core/`, including subfolders such as `src/core/parse/`, and ignores comments. It fails on `Date.now()`, on `new Date()` with no argument, and on importing React, the DOM or `src/app/` by `import` or `require`.
- [ ] Accounting test on the sample and on a missing-required-column file: every data line appears in exactly one of an Application's `sourceRows`, a `blank-row` entry, or the `missing-required-column` entry.
- [ ] Every Data Check message reads as plain English for a non-technical office manager: no "null", "parse", "row index". Example: "2 rows were exact copies of each other (lines 5 and 47). We kept one."

## Comments

Usage: Implementer 40 input, 38,486 output, 67,942 cache creation, 1,124,435 cache read; Review Session 22 input, 12,691 output, 55,132 cache creation, 609,823 cache read.

**Review Session: Non-critical Findings**

- boundary.test.ts says 'never reads the clock' but only checks Date.now, not argument-less new Date() (also banned by the Must Rule), and does not check require() imports.
- Extra cells beyond the header go into extra as 'Column N' without a Data Check mention, and that key can collide with a blank-header 'Column N' key.
- conflicting-rows action names the winning variant's lastLine, while missing-status-date/unreadable-date use kept.line (its first line); harmless but inconsistent.
- An unreadable date on a row that lost a conflict gets no unreadable-date entry; it is only described inside the conflicting-rows message.
- parseExport is long; the Data Check entry builders (missing-email, multiple-jobs, date entries) could be split into their own functions.

**Review Session: Spec disagreement (not acted on)**

- When a required column is missing, the Spec requires 'no Applications', but the accounting invariant requires every data line to be in an Application's sourceRows or a blank-row entry; both cannot hold. The code reports a file-level missing-required-column entry with rows: [], so nothing is dropped silently, but the invariant as written fails for that case.

**Spec disagreement resolved (2026-12-11)**

- Spec and checklist updated: the `missing-required-column` entry lists every data line in `rows`, and the accounting invariant now counts that entry. Also added: extra cells beyond the headings are reported, and the boundary test covers `new Date()` and `require`. Branch rebased onto `main` (now includes the coding standards).

Usage: Implementer 26 input, 9,490 output, 38,566 cache creation, 506,356 cache read; Review Session 14 input, 7,667 output, 51,291 cache creation, 362,380 cache read.

**Review Session: Non-critical Findings**

- The missing-email action says 'two different people with the same name'; the glossary avoids 'person' for Candidate.
- When a row loses a conflict, its extra and unknown-column values are dropped, but the unknown-column action still says the extra values were kept with that application.
- parseExport is long; the builders for the date-order, missing-email, multiple-jobs and date entries could be split into their own functions.
- An unreadable value in the score column becomes assessmentScore null with no Data Check mention (no Spec kind exists for it).
- dataRowCount counts records, not physical lines; continuation lines of quoted multi-line cells are in no sourceRows. The Spec's 'data line' is ambiguous here.

**Gate passed**: every command exited 0 (log: `.sandcastle/logs/gate-02-2026-12-11T11-50-39-056Z.log`).

Usage: Body writer 2 input, 1,558 output, 40,103 cache creation, 12,003 cache read.

**Pull Request opened**: https://github.com/layugjohann/discovered-ai-tool/pull/2
