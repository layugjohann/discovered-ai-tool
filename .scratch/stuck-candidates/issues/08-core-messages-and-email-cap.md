# 08: Data Check messages, blank Status, and the email cap

Status: ready-for-agent
Blocked by: none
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
