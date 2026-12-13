# 10: Conflicting Applications: flag lines that disagree instead of choosing one

Status: done
Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/9
Blocked by: none
Spec: .scratch/stuck-candidates/spec.md
Decided in: the revision grilling session of 2026-12-13, after the Discovered Reviewer's feedback (`.scratch/stuck-candidates/feedback.md`)

**Why:** The tool keeps Tara Reyes's "New candidate" line (30 Nov) over her "Offer Sent" line (24 Nov) for the same HVAC Technician job. It notes the conflict only on the Data Check page, so Mike Torres's email never mentions a possible open offer. A forgotten offer is the costliest stuck candidate. The tool must stop deciding quietly: when lines for one Application disagree, the Hiring Manager's list and email flag it to check, showing every line's Status and Status Date, and a test on the sample proves it.

**What to build:** The **Conflicting Application**, end to end (core, email, UI). Work test-first. Read `GLOSSARY.md` first: **Conflicting Application** is a new term, and **Stuck List** and **Unassigned List** have changed. The Spec is already updated. Read the Behaviour bullets "Conflicting Applications" and "Email: Conflicting Applications first", the Contracts block, and the UI section. Implement what they say.

This Issue **changes contracts**: `StatusRule.ifConflicting`, `Application.conflictingLines`, the new `ConflictingLine` and `ConflictItem`, the `conflicting` Outcome, `StuckList.conflicting` and `Report.unassigned.conflicting`. Say so in the Pull Request summary. `src/core/types.ts` must match the Spec's Contracts block exactly.

**Checklist:**

- [ ] **Parse:** lines for one Application that disagree on Status or Status Date give `conflictingLines`. These are sorted oldest Status Date first, then undated, with ties broken by the first line number, and exact copies share one entry. No line is chosen. Lines that differ only in other columns keep today's behaviour. A Closed Status line next to an open one, and an undated line next to a dated one, are both Conflicting Applications.
- [ ] **Evaluate:** a Conflicting Application gets the `conflicting` outcome before any other rule. It goes on the `conflicting` list of every distinct Hiring Manager named on its lines, otherwise `jobManagerOverrides` applies, otherwise it goes on the Unassigned List. A manager whose only Applications are Conflicting still gets a `StuckList`. `sum(outcomes) === applications.length` still holds.
- [ ] **Next Action:** "Check the current Status in Discovered." followed by the `ifConflicting` sentences of the lines' Statuses. Add `"ifConflicting": "If an offer is out, follow up on it."` to Offer Sent in `profiles/default.json`. No Status name in code.
- [ ] **Data Check:** the `conflicting-rows` action for a Conflicting Application reads "We didn't choose between them. It's on Mike Torres's list to check." The variants are: two managers ("…on Mike Torres's and Dana Wu's lists to check.") and no manager ("…on the Unassigned List to check."). The manager names must reflect `jobManagerOverrides`. The "values … were not kept" sentence appears only when extra-column values really were dropped.
- [ ] **Email (`renderEmail`):** the "Check these first: lines disagree in the export" section comes first, worded and laid out exactly as in the Spec, capped at 50 with a "…and N more Conflicting Applications to check." line. It also covers the intro when nothing is Stuck. Text, HTML and `.eml` agree.
- [ ] **UI:** on a Hiring Manager's Candidates tab, the Conflicting Applications come first under the same heading. They are also listed on the Unassigned List page. The sidebar counts and the one-line summary include them ("N to check: lines disagree"). Copy rules as before: "Line", never "row"; capitalised glossary terms; no "overdue", "limit" or "stale".
- [ ] **Sample test (`src/core/e2e/sample.test.ts`), the proof the reviewer asked for.** Rewrite the Tara Reyes working in the header comment by hand, add Rosa Lopez, and assert, with As-of Date 30 Nov 2026:
  - Mike Torres's `conflicting` list is exactly: Rosa Lopez, Plumber, with Interview Scheduled 2026-11-17 (line 6) and New candidate 2026-11-28 (line 48), Next Action "Check the current Status in Discovered."; then Tara Reyes, HVAC Technician, with Offer Sent 2026-11-24 (line 25) and New candidate 2026-11-30 (line 24), Next Action "Check the current Status in Discovered. If an offer is out, follow up on it."
  - Mike Torres's rendered email **text** contains "Offer Sent, 24 Nov 2026 (line 25)" and "New candidate, 30 Nov 2026 (line 24)" under Tara Reyes, and its "Check these first" section comes before the first Stuck item.
  - `outcomes` is `{ stuck: 20, undated: 5, 'on-track': 13, closed: 4, 'unknown-status': 0, conflicting: 2 }`. The Stuck and Undated lists are unchanged.
  - Hana Lee's exact copies (lines 5 and 47) are not a Conflicting Application.
- [ ] **Other tests:** a core unit test where the two lines name Mike Torres and Dana Wu, so the Application is on both lists and the action names both managers. A test with no Hiring Manager on any line, so it lands on the Unassigned List. A Closed-vs-open case. An undated-vs-dated case. Dates in different formats that are the same day, which is not a conflict. The cap at 50 in the email.
- [ ] **Fixtures:** rework `duplicates.csv`'s expectations by hand: Bram Cole (lines 5–6) is now a Conflicting Application on Dana Wu's list. Update `src/core/fixtures/README.md` and every e2e test that changes. The accounting test still passes on every fixture.
- [ ] Do **not** regenerate `docs/evidence/` screenshots: browsers don't start in the sandbox. Issue 11 does that on the host.

## Comments

Usage: Implementer 72 input, 49,915 output, 155,244 cache creation, 3,993,085 cache read; Review Session 18 input, 8,224 output, 76,657 cache creation, 675,258 cache read.

**Review Session: Non-critical Findings**

- evaluate's withPlace edits the conflicting-rows action parse already wrote: it strips the "It's on … to check." sentence with a regex and puts in a new one. It would be cleaner to have evaluate build that sentence, rather than parse writing it first.
- Duplicated helpers: conflicts.ts redefines normalize (same as evaluate.ts), and the "line 25" / "lines 5 and 47" label is written separately in ConflictsTable.tsx (lineLabel) and email.ts (describeLine).

**Gate passed**: every command exited 0 (log: `.sandcastle/logs/gate-10-2026-12-13T13-37-54-545Z.log`).

Usage: Body writer 2 input, 1,601 output, 63,903 cache creation, 12,015 cache read.

**Pull Request opened**: https://github.com/layugjohann/discovered-ai-tool/pull/9

**Marked done by hand (2026-12-13):** Pull Request #9 was merged into `main`.
