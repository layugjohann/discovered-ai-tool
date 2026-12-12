# UI refinement: findings to grill

Input for the UI grilling session before Issue 07. Every item below was actually seen, either in the UI check of `main` on 2026-12-12 (built from 59a1911 and driven in headless Chrome), in the evidence screenshots in `docs/evidence/`, or in a Review Session comment. All nine findings are now fixed: the core parts by Pull Request #7 (Issue 08), the rest by [Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign). Each finding below says where.

## Must fix

1. **Big files make a page nobody can use.**
   - **What happens:** with `large.csv` (12,000 rows), every manager card lists every stuck candidate, so the page shows 9,432 items and is about 780,000 px tall.
   - **Side effect:** a full-page screenshot crashed Chrome. That's why `docs/evidence/large.png` is screen-sized only.
   - **The email:** Dana Wu's draft has 2,577 items, which is too long to be useful.
   - **Source:** the UI check.

   **Status:** Fixed. The page shows one Stuck List at a time, 50 Applications per table with "Show 50 more", and `scripts/screenshots.ts` now takes `large.png` full-page ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)). The email cap came in Pull Request #7 (Issue 08).

2. **The "Long overdue" badge uses a made-up rule.**
   - **The rule:** "Long overdue" means at least twice the Threshold. The agent wrote this into the UI; it isn't in the Spec.
   - **Why it looks wrong:** Omar Patel at 11 days (Threshold 3) is "Long overdue", while Carla Garcia at 12 days (Threshold 7) is only "Overdue".
   - **Edge case:** with a Threshold of 0, every stuck item would be "Long overdue".
   - **Source:** the UI check and the Issue 05 Review Session.

   **Status:** Fixed. No badge: Days Stuck reads "11 days · Threshold 3" ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)).

## Should refine

3. **The Data Check on big files is a wall.**
   - It shows "problems found 104" for `large.csv`.
   - `DataCheckPanel` shows at most 40 line numbers per entry, then "and N more". The agent chose that cap and nobody has confirmed it.
   - **Source:** the UI check and the Issue 05 Review Session.

   **Status:** Fixed. The Data Check page has a one-line tally, then one collapsible group per kind with line ranges, 20 entries at a time; the 40-line cap is gone ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)).

4. **The missing-required-column message doesn't say which lines were skipped.**
   - The alert shows only the message and what to do, not the entry's line numbers (every data line).
   - **Source:** the UI check and the Issue 05 Review Session.

   **Status:** Fixed. The start screen says "All N lines skipped (lines 2–N)." ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)).

5. **The page repeats line numbers.**
   - The "No Status Date" entry says "(lines 3 and 6)" in the sentence, then "Lines 3, 6" again underneath.
   - **Source:** `docs/evidence/missing-fields.png`.

   **Status:** Fixed. Messages no longer repeat their own lines (Pull Request #7, Issue 08); the page shows each entry's lines once, as ranges ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)).

6. **A heading doesn't match its entry.**
   - "Statuses we don't know" is the heading above "1 application has no Status". A blank Status isn't an unknown one.
   - **Source:** `docs/evidence/missing-fields.png`.

   **Status:** Fixed. Blank Status is its own kind, `missing-status` (Pull Request #7), with its own heading, "No Status" ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)).

7. **The page breaks the glossary.**
   - It uses "row" ("rows read", "Every row of your file…"), which `GLOSSARY.md` lists as a word to avoid. It also mixes "application" and "Applications".
   - The Issue 06 Review Session flagged the same "row" problem in the README.
   - **Source:** the screenshots and the Issue 06 Review Session.

   **Status:** Fixed. The page says "line" everywhere ("lines read", "Every line of your file…"), capitalises glossary terms, and the README's Office Manager section no longer says "row" ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)). Core messages were fixed in Pull Request #7.

## Code tidy-up (not visible to the Office Manager)

8. `buttonClass` is exported from `ManagerCard.tsx` and imported by `UnassignedCard.tsx`. The shared styling belongs in its own module. *(Source: the Issue 05 Review Session.)*

   **Status:** Fixed. Button styles live in `src/app/buttons.ts` ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)).

9. A few small readability fixes. *(Source: the Issue 05 Review Session.)*
   - In `App.tsx`, `asOfDate` comes from a nested ternary, and `today()` is called on every render. A small helper would read more clearly.
   - In `StuckItems`, the Application variable is a single letter, `a`, in `byCandidate`.

   **Status:** Fixed. `resolveAsOf` in `src/app/asOf.ts` replaces the ternary; `today()` is read only when a file loads or "Today" is chosen; the variable is gone from `byCandidate` ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)).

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
| 1 | Big files make an unusable page; email has 2,577 items | One Stuck List on screen at a time; 50 shown, then "Show 50 more". Email names the 50 longest waits and counts the rest by Status; Undated listed separately, also capped at 50. Glossary's Stuck List updated. | 08 (email), 09 (page) ([PR #7](https://github.com/layugjohann/discovered-ai-tool/pull/7), [Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |
| 2 | Invented "Long overdue" badge | Removed. Show facts only: "11 days · Threshold 3". ("Overdue" was also a glossary-avoided word.) | 09 ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |
| 3 | Data Check wall, unconfirmed 40-line cap | One collapsible group per kind with a count and line ranges ("4–9, 22"); entries shown 20 at a time. Cap removed. | 09 ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |
| 4 | Missing-column alert lacks lines | "All N lines skipped (lines 2–N)". | 09 ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |
| 5 | Line numbers repeated | Messages drop line lists that only restate the entry's own lines; meaningful ones ("kept … from line 7") stay. | 08 ([PR #7](https://github.com/layugjohann/discovered-ai-tool/pull/7)) |
| 6 | Blank Status under "Statuses we don't know" | New Data Check kind `missing-status` (contract change). | 08, 09 ([PR #7](https://github.com/layugjohann/discovered-ai-tool/pull/7), [Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |
| 7 | "Row" and inconsistent capitalisation | "Line" everywhere (new glossary term **Line**); glossary terms capitalised consistently. | 08 (core messages), 09 (UI) ([PR #7](https://github.com/layugjohann/discovered-ai-tool/pull/7), [Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |
| 8 | `buttonClass` shared from `ManagerCard.tsx` | Own module. | 09 ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |
| 9 | Nested ternary, `today()` per render, variable `a` | Small helper; renamed. | 09 ([Issue 09's Pull Request](https://github.com/layugjohann/discovered-ai-tool/pulls?q=is%3Apr+head%3Aissue%2F09-ui-redesign)) |

Also decided: a start screen with a **Try it with the sample file** button; As-of Date controls in a header popover; an automatic in-memory ✓ "Drafted" mark per manager (no "Download all"); a sandboxed Email preview tab; Rules in the sidebar; the sidebar becomes a select on narrow screens; Tailwind only, no new dependencies, single-file build kept; a full-page `large.png` once the page is capped.
