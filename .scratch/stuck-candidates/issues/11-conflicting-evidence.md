# 11: Screenshots and visual check of Conflicting Applications

Status: done
Blocked by: 10
Spec: .scratch/stuck-candidates/spec.md

**Why a person:** browsers can't start in the sandbox (retro item #1), so a Run can't take screenshots or check the layout. Do this on the host after Issue 10 is merged.

**Checklist:**

- [x] On `main` with Issue 10 merged, run `npm ci && npm test && npm run build`, then `npm run screenshots`. Commit the updated `docs/evidence/`, including `test-output.txt`.
- [x] Open `dist/stuck-candidates.html`, click **Try it with the sample file** and open Mike Torres. Check that "Check these first: lines disagree in the export" is at the top of the Candidates tab, with Rosa Lopez and Tara Reyes, and that it shows both Statuses and dates for each.
- [x] On the Email preview tab, check that the same section comes before the Stuck Candidates and shows Tara's "Offer Sent, 24 Nov 2026" and "New candidate, 30 Nov 2026". Save a screenshot as `docs/evidence/sample-conflicting-email.png`.
- [x] Check the Data Check page: Tara's entry says "We didn't choose between them. It's on Mike Torres's list to check."
- [x] Check the layout at 1440, 1280 and 768 px.
- [x] Collect the agent logs for Issue 10 (`scripts/collect-agent-logs.sh`) to attach to the reply to the Discovered Reviewer.

## Comments

**Done with Claude Code on the host (2026-12-13), session `fdfca396`.**

- Gate on `main` after Pull Request #9: 267 tests passed and the build was OK. After the fixes below: 268 tests, recorded in `docs/evidence/test-output.txt`, with the local repo path replaced by `<repo>`.
- `npm run screenshots` works on the host. `scripts/screenshots.ts` can now open a named Hiring Manager, and takes two new shots: `sample-conflicting.png` (Mike Torres's Candidates tab) and `sample-conflicting-email.png` (his email preview). The other shots were taken again too.
- Checked: Rosa Lopez (Plumber) and Tara Reyes are at the top of Mike Torres's tab and email, each with both Statuses, dates and lines. Both Data Check actions say "We didn't choose between them. It's on Mike Torres's list to check."
- **Fixed here, test-first** (new test in `src/app/App.test.tsx`):
  - The page's intro now uses the email's wording: "…We haven't guessed which is right. Please check them in Discovered."
  - "Line N" labels no longer break between "Line" and the number (`whitespace-nowrap`).
- **Not a bug:** the tab reads "Candidates (6)" while the sidebar says 8. The tab counts distinct Candidates (Issue 09), and Rosa Lopez and Lena Lee each have two Applications on the list.
- **Left for version 2:** at 768 px, the Next Action column of the Stuck table is cut off. This was already the case before Issue 10, and it is recorded in `retro-findings.md`. The new section looks fine at 768, 1280 and 1440 px.
- **Logs collected (2026-12-13):** ran `bash scripts/collect-agent-logs.sh` from inside the revision session (`fdfca396`), at the user's request, so that session's log runs up to the log collection and not past it. Copied 36 sessions, 7 Gate logs and 9 Pull Requests, Issue 10's Implementer, Review Session, PR body writer, Gate log and PR #9 among them.
