> **DRAFT: for the human to rewrite.** Written by the Implementer from the spec and code; check every claim against your own judgement before it goes to the Discovered Reviewer.

# What next, and what is reusable

## Next for this customer

1. **Get answers to the open questions** in [definition-of-done.md](definition-of-done.md), above all: is the Export one row per Application or a status log, and what date range does it cover? If long-stuck candidates fall out of the Export, the tool can't see them, and that matters more than any feature.
2. **Read from the Discovered API instead of a CSV**, so there is no Monday download and the data is always current. This needs a server or a token in the browser, so it reopens [ADR-0001](adr/0001-browser-only-no-server.md).
3. **Hiring Manager emails in the Export** (or one shared list), so the Office Manager stops typing them per browser.
4. **Track what happened last week**: show which candidates were on last Monday's list and are still stuck, so repeat cases get escalated rather than re-sent.

## Reusable across Discovered's other customers

- **The Customer Profile** (`profiles/default.json`). Column names, Statuses, Thresholds and Next Action wording are all data. A new customer with different stage names or a different idea of "too long" is a new JSON file, not new code. The obvious next step is a small Profile editor for Discovered staff (not the Office Manager).
- **The core engine** (`src/core/`). Parse, evaluate and render are pure functions with no UI and no clock, so the same code can run in this page, in a scheduled job, or behind an API endpoint without changes.
- **The Data Check**. Every customer's export will be messy in its own way: duplicates, mixed date formats, missing managers, unknown Statuses. Reporting each problem in plain English with what was done about it, and never silently dropping a row, is what makes the output trustworthy. It works for any customer and any Profile.
