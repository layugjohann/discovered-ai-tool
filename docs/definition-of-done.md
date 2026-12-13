# Definition of "done" (written before building)

_Written 2026-12-11, before any code. Terms are defined in [GLOSSARY.md](../GLOSSARY.md)._

## The real problem

The Office Manager spends two hours every Monday turning an Export into per-Hiring-Manager lists. The job isn't "find stuck rows". It's **making sure no candidate gets forgotten, and getting each Hiring Manager a list they'll act on.** So the tool has to be trustworthy (it never silently drops someone) and the output has to be ready to send (the right person, a reason, a next action).

## What "Stuck" means

An Application is **Stuck** when it has stayed in an open Status for longer than that Status's Threshold, counted up to the As-of Date:

| Status | Threshold | Next Action |
|---|---|---|
| New candidate | 7 days | Review the application and send the assessment |
| Send Assessment | 7 days | Check the assessment was sent; resend or nudge the candidate |
| Assessment Completed | **3 days** | Call the candidate |
| Interview Requested | **3 days** | Call them to book an interview time |
| Interview Scheduled | 7 days | Record the interview outcome: offer or reject |
| Offer Sent | 7 days | Follow up on the offer |
| Rejected | never (Closed Status) | — |

The two cases the customer named ("finished the assessment, nobody called" and "invited to interview, never booked") get a shorter Threshold. Everything else uses the customer's own "more than a week". Each Application gets one reason and one Next Action.

## Done means

1. The Office Manager opens one page, drops in the Export, and gets **one email draft per Hiring Manager**. Each draft lists that manager's Stuck Applications with the reason, Days Stuck and Next Action, and is ready to send.
2. **Every row is accounted for.** Each one ends up in a Stuck List, the Unassigned List, the Data Check, or the "not stuck" count. A test checks this.
3. Messy input is handled and **explained in plain English** in the Data Check: no Hiring Manager, no Status Date, mixed date formats, duplicate rows, the same Candidate on several jobs, columns in a different order or unseen columns, an empty file, and 10,000+ rows.
4. It runs with no install (a link or a double-clicked HTML file), and reviewers can build it from source in under 10 minutes.
5. Candidate data never leaves the Office Manager's computer.

## Assumptions (pending answers from the Discovered Reviewer)

- ~~When rows for the same Application conflict, the newest Status Date wins and the conflict goes into the Data Check.~~ Replaced on 13 Dec: see below.
- Slash dates are month/day unless the file proves otherwise.
- The As-of Date defaults to the newest Status Date in the Export.
- Hiring Manager emails are entered once by the Office Manager and remembered in the browser.

## Questions for the customer / Discovered Reviewer (sent 2026-12-11)

1. Is the Export one row per Application (current Status only), or a log of status changes? (Tara Reyes appears as Offer Sent on 24 Nov, then New candidate on 30 Nov.)
2. What does the Export cover? The sample runs 10 to 30 Nov, not one week. If only new applicants are included, long-stuck candidates drop out.
3. Does "Send Assessment" mean *we still need to send it* or *sent, waiting on the candidate*?
4. Is the Status Date when the Status changed, or the date of the event (for example, the interview date)?
5. Should the two named cases use a shorter Threshold than a week? (We assume 3 days.)
6. Can the Export include Hiring Manager emails, or should the Office Manager keep a list?
7. Who manages Electrician roles? Every Electrician row has no Hiring Manager.
8. Are there other Closed Statuses (Hired, Withdrawn) not seen in the sample?
9. When Assessment Score and Status disagree, which should be trusted?

## Changed since (12 Dec 2026)

Everything above is as I wrote it before building. Here's what changed once I saw the tool working:

- **Emails have a cap.** On the 12,000-line test file, one manager had 2,577 stuck candidates, and nobody reads an email that long. Each email now names the 50 who have waited longest and counts the rest by step. Candidates with no date are capped at 50 in the same way. The page still shows everyone, 50 at a time.
- **One manager's list at a time.** The first version showed every list on one long page. With a big file, that page was too long to use. Now the managers are listed on the left, and you open one at a time.
- **A blank step is its own problem.** At first, a line with no step was grouped with step names the tool doesn't know. They're different problems, so the Data Check now lists them separately.
- **"Line", not "row".** Point 2 above says "every row is accounted for". The page says "line" everywhere, because "line 14" is what the Office Manager will find when she opens the file.
- **A missing column is reported once.** If the file is missing a column the tool needs (name, job or step), nothing can be read. The page says so once and lists every line it skipped, so "every line is accounted for" still holds.
- **The questions are still open.** I haven't had answers yet, so the assumptions above still stand.

## Changed since (13 Dec 2026)

- **When lines disagree, the tool no longer picks one.** I had assumed the newest Status Date wins. That meant Tara Reyes's "Offer Sent" line (24 Nov) lost to her "New candidate" line (30 Nov), and the only sign of it was in the Data Check. Mike Torres never heard about an offer that may still be open. Now, when the lines for one Application disagree on Status or Status Date, it's a **Conflicting Application**. It goes at the top of the Hiring Manager's list and email under "Check these first: lines disagree in the export", with every line's Status and date, and the Next Action "Check the current Status in Discovered." If one of the lines is Offer Sent, it adds "If an offer is out, follow up on it." The tool doesn't judge these Stuck or not. Rosa Lopez (Plumber) is flagged the same way: an "Interview Scheduled" line from 17 Nov, which would be 13 days and Stuck, sat behind a newer "New candidate" line.
- **Question 1 is still open.** If Discovered confirms that the export is a log of status changes, the newest line could be trusted again. Until then, the tool asks instead of guessing.
