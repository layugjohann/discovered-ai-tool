# Project Coding Standards

<!--
Rules specific to this codebase. The Review Session checks every change against them, on top of
the Preset layer (shipped with sandcastle-pro) and your Personal layer
(~/.config/sandcastle-pro/CODING_STANDARDS.md). When rules conflict, this file wins.

Breaking a rule in this file is a Non-critical Finding: it is logged on the Issue for you to decide.
Only rules under the "## Must" heading at the bottom are fixed automatically.
-->

## Naming

- Use the terms in `GLOSSARY.md` in code, tests and UI text: Application (not row or record), Candidate, Hiring Manager, Stuck, Days Stuck, As-of Date, Data Check, Customer Profile.

## Structure

- `src/app/` imports core only through `src/core/index.ts`.
- `src/core/types.ts` matches the Spec's contracts; an Issue that needs to change one says so in its summary.
- Thresholds, status names, column aliases and Next Action wording live only in `profiles/default.json`.
- Dates in core are IsoDate strings (`YYYY-MM-DD`); never JS `Date` objects in contracts.

## Testing

- Test through the public functions in `src/core/index.ts`, not private helpers, unless a helper has tricky logic of its own.
- Tests never use the real clock; they pass a fixed As-of Date.
- Test data is fake: `example.com` emails and invented names.
- Every Data Check kind a change can produce has a test that produces it.

## Writing

- Text the Office Manager or a Hiring Manager reads (UI, Data Check messages, emails) is plain English: no "null", "parse", "row index", "invalid", or stack traces.

## Must

- `src/core/` never imports React, DOM APIs or `src/app/`, and never calls `Date.now()` or `new Date()` without an argument.
- No row from the Export is dropped silently: every data line ends up in an Application or a Data Check entry.
- The app makes no network calls; Export data never leaves the browser.
