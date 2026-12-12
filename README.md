# Stuck Candidates

> **Draft** for the human to rewrite before submission.

Every Monday, this page turns your Discovered export into one ready-to-send email for each Hiring Manager. Each email lists the candidates who have been waiting too long, why, and what to do next.

## For the Office Manager

### Three steps

1. **Open the link** (https://layugjohann.github.io/discovered-ai-tool/; it works only once GitHub Pages is switched on for the repository), **or double-click `stuck-candidates.html`** on your computer. Download it once from [`release/stuck-candidates.html`](release/stuck-candidates.html) (click **Download raw file**).
2. **Drag in your Monday export** (the CSV file from Discovered) onto the box that says "Drop your Discovered Export (.csv) here". You can also click the box to choose the file, or click **Try it with the sample file** to see how it works first.
3. **Download each manager's email and send it.** The Hiring Managers are listed down the left. Click a name to see their Stuck List, then click **Download email draft**, open the file, check it and press Send. A ✓ **Drafted** mark appears next to each manager you have done, so you can see who is left. The **Email preview** tab shows the email before you download it.

   - **Outlook** opens the file as a new email ready to send.
   - **Apple Mail** opens it as a received message, so you can't send it from there. Click **Copy email text** instead and paste it into a new email.

Your file never leaves your computer. Nothing is uploaded, and the page works without the internet.

### What "stuck" means

A Candidate is Stuck when they have been at the same step for longer than that step allows. Days are counted from the date in your file up to the newest date in your file. You can change that date with the **As of …** button at the top of the page (newest date in your file, today, or a date you pick). Each Candidate shows the days waited next to the step's Threshold, e.g. "11 days · Threshold 3".

| Step in Discovered | Stuck after | What the email says to do |
|---|---|---|
| New candidate | 7 days | Review the application and send the assessment |
| Send Assessment | 7 days | Check the assessment was sent; resend or nudge the candidate |
| Assessment Completed | **3 days** | Call the candidate |
| Interview Requested | **3 days** | Call them to book an interview time |
| Interview Scheduled | 7 days | Record the interview outcome: offer or reject |
| Offer Sent | 7 days | Follow up on the offer |
| Rejected | never | Nothing |

The page shows these rules under **Rules** in the left-hand list.

Candidates at a step that needs action but **with no date** are listed separately under "Check these: no date recorded". We can't tell how long they have waited, so please check them yourself.

### What the Data Check tells you

Exports are often messy. The page never quietly drops a Candidate. Instead, **Data Check** in the left-hand list shows every problem it found, grouped by kind, with what it did about each one and which lines of your file they are on (as ranges, e.g. "lines 4–9, 22"). Click a group to open it. For example:

- the same line appearing twice (kept once)
- two different lines for the same Candidate and job (kept the newest one)
- a missing or unreadable date
- a step name the page doesn't recognise (shown, never counted as stuck)
- a column it hasn't seen before (ignored, but kept)
- no Hiring Manager on a line
- an Export that looks out of date: its newest date is more than a week before the date you are counting to (a yellow banner under the header also warns you)

If the file is empty, or is missing a column the page needs (name, job or step), the page tells you so right under the drop box, including which lines were skipped.

### Setting each manager's email address

Each manager's page has an **Email address** box next to the email buttons. Type their address once. This browser remembers it next week, and the downloaded email is addressed to them. An amber dot next to the manager's name in the left-hand list shows who still has no address.

### Jobs with no Hiring Manager

Candidates who need action but have no Hiring Manager in your file appear under **Unassigned List** in the left-hand list, grouped by job. Type a manager's name in **Choose a Hiring Manager** and click **Assign**. Those candidates move onto that manager's list, and this browser remembers the choice for future weeks. Click **Undo** to take it back.

### Big files

Each manager's page shows 50 Candidates at a time; click **Show 50 more** for the next 50. The email names the 50 longest-waiting and counts the rest by step, so it stays short enough to read.

### Privacy

- Everything happens inside your web browser. Your file is never sent anywhere.
- Email addresses and job assignments are saved only in this browser on this computer. Another computer, or another browser, starts empty.
- Nothing is emailed for you. You review and send each email yourself.

## For developers and reviewers

### Commands

Needs Node 22.22 or later (the scripts run TypeScript directly with `node`, and the UI tests use jsdom, which needs 22.22).

```sh
npm ci                 # install dependencies
npm test               # run every test once (includes the 10,000-line timing)
npm run build          # typecheck and build dist/stuck-candidates.html
npm run dev            # dev server with live reload
npm run generate:large # write src/core/fixtures/large.csv (12,000 lines; not committed)
npm run screenshots    # needs a build first and `npx playwright install chromium` once
```

`npm run build` logs `dist/index.html`; a small plugin in `vite.config.ts` then renames it to `dist/stuck-candidates.html`. Open that file straight from disk; no server needed. A built copy is committed at `release/stuck-candidates.html`, and `.github/workflows/pages.yml` publishes `dist/` to GitHub Pages on every push to `main`. Pages has to be switched on in the repository settings first; until then the link above does not work.

### Evidence

- `docs/evidence/test-output.txt`: full `npm test` output and timings for a clean `npm ci`, `npm test` and `npm run build`.
- `docs/evidence/*.png`: full-page screenshots of the page after loading the sample and each messy fixture (including the 12,000-line `large.csv`), taken by `npm run screenshots` (`scripts/screenshots.ts`). `sample-email-preview.png` shows the Email preview tab, and `missing-fields-data-check.png` the Data Check page with every group open.

### Project layout

```
profiles/default.json   the Customer Profile: column names, Statuses, Thresholds, Next Action wording
src/core/               pure TypeScript rules: parse the Export, evaluate, render emails (no React, no DOM, no clock)
  index.ts              the only entry point the UI uses
  types.ts              the contracts (Application, Report, DataCheckEntry, ...)
  fixtures/             messy CSVs used by the tests
  e2e/                  end-to-end tests over the sample and every fixture, including the accounting check
src/app/                the React page
scripts/                large-file generator and screenshot script
docs/                   definition of done, ADRs, the sample Export, evidence
GLOSSARY.md             the words used in code, tests and on the page
release/                a committed build for download
```

### The Customer Profile

Everything customer-specific lives in [`profiles/default.json`](profiles/default.json): which column headings mean what, which Statuses are open or closed, each Threshold, and the reason and Next Action wording. There are no status names, thresholds or column names in the code. To serve another customer, write a new profile; the core and the Data Check stay the same.

See [`docs/definition-of-done.md`](docs/definition-of-done.md) for the rules and open questions, and [`docs/adr/0001-browser-only-no-server.md`](docs/adr/0001-browser-only-no-server.md) for why it runs in the browser only.
