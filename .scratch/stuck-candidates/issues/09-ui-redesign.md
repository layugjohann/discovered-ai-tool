# 09: UI redesign: the workspace layout

Status: awaiting-merge
Blocked by: 06, 08
Spec: .scratch/stuck-candidates/spec.md
Prototype: branch `prototype/ui-variants` (variant A, plus pieces of B and C; run `npm run prototype` on that branch)
Decided in: the UI grilling session of 2026-12-12 (findings and decisions in `.scratch/stuck-candidates/ui-refinement-findings.md`)

**What to build:** Replace the single long page in `src/app/` with a master–detail workspace, so that one Stuck List is on screen at a time and the page stays usable on a 12,000-line Export. It must look like a finished product to the Discovered Reviewer while serving the Office Manager's weekly task. Read `GLOSSARY.md` and ADR-0001 first. Look at variant A on the prototype branch, but rewrite it properly. The prototype code has no tests or accessibility work and must not be copied as-is. Update the UI section of `spec.md` to describe the new layout and say so in the Pull Request summary.

**Constraints:** Tailwind only. No component library, no web fonts, no new runtime dependencies. Light theme, one accent colour (indigo), a simple "SC" mark. `npm run build` still produces a single `dist/stuck-candidates.html` that works from `file://` with no network calls.

**Layout:**

1. **Before a file is loaded:** a full-page start screen with a large drop zone, a headline explaining the tool, "Your file never leaves this computer", and a **Try it with the sample file** button that loads the bundled `docs/samples/sample_export.csv`. File problems (wrong file type, empty file, missing required column) are explained here. The missing-column message says "All N lines skipped (lines 2–N)".
2. **Header (file loaded):** the mark and title, the file name with a **Change file** button (back to the start screen), an **As of …** chip that opens a popover with the three current choices (newest Status Date, today, pick a date), and "Stays on this computer". A `stale-export` entry shows as a thin banner under the header.
3. **Headline sentence** above the content, as in variant C: "25 Applications are waiting on 2 Hiring Managers."
4. **Sidebar** (a navigation landmark; the current item is marked with `aria-current`):
   - **Hiring Managers**, each with initials, name and count. An amber dot shows when no email address is saved yet. A ✓ "Drafted" mark appears once that draft has been downloaded or copied (kept in memory only; reset when a new file is loaded).
   - **Needs you:** Unassigned List (count), and Data Check (count of kinds).
   - **Reference:** Rules (the current "Rules in use" table).
   - Below `md` width the sidebar becomes a select at the top.
5. **A Hiring Manager's page:** name and counts. The email address field sits next to **Copy email text** and **Download email draft** (primary). Below that, two tabs:
   - **Candidates:** a table of Candidate (name, email), Job and Status, Days Stuck, and Next Action. Days Stuck reads "11 days · Threshold 3". There is no severity badge, no "Overdue" or "Long overdue", and no progress bar. A Candidate with several jobs stays grouped. Undated Applications follow in a "Check these: no date recorded" section. Show 50, then "Show 50 more", with a footer: "Showing 50 of 2,577. The email names these 50 and counts the rest."
   - **Email preview:** To, Subject and the HTML draft in a `sandbox=""` iframe, exactly what `renderEmail` produces.
6. **Unassigned List page:** the current behaviour restyled. Grouped by job, with "Choose a Hiring Manager" per job and Undo. Assigned Applications move to that manager and the sidebar counts update.
7. **Data Check page:** a one-line tally of kinds with counts at the top (variant B). Then one collapsible group per kind. A group's heading shows the title, the count, and the combined lines as ranges ("lines 4–9, 22, …"). The group body shows each entry (message, "What we did", its lines as ranges), 20 at a time with "Show more". Fix the headings: blank Status gets its own heading for `missing-status`, and no heading uses "row". The 40-line cap is removed (ranges replace it).

**Wording:** "Line", never "row". Glossary terms are capitalised consistently. Nothing says "overdue", "limit" or "stale". The summary bar's "rows read" becomes "lines read".

**Code tidy-up (Review Session findings from Issue 05):** move the shared button styles out of `ManagerCard.tsx` into their own module. Replace the nested ternary for `asOfDate` in `App.tsx` with a small helper, and don't call `today()` on every render. Rename `a` in `byCandidate`.

**Tidy-up carried over from Issue 08's Review Session** (these touch `src/core` and the tests, which Issue 08 changed; do them after #7 is merged):

