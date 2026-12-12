# Submission: working notes for Issue 07

These are facts and an outline to write from. They aren't the write-up itself: Issue 07 says the README, the note and the email must be in your own voice. Every claim below has a commit, a Pull Request or a log to back it up.

## 1. What goes where

| Deliverable the exercise asks for | Where it is | State |
|---|---|---|
| The result: repo + README that says how to run it | repo root, `README.md` | README is an agent draft: **rewrite the Office Manager section** |
| Definition of "done" + customer questions | `docs/definition-of-done.md` | Written before building. Add a dated "Changed since" section (see 4) |
| Evidence: tests, screenshots, recording | `docs/evidence/` (test output, 8 screenshots) | Screen recording still to do |
| Raw, unedited agent logs | `agent-logs/` from `bash scripts/collect-agent-logs.sh` | Run it **last**, after your final session ends |
| Half-page note: what next, what's reusable | `docs/next-and-reuse.md` | Agent draft: **rewrite** (see 5) |
| Revision after feedback | later | n/a |

## 2. How the work was split and directed (for "Agent fluency")

- **Plan in a human session, build in unattended Runs.**
  - **Planning:** one interactive session (`0a68e5c6`) grilled the brief into `GLOSSARY.md`, ADR-0001, the Spec and Issues 01 to 07, each with a checklist.
  - **Building:** sandcastle-pro ran each Issue through an Implementer, a separate Review Session that sees only the diff and the Issue, a Gate (`npm ci`, typecheck, tests, build) and a Pull Request.
  - **Results:** 28 sandcastle sessions, 7 merged Pull Requests, 6 Gate logs.
- **Contracts first so Issues could be stacked.** Issue 01 fixed the types and function signatures (`parseExport`, `evaluate`, `renderEmail`). That let 02 and 03 be built on top of each other while their Pull Requests were still open.
- **Parallel work:**
  - The UI grilling session (`78e128b6`) ran subagents to build three UI variants side by side, then picked A's layout with pieces of B and C.
  - The review session used subagents for code review.
  - Runs themselves are sequential.

  Be honest that most implementation ran one Issue at a time. Explain why: each Issue's contracts depended on the last.
- **The human stays the gate.** Every Pull Request was reviewed against the logs, combined locally, and run end to end on the sample with hand-checked counts before merging. Agent-written prose (README, note) is marked DRAFT for you to rewrite.

## 3. What I caught that the agents didn't (for "catching its mistakes")

**Spec and contract problems the Runs surfaced, and how they were resolved**

1. **Issues 02 and 03 stopped at `needs-info`.** The Spec contradicted itself in two places:
   - the "every line accounted for" rule had no place for a file with a missing required column;
   - "RFC 5322" email drafts would need Date/From headers, which an unsent draft shouldn't have.

   I fixed the Spec, rebased both branches and re-ran them (9017a73).
2. **Tara Reyes is in the sample twice.** She is "Offer Sent" on 24 Nov and then "New candidate" on 30 Nov. The newest date wins, so a candidate with an open offer would show as a new application. This became customer question 1, and it is still open.

**Bugs found in review that the Review Session passed (folded into Issue 04 as a checklist, 0dc8d66)**

3. Several Data Check messages were wrong:
   - the unknown-column action repeated itself;
   - the future-date message used an ISO date;
   - a conflict's losing line had its extra columns dropped while the message said they were kept;
   - "people" was used instead of "Candidates";
   - an unreadable Assessment Score wasn't reported.

**Process failures and how they were handled**

4. **A 1.16 MB test fixture was committed.** The review prompt's diff went over 1 MiB, which crashed the Run twice and left Issue 04 stuck at "in-progress".
   - **Diagnosis:** this is a sandcastle-pro buffer bug.
   - **Fix:** stop committing `large.csv`. The test now generates its rows in memory, which cut the diff from 1.16 MB to 59 KB (0310909).
