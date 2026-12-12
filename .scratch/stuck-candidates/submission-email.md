Subject: Take-home submission: Stuck Candidates tool

Hi [Name],

Here is my submission for the take-home exercise.

**Try it:** https://layugjohann.github.io/discovered-ai-tool/
Click "Try it with the sample file", or drop in any export. Nothing is uploaded: the file stays on your computer.

**Code and instructions:** https://github.com/layugjohann/discovered-ai-tool
The README explains how to use it and how to build it from source (a few minutes).

**Agent session logs (raw, unedited):** https://github.com/layugjohann/discovered-ai-tool/tree/main/agent-logs
`INDEX.md` there says which session is which.

## Short write-up

**The problem.** The real job isn't "find stuck rows". It's making sure no candidate is forgotten, and giving each hiring manager a list they'll act on. So I aimed for two things: the tool must never quietly drop anyone, and every list must be ready to send.

**What it does.** The office manager opens one page and drops in Monday's export. She gets one list per hiring manager, each showing the candidate, why they're stuck, how many days, and what to do next. Each list is ready as an email draft. A candidate counts as stuck when they've sat in one status longer than a set limit: 3 days for the two cases you named (finished the assessment with no call, invited to interview with no booking), and a week for everything else.

**Messy data.** Anything odd in the file is listed on a "Data Check" page in plain English, with what the tool did about it. That covers a missing hiring manager or date, mixed date formats, duplicates, the same person on two jobs, new or reordered columns, an empty file, and 12,000+ rows. Every line of the file is accounted for, and a test checks that.

**How I worked with the agent.** I planned the work in a live session first: a glossary, the rules for "stuck", and seven small tasks with checklists. Then each task was built by an agent, checked by a second agent that saw only the change, run through the tests, and only then sent to me for review. Three design options for the page were built side by side, and I picked one. I tested everything myself in a real browser, which the agents couldn't do. That caught problems they missed: a label the agent made up, a page too long to use on a big file, and a grammar slip. Afterwards I ran a retro over all the agent sessions and wrote down what I'd change in the setup next time (`.scratch/stuck-candidates/retro-findings.md`).

**Checked.** 236 automated tests, screenshots of each test file in `docs/evidence/`, and a 12,000-line file processed in under a second.

**What I'd build next.** First, get answers to the questions I sent on 11 Dec. The biggest risk is in the data: if the export only covers new applicants, long-stuck candidates disappear from it. After that: read directly from Discovered instead of a CSV, include hiring manager emails in the export, and flag candidates who were already on last week's list.

**What's reusable for the other 200 customers.** The rules (column names, statuses, time limits, next-action wording) live in one settings file, not in the code. A new customer with different stages is a new settings file. The Data Check also works as onboarding: run a new customer's first export through it, and it shows exactly what their settings need.

The definition of "done" I wrote before building, with my questions, is in `docs/definition-of-done.md`.

Looking forward to your feedback.

Best,
[Your name]
