# What I'd build next, and what's reusable

## Next, if this were a real customer

1. **Get answers to my questions first.** They're in [definition-of-done.md](definition-of-done.md). The biggest risk isn't in the code, it's in the data. If the export only includes new applicants, candidates who've been stuck for weeks drop out of it, and the tool can't warn anyone about them. The sample already shows a related puzzle: Tara Reyes is "Offer Sent" on 24 Nov and then "New candidate" on 30 Nov. Is that a re-application, or a mistake? Someone at the customer needs to decide what should happen there.
2. **Read straight from Discovered instead of a CSV.** No Monday download, and the lists are always current. That needs a server or a login, so it reopens the "browser only" decision in [ADR-0001](adr/0001-browser-only-no-server.md).
3. **Put the Hiring Managers' email addresses in the export,** so the Office Manager doesn't have to type them into each browser.
4. **Flag who was already on last week's list.** A candidate who's stuck two Mondays in a row should be escalated, not just re-sent.

## What's reusable for the other 200 customers

- **The customer's settings live in one file.** Column names, steps, time limits and next-action wording are all in [`profiles/default.json`](../profiles/default.json), not in the code. A customer with different steps, or a different idea of "too long", needs a new settings file, not new code. The next step would be a simple editor so Discovered staff can set one up.
- **The Data Check doubles as onboarding.** Every customer's export is messy in its own way. Running a new customer's first export through the Data Check shows exactly which columns and steps their settings need. That makes it the setup step for each new customer, and it keeps telling them what's wrong with their data every week after that.
- **The rules are separate from the page.** Reading the export, finding who's stuck and writing the emails don't depend on the page. The same code could run as a scheduled Monday email or inside Discovered itself, without changes.