5. **An Implementer said the build writes the wrong file name.** It claimed `npm run build` writes `dist/index.html`. I checked: a plugin renames the file afterwards. I added a note to Issue 06 so no later Run would "fix" it.
6. **Stacking problems.** PR #3 claimed to be stacked on #2 but didn't contain #2's commits, and a later Issue was stacked on an already-merged branch. I verified the combined merge locally: 112 tests passed. These are logged as sandcastle-pro bugs.
7. **A wrong merge was avoided.** `land-done` was rejected on push because local `main` was behind. Its working copy was stale and would have reverted a newer Issue 04 line, so I discarded it and rebased instead.

**Found by driving the real page in a browser, which agents in the sandbox could not do**

8. **First UI check (headless Chrome, every fixture).**
   - **Too long a page:** the 12,000-line file made a page about 780,000 px tall, and a full-page screenshot crashed Chrome.
   - **An invented badge:** the agent made up a "Long overdue" rule that isn't in the Spec. It also looked inconsistent: 11 days was "Long overdue" but 12 days was only "Overdue".
   - **Repeated line numbers.**
   - **A heading that didn't match its entry.**
   - **"Row" used on the page,** although it's a glossary word to avoid.

   These led to a UI grilling session and Issues 08 and 09.
9. **Missing evidence on Issues 06 and 09.** Both reached `ready-for-human` with no screenshots, because browsers can't start in the agent sandbox. Running the screenshot script myself turned up:
   - a bug in the script that no agent had ever run: it timed out opening Data Check groups;
   - a grammar bug on the page, "how long **2 these** Applications have been waiting". I fixed it test-first (936e142, dbbd1f0).

## 4. Suggested "Changed since" for the definition of done (date it)

- **Email drafts are capped.** A draft names the 50 longest-waiting Stuck Applications and counts the rest by Status, plus up to 50 Undated ones. This came from the 12,000-line file: a 2,577-item email isn't useful.
- **A blank Status has its own Data Check kind,** separate from an unknown Status.
- **"Line" replaces "row"** everywhere on the page.
- **The page shows one Hiring Manager's list at a time.** Each list pages 50 at a time.
- **A file with a missing required column** is reported as one entry that lists every line skipped. This makes the "every line accounted for" rule hold even then.
- **The 9 questions are still open.** Record whether Discovered replied.

## 5. Points for the next-and-reuse rewrite

The draft has the right three reuse points (Customer Profile, the pure core, the Data Check), and I checked the main claim: no Status names, Thresholds or column names appear in non-test code. Things it doesn't say, which you could:

- **The Data Check doubles as onboarding.** Running a new customer's first export through it shows exactly which columns and Statuses their Profile needs. That's the setup step for the other 200 customers.
- **The biggest risk is in the data, not the code.** If the export only covers new applicants (question 2), long-stuck candidates silently disappear from it. Getting the answer matters more than any feature.
- **A re-application looks like a new candidate** (Tara Reyes), and someone needs to decide what should happen.
- **What next for this customer:**
  - the API instead of CSV (reopens ADR-0001);
  - manager emails from the export;
  - week-over-week "still stuck" escalation.

## 6. Still to do for Issue 07

1. **Merge the Issue 09 Pull Request,** then `git pull` and `land-done`.
2. **Rewrite the README and `docs/next-and-reuse.md`,** then remove the DRAFT banners.
3. **Add the "Changed since" section** to the definition of done.
4. **Record the screen recording:**
   - the sample;
   - `missing-fields.csv`;
   - `empty.csv`;
   - `large.csv`;
   - then open one `.eml` in Outlook.
5. **Publish:** make the repo public, turn on GitHub Pages, and test the live link in a private window.
6. **End your last Claude Code session,** run `bash scripts/collect-agent-logs.sh`, then commit `agent-logs/` and push.
   - About 32 MB; the largest file is about 11 MB, under GitHub's 100 MB limit.
   - The logs contain your GitHub email and your home folder path. There are no tokens: I checked for the real OAuth token and for common key formats.
7. **Reply to the exercise email** with the links.
