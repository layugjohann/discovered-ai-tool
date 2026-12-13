# Fixtures

Messy Exports used as evidence that the tool copes. All data is fake (`example.com` emails, `555-01xx` phones).
Each one runs through `parseExport` then `evaluate` (via `src/core/index.ts`) in `src/core/e2e/`, with
**As-of Date 2026-11-30** (30 Nov 2026). Every fixture also checks: no throw, every data line accounted for,
outcomes add up to the Applications, and the Data Check is plain English.

Line numbers count the header as line 1. `.gitattributes` keeps these files byte-for-byte (BOM, CRLF).

| Fixture | What it tests | Expected result |
|---|---|---|
| `normal.csv` | Every Status in the rules table, one Application one day past its Threshold and one exactly on it; two Hiring Managers. | 14 Applications. Stuck 6: Dana Wu: Kim Rowe 29, Cal Reed 10, Gus Lane 5; Mike Torres: Ivy Nash 15, Ada Stone 8, Eve Hart 4. On track 6, Closed 2. Undated 0, Unassigned 0. Data Check empty. |
| `missing-fields.csv` | Blank Hiring Manager, blank Status Date, blank email, blank Status. | 6 Applications. Stuck 2, Undated 2, Unassigned 2 (Amy Diaz stuck 20 days, Ed Fox undated). Blank Status counted as an `unknown-status` outcome, with a `missing-status` entry ("has no Status"). Kinds: `missing-email`, `missing-hiring-manager`, `missing-status`, `missing-status-date`. |
| `mixed-dates.csv` | `YYYY-MM-DD`, `D Mon YYYY`, `D Month YYYY`, `M/D/YYYY` and `D/M/YYYY` in one file, plus "next Tuesday". | 8 Applications. Both slash orders are proven (11/25 and 20/11), so each is read the way it works and 11/3 (line 6) falls back to month first. Stuck 4, Undated 1 (Fay Om), Unassigned 0. Kinds: `date-order-assumed`, `unreadable-date`. |
| `dmy-dates.csv` | Day-first slash dates; 25/11/2026 proves the order. | 5 Applications. 12/11/2026 is 12 Nov (Ben Lim stuck 18 days; month first it would be 11 Dec and not Stuck). Stuck 3, Undated 0, Unassigned 0. Data Check empty. |
| `duplicates.csv` | Three exact copies (one with different case, spacing and date format), two lines that disagree (the newer one comes first), one Candidate on three jobs. | 5 Applications. Ava Bloom lines 2–4 merged; Bram Cole (lines 5–6: Offer Sent 25 Nov vs Interview Scheduled 15 Nov) is a Conflicting Application on Dana Wu's list, no line chosen, Next Action "Check the current Status in Discovered. If an offer is out, follow up on it."; Cleo Dunn has 3 Applications. Stuck 3, Undated 0, Conflicting 1, Unassigned 1 (Cleo Dunn, Electrician). Kinds: `conflicting-rows`, `duplicate-row`, `missing-hiring-manager`, `multiple-jobs`. |
| `reordered-extra-columns.csv` | Shuffled columns, header case changed, extra "Source" and "phone" columns. | 3 Applications with `extra` = phone and Source. Stuck 2, Undated 0, Unassigned 0. Kinds: `unknown-column`. |
| `missing-required-column.csv` | No Status column. | 0 Applications. One `missing-required-column` entry naming "Status" and listing lines 2–4. |
| `empty.csv` | 0 bytes. | 0 Applications, `empty-file`. |
| `header-only.csv` | Header and nothing else. | 0 Applications, `empty-file`. |
| `blank-lines.csv` | Empty line, commas-only line, spaces-only line, trailing empty line. | 3 Applications. Stuck 1. `blank-row` lists lines 3, 4, 6 and 8. |
| `quoted.csv` | BOM, `\r\n` line endings, commas and `""` quotes inside quoted values, a line break inside a quoted job title, `"30 Nov, 2026"`. | 3 Applications starting on lines 2, 3 and 5 (line 3's record runs onto line 4). "Reyes, Tara" / "Plumber, Senior"; `Ng "Annie" Ann` / "Office Assistant". Stuck 2, Undated 0, Unassigned 0. Data Check empty. |
| `unknown-status.csv` | "Hired", "On Hold" and "on hold". | 5 Applications. 3 `unknown-status` outcomes, never Stuck; two entries ("Hired" line 2; "On Hold" lines 3–4). Stuck 1. Kinds: `unknown-status`. |
| `large.csv` | 12,000 lines from `scripts/generate-large.ts` (`npm run generate:large`): mixed date formats, about 2% messy lines (blank lines, copies, conflicts, blank Hiring Manager / date / email, "TBD" dates, unknown Statuses, odd spacing and case). Not committed (1.04 MB would swamp every diff): run `npm run generate:large` to write it. | Parses and evaluates in under 2 seconds (time printed). The test generates the same rows in memory. 11,907 Applications; Stuck 9,405, Undated 40, Conflicting 37, Unassigned 1,364 (pinned as a regression check, not worked out by hand). Kinds: `blank-row`, `conflicting-rows`, `duplicate-row`, `missing-email`, `missing-hiring-manager`, `missing-status-date`, `unknown-status`, `unreadable-date`. |

The sample Export (`docs/samples/sample_export.csv`) is tested in `src/core/e2e/sample.test.ts` against
Stuck Lists and an Unassigned List worked out by hand from the rules table, including Mike Torres's two
Conflicting Applications (Rosa Lopez, Plumber; Tara Reyes, HVAC Technician).

Unless a row says otherwise, a fixture has no Conflicting Applications.
