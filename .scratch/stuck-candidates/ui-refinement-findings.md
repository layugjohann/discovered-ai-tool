# UI refinement: findings to grill

Input for the UI grilling session before Issue 07. Every item below was actually seen, either in the UI check of `main` on 2026-12-12 (built from 59a1911 and driven in headless Chrome), in the evidence screenshots in `docs/evidence/`, or in a Review Session comment. Nothing here has been fixed yet.

## Must fix

1. **Big files make a page nobody can use.**
   - **What happens:** with `large.csv` (12,000 rows), every manager card lists every stuck candidate, so the page shows 9,432 items and is about 780,000 px tall.
   - **Side effect:** a full-page screenshot crashed Chrome. That's why `docs/evidence/large.png` is screen-sized only.
   - **The email:** Dana Wu's draft has 2,577 items, which is too long to be useful.
   - **Source:** the UI check.

2. **The "Long overdue" badge uses a made-up rule.**
   - **The rule:** "Long overdue" means at least twice the Threshold. The agent wrote this into the UI; it isn't in the Spec.
   - **Why it looks wrong:** Omar Patel at 11 days (Threshold 3) is "Long overdue", while Carla Garcia at 12 days (Threshold 7) is only "Overdue".
   - **Edge case:** with a Threshold of 0, every stuck item would be "Long overdue".
   - **Source:** the UI check and the Issue 05 Review Session.

## Should refine

3. **The Data Check on big files is a wall.**
   - It shows "problems found 104" for `large.csv`.
   - `DataCheckPanel` shows at most 40 line numbers per entry, then "and N more". The agent chose that cap and nobody has confirmed it.
   - **Source:** the UI check and the Issue 05 Review Session.

4. **The missing-required-column message doesn't say which lines were skipped.**
   - The alert shows only the message and what to do, not the entry's line numbers (every data line).
   - **Source:** the UI check and the Issue 05 Review Session.

5. **The page repeats line numbers.**
   - The "No Status Date" entry says "(lines 3 and 6)" in the sentence, then "Lines 3, 6" again underneath.
   - **Source:** `docs/evidence/missing-fields.png`.

6. **A heading doesn't match its entry.**
   - "Statuses we don't know" is the heading above "1 application has no Status". A blank Status isn't an unknown one.
   - **Source:** `docs/evidence/missing-fields.png`.

7. **The page breaks the glossary.**
   - It uses "row" ("rows read", "Every row of your file…"), which `GLOSSARY.md` lists as a word to avoid. It also mixes "application" and "Applications".
   - The Issue 06 Review Session flagged the same "row" problem in the README.
   - **Source:** the screenshots and the Issue 06 Review Session.

## Code tidy-up (not visible to the Office Manager)

8. `buttonClass` is exported from `ManagerCard.tsx` and imported by `UnassignedCard.tsx`. The shared styling belongs in its own module. *(Source: the Issue 05 Review Session.)*

9. A few small readability fixes. *(Source: the Issue 05 Review Session.)*
   - In `App.tsx`, `asOfDate` comes from a nested ternary, and `today()` is called on every render. A small helper would read more clearly.
   - In `StuckItems`, the Application variable is a single letter, `a`, in `byCandidate`.

## Checked and working (no change needed)

- **Every fixture loads** with no page errors, console errors or network requests.
- **The sample counts match a hand count.**
- **Manager emails** are remembered after a reload.
- **The `.eml` download** has the right headers: `X-Unsent: 1`, `To:` only when an email address is set, and multipart/alternative.
- **Copy email text** works.
- **Assign and Undo** work for unassigned jobs, and the choice survives a reload.
- **The As-of Date options** work: newest date, today, and a picked date.
- **The Data Check and Rules panels** open.

## Decisions (UI grilling session, 2026-12-12)

The UI is designed for the **Office Manager's** weekly task; the **Discovered Reviewer** judges how professional it is through that task. Three variants were prototyped on branch `prototype/ui-variants`. Variant A's master–detail layout won, with B's one-line Data Check tally and C's headline sentence.

| # | Finding | Decision | Fixed in |
|---|---|---|---|
| 1 | Big files make an unusable page; email has 2,577 items | One Stuck List on screen at a time; 50 shown, then "Show 50 more". Email names the 50 longest waits and counts the rest by Status; Undated listed separately, also capped at 50. Glossary's Stuck List updated. | 08 (email), 09 (page) |
| 2 | Invented "Long overdue" badge | Removed. Show facts only: "11 days · Threshold 3". ("Overdue" was also a glossary-avoided word.) | 09 |
| 3 | Data Check wall, unconfirmed 40-line cap | One collapsible group per kind with a count and line ranges ("4–9, 22"); entries shown 20 at a time. Cap removed. | 09 |
| 4 | Missing-column alert lacks lines | "All N lines skipped (lines 2–N)". | 09 |
| 5 | Line numbers repeated | Messages drop line lists that only restate the entry's own lines; meaningful ones ("kept … from line 7") stay. | 08 |
| 6 | Blank Status under "Statuses we don't know" | New Data Check kind `missing-status` (contract change). | 08, 09 |
| 7 | "Row" and inconsistent capitalisation | "Line" everywhere (new glossary term **Line**); glossary terms capitalised consistently. | 08 (core messages), 09 (UI) |
| 8 | `buttonClass` shared from `ManagerCard.tsx` | Own module. | 09 |
| 9 | Nested ternary, `today()` per render, variable `a` | Small helper; renamed. | 09 |

Also decided: a start screen with a **Try it with the sample file** button; As-of Date controls in a header popover; an automatic in-memory ✓ "Drafted" mark per manager (no "Download all"); a sandboxed Email preview tab; Rules in the sidebar; the sidebar becomes a select on narrow screens; Tailwind only, no new dependencies, single-file build kept; a full-page `large.png` once the page is capped.
