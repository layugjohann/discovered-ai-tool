# Stuck Candidates

Drop in your Monday export from Discovered and get one email per Hiring Manager, listing the candidates who have waited too long, why, and what to do next.

**Open it here:** https://layugjohann.github.io/discovered-ai-tool/

## For the Office Manager

### How to use it

1. **Open the page.** Use the link above. If you'd rather keep a copy on your computer, download [`release/stuck-candidates.html`](release/stuck-candidates.html) (click **Download raw file**) and double-click it. It works offline.
2. **Drop in your export.** Drag the CSV file from Discovered onto the box, or click the box to pick it. Not ready yet? Click **Try it with the sample file**.
3. **Send each manager their list.** The Hiring Managers are listed on the left. Click a name, check their list, then click **Download email draft** and send it. A ✓ **Drafted** mark shows who you've done. The **Email preview** tab shows the email before you download it.

Opening the downloaded email:

- **Outlook** opens it as a new email, ready to send.
- **Apple Mail** opens it as a received message, which you can't send. Click **Copy email text** instead and paste it into a new email.

Your file stays on your computer. Nothing is uploaded.

### When is a candidate "stuck"?

When they've been at the same step longer than that step allows:

| Step in Discovered | Stuck after | What the email says to do |
|---|---|---|
| New candidate | 7 days | Review the application and send the assessment |
| Send Assessment | 7 days | Check the assessment was sent; resend or nudge the candidate |
| Assessment Completed | **3 days** | Call the candidate |
| Interview Requested | **3 days** | Call them to book an interview time |
| Interview Scheduled | 7 days | Record the interview outcome: offer or reject |
| Offer Sent | 7 days | Follow up on the offer |
| Rejected | never | Nothing |

The two 3-day steps are the cases you told us about: finished the assessment but nobody called, and invited to interview but never booked. Everything else uses your "more than a week".

Days are counted up to the newest date in your file. To count up to today or another date, use the **As of …** button at the top. Each candidate shows how long they've waited next to the limit, for example "11 days · Threshold 3". The same rules are under **Rules** on the left.

If a candidate has **no date** in the file, we can't tell how long they've waited. They're listed separately under "Check these: no date recorded", so you can look at them yourself.

### Problems in your file

Exports are messy, and the page never quietly drops anyone. **Data Check** on the left lists every problem it found, what it did about it, and which lines of your file it's on. For example:

- the same line twice (kept once)
- two different lines for the same candidate and job (kept the newest)
- a missing or unreadable date
- a step name it doesn't know (shown, but never counted as stuck)
- a column it hasn't seen before (ignored)
- no Hiring Manager on a line
- an export that looks old (a yellow banner warns you too)

If the file is empty, or is missing a column the page needs (name, job or step), the page tells you straight away.

### Managers' email addresses

Type each manager's address once, in the **Email address** box on their page. This browser remembers it for next week. An amber dot on the left shows who still has no address.

### Jobs with no Hiring Manager

Candidates who need action but have no manager are under **Unassigned List** on the left, grouped by job. Type a manager's name in **Choose a Hiring Manager** and click **Assign**; those candidates move to that manager's list. This browser remembers the choice. **Undo** takes it back.

### Big files

Each list shows 50 candidates at a time; click **Show 50 more** for the rest. The email names the 50 who have waited longest and counts the others, so it stays short enough to read.

### Privacy

- Everything happens in your browser. Your file is never sent anywhere.
- Email addresses and job assignments are saved only in this browser, on this computer.
- Nothing is sent for you. You check and send each email yourself.

## For reviewers

### What to look at

- [`docs/definition-of-done.md`](docs/definition-of-done.md): what "done" and "stuck" mean, written before I built anything, with my questions for the customer.
- [`docs/next-and-reuse.md`](docs/next-and-reuse.md): what I'd build next, and what carries over to other customers.
- [`docs/evidence/`](docs/evidence/): test output and screenshots of the page with the sample and each messy test file, including a 12,000-line export.
- [`agent-logs/`](agent-logs/): the raw, unedited agent sessions. `INDEX.md` says which session is which.
- [`.scratch/stuck-candidates/retro-findings.md`](.scratch/stuck-candidates/retro-findings.md): my retro of the agent workflow after Issues 01–09: what went wrong in the agent setup, and what I'd fix for version 2.

### Run it from source

You need Node 22.22 or later.

```sh
npm ci           # install
npm test         # run all the tests, including the 10,000+ line timing check
npm run build    # build dist/stuck-candidates.html
```

Then open `dist/stuck-candidates.html` in a browser. No server needed. On my machine, all three commands take under 10 seconds once packages are downloaded.

Other commands:

```sh
npm run dev            # dev server with live reload
npm run generate:large # write the 12,000-line test file (not committed)
npm run screenshots    # retake the screenshots (needs a build and `npx playwright install chromium` once)
```

The build writes `dist/index.html`, and a small plugin in `vite.config.ts` renames it to `stuck-candidates.html`. Every push to `main` rebuilds the page and publishes it to GitHub Pages.

### How it's built

```
profiles/default.json   the customer's settings: columns, steps, time limits, next-action wording
src/core/               the rules: read the export, find who's stuck, write the emails (no UI)
  fixtures/             messy test files
  e2e/                  end-to-end tests, including "every line is accounted for"
src/app/                the page (React)
scripts/                large-file generator, screenshots, log collection
docs/                   definition of done, decisions (ADRs), the sample export, evidence
GLOSSARY.md             the words used in the code, the tests and on the page
release/                a built copy to download
```

Everything specific to this customer is in [`profiles/default.json`](profiles/default.json). No step names, time limits or column names are in the code. Another customer is a new settings file, not new code.

It runs only in the browser, with no server, so candidate data never leaves the Office Manager's computer. [`docs/adr/0001-browser-only-no-server.md`](docs/adr/0001-browser-only-no-server.md) explains why.