- One set-comparison helper: `sameLines` in `src/core/parse.ts` and `sameSet` in `src/test/dataCheckText.ts` do the same thing, and `nameLines`/`showLines` in columnEntries repeat one idea in two forms. Share them.
- Make the DataCheckEntry example comments in `src/core/types.ts` match the Spec's Contracts block word for word (the action example and the "UI shows these once" note on `rows`).
- In the email's "…and N more" line, order Statuses with equal counts with a locale-independent comparison (as `count()` does), so the draft is the same on every machine. Add a test with two tied Statuses.
- Teach `lineLists` in `src/test/dataCheckText.ts` the truncated form ("lines 2, 3, … and 5 more") so a message that repeats a long line list is caught. Add a test for it.
- Capitalise Candidate in the email draft ("This Candidate has", "These Candidates have", "No Candidates are overdue" reworded so it doesn't say "overdue", subject "Stuck Candidates for …"). Update the Spec's email example and the tests to match.

**Checklist:**

- [ ] Everything in the layout above.
- [ ] Every behaviour in `App.test.tsx` today still passes, rewritten against the new layout with role- and label-based queries: email addresses remembered after a reload, Assign and Undo, the three As-of Date choices, copy and download, the empty file and wrong file type messages, and the sample showing Dana Wu and Mike Torres.
- [ ] New tests: the sample button loads the sample. Selecting a manager in the sidebar shows only their list. "Show 50 more" pages through a list of more than 50. The Drafted ✓ mark appears after a download. Data Check groups expand and page.
- [ ] Keyboard accessible: sidebar, tabs, popover and Show more are all reachable. Readable at 1440px, 1280px and 768px.
- [ ] `noNetwork.test.ts` still passes, and the build stays a single file.
- [ ] **Evidence:** re-run `scripts/screenshots.ts`. `large.csv` now gets a **full-page** screenshot like the rest (remove the viewport-only exception and its comment). Add screenshots of the Email preview tab and the Data Check page for `missing-fields.csv`. Update the README where it describes the page. Also fix two README findings carried over from Issue 06: use "line", not "row", in the Office Manager section, and note that the GitHub Pages link works only once Pages is enabled.
- [ ] Every item in the Issue 08 tidy-up list above.
- [ ] Mark each finding in `ui-refinement-findings.md` as fixed, with this Pull Request's link.

## Comments

**Implementer note (2026-12-12): screenshots and the visual check still to do**

The screenshot script has been rewritten: every shot is full-page, including `large.png`, and it adds `sample-email-preview.png` and `missing-fields-data-check.png`. But it could not be run in the Implementer's sandbox. Chromium, Firefox and WebKit all fail to launch there (Chromium: `bootstrap_check_in … MachPortRendezvousServer: Permission denied`). So `docs/evidence/*.png` still show the old page, the two new PNGs don't exist yet, and nobody has looked at the layout at 1440, 1280 or 768 px. Before merging, run outside the sandbox:

    npm run build && npm run screenshots

Then commit the PNGs and look them over. Keyboard access is covered by tests in jsdom: arrow keys on the tabs, Escape and focus return on the As-of popover, and the drop zone opening the file chooser. Every other control is a native button, input or select. `docs/evidence/test-output.txt` and `release/stuck-candidates.html` were not regenerated either.

Usage: Implementer 128 input, 75,770 output, 165,035 cache creation, 7,494,734 cache read; Review Session 28 input, 9,812 output, 102,720 cache creation, 1,414,684 cache read.

**Review Session: Critical Findings not fixed**

- The Evidence checklist item is not done: docs/evidence/*.png still show the old page, sample-email-preview.png and missing-fields-data-check.png don't exist (but the README describes them), and test-output.txt and release/stuck-candidates.html were not regenerated. Nobody has checked the layout at 1440, 1280 or 768 px. Browsers can't launch in the sandbox, so run `npm run build && npm run screenshots` outside it before merging.

**Review Session: Non-critical Findings**

- src/app/format.ts `count` duplicates the `count` helper in src/core/email.ts.
- Tabs renders only the selected panel, so the unselected tab's aria-controls points at an id that isn't in the DOM.
- viewFromValue silently falls back to the Rules page for an unknown value, where it should never be reached or should fail loudly.
- ManagerPage sets id `${emailId}-title` on the h2, but nothing references it (dead id).
- ui-refinement-findings.md links to a GitHub PR search URL rather than the Pull Request's own link. Replace it once the PR exists.

**Fixed outside the sandbox (2026-12-12)**

- 936e142: the Undated sentence read "2 these Applications have"; fixed, with a test.
- dbbd1f0: `scripts/screenshots.ts` timed out opening Data Check groups (the locator shrinks as groups open) and caught chevrons mid-animation; fixed. Regenerated every screenshot (including the two new ones), `test-output.txt` and `release/stuck-candidates.html`. 236 tests pass. Checked at 1440 and 768 px: no page overflow, no page errors.
- Still open (non-critical): the Data Check group badge counts entries, not Applications; email addresses wrap mid-word in the table.

Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/8
