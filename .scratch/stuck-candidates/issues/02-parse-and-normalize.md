# 02: Parse and normalize the Export, with the Data Check

Status: ready-for-agent
Blocked by: 01
Spec: .scratch/stuck-candidates/spec.md

**What to build:** `parseExport(csvText, profile): ParseResult` in `src/core/parse.ts` (helpers under `src/core/parse/` as you like: columns, dates, dedupe). It turns a messy Export into Applications plus plain-English Data Check entries, following the Spec's Behaviour section. Work test-first. Do not change `src/core/types.ts`; if the Spec's contract is wrong, say so instead.

**Checklist:**

- [ ] The sample `docs/samples/sample_export.csv` parses: a test pins the number of Applications and the set of Data Check kinds.
- [ ] Columns are matched by alias in any order, ignoring case, spacing and punctuation. Unknown columns are kept in `extra` and reported once as `unknown-column`.
- [ ] A missing required column gives `missing-required-column` and no Applications.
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
- [ ] `src/core/boundary.test.ts` checks every file under `src/core/`, including subfolders such as `src/core/parse/`, and ignores comments.
- [ ] Accounting test on the sample: every data line appears in exactly one Application's `sourceRows` or one `blank-row` entry.
- [ ] Every Data Check message reads as plain English for a non-technical office manager: no "null", "parse", "row index". Example: "2 rows were exact copies of each other (lines 5 and 47). We kept one."
