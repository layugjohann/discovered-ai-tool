# Agent logs

Raw, unedited Claude Code transcripts (JSON Lines, one event per line), copied byte for byte from `~/.claude/projects/`. `SHA256SUMS` lists their checksums: run `shasum -a 256 -c SHA256SUMS` in this folder to check them. Times are UTC.

- `sessions/`: every session in this repo, in the table below. Subagent transcripts are in `sessions/<session id>/subagents/`.
- `sandcastle-gate-logs/`: the Gate's output (typecheck, tests, build) for each Run that reached it.
- `pull-requests/`: each Pull Request's title, body and comments as GitHub has them.

| Started (UTC) | File | What it is | KB |
|---|---|---|---|
| 2026-12-11 09:03 | `sessions/84fb8336-5357-4cd0-ad97-14b4ba56ae3a.jsonl` | Interactive: repo setup (skills, issue tracker, labels) | 527 |
| 2026-12-11 09:08 | `sessions/0a68e5c6-110d-46ac-a0e1-f8566e0e4c7a.jsonl` | Interactive: grilling the brief, Spec and Issues, then reviewing every Run, PR and the UI (+ subagents) | 13,162 |
| 2026-12-11 10:40 | `sessions/6cadf721-e72e-4942-8cb1-4edcd10291b6.jsonl` | sandcastle-pro Implementer, Issue 01: Scaffold and contracts | 380 |
| 2026-12-11 10:41 | `sessions/e7e6990d-53e2-41e4-9dc3-693435138b19.jsonl` | sandcastle-pro Review Session, Issue 01: Scaffold and contracts | 532 |
| 2026-12-11 10:42 | `sessions/e2bcaf24-506a-43a2-bbcd-bbf459e0c698.jsonl` | sandcastle-pro Pull Request body writer, Issue 01: Scaffold and contracts | 473 |
| 2026-12-11 10:57 | `sessions/4a888ecb-f740-4256-b57b-460476ab5cab.jsonl` | sandcastle-pro Implementer, Issue 02: Parse and normalize the Export, with the Data Check | 703 |
| 2026-12-11 11:04 | `sessions/86cb262e-ac9c-4126-8d5a-8e4e11502ce8.jsonl` | sandcastle-pro Review Session, Issue 02: Parse and normalize the Export, with the Data Check | 535 |
| 2026-12-11 11:07 | `sessions/0c9cd1e1-f7a8-4b29-8424-405a15f5070f.jsonl` | sandcastle-pro Implementer, Issue 03: Stuck rules, Stuck Lists, Unassigned List, email drafts | 609 |
| 2026-12-11 11:10 | `sessions/e6d9837a-6283-44a9-8ee4-57ac94a4821e.jsonl` | sandcastle-pro Review Session, Issue 03: Stuck rules, Stuck Lists, Unassigned List, email drafts | 439 |
| 2026-12-11 11:47 | `sessions/98e90345-7c55-4d3e-8bd8-5e2ab02280e6.jsonl` | sandcastle-pro Implementer, Issue 02: Parse and normalize the Export, with the Data Check | 436 |
| 2026-12-11 11:49 | `sessions/86d59295-fd0c-4efa-b3e2-c531f2ff5e08.jsonl` | sandcastle-pro Review Session, Issue 02: Parse and normalize the Export, with the Data Check | 510 |
| 2026-12-11 11:50 | `sessions/1a429208-00ef-41dd-a487-dc0771d2e1b7.jsonl` | sandcastle-pro Pull Request body writer, Issue 02: Parse and normalize the Export, with the Data Check | 387 |
| 2026-12-11 11:51 | `sessions/142e6cc1-2df4-4f32-b756-fbfa330f23bc.jsonl` | sandcastle-pro Implementer, Issue 03: Stuck rules, Stuck Lists, Unassigned List, email drafts | 437 |
| 2026-12-11 11:52 | `sessions/18ee81c3-21a1-4aa0-8a71-49336287b096.jsonl` | sandcastle-pro Review Session, Issue 03: Stuck rules, Stuck Lists, Unassigned List, email drafts | 414 |
| 2026-12-11 11:53 | `sessions/c484af18-2717-40d9-a510-c026b9471e50.jsonl` | sandcastle-pro Pull Request body writer, Issue 03: Stuck rules, Stuck Lists, Unassigned List, email drafts | 340 |
| 2026-12-11 12:04 | `sessions/ec16dc31-5617-44f4-b31e-14ba04c0a3f6.jsonl` | sandcastle-pro Implementer, Issue 04: Messy fixtures, 10k generator, end-to-end tests | 1,062 |
| 2026-12-11 12:24 | `sessions/39b41092-41dd-4638-8d14-918679193572.jsonl` | sandcastle-pro Implementer, Issue 04: Messy fixtures, 10k generator, end-to-end tests | 255 |
| 2026-12-11 12:32 | `sessions/0c495262-8015-4d10-bb14-37174f525b82.jsonl` | sandcastle-pro Implementer, Issue 04: Messy fixtures, 10k generator, end-to-end tests | 286 |
| 2026-12-11 12:32 | `sessions/6131b381-9e07-4973-90cf-482c7f39c516.jsonl` | sandcastle-pro Review Session, Issue 04: Messy fixtures, 10k generator, end-to-end tests | 541 |
| 2026-12-11 12:34 | `sessions/a621a7d4-0b6f-4725-a294-c9e1bb443aab.jsonl` | sandcastle-pro Pull Request body writer, Issue 04: Messy fixtures, 10k generator, end-to-end tests | 392 |
| 2026-12-11 12:34 | `sessions/f6f58d61-b38c-4271-b448-e6225c214f73.jsonl` | sandcastle-pro Implementer, Issue 05: The page the Office Manager uses | 765 |
| 2026-12-11 12:39 | `sessions/91a20e65-63b8-4298-96fe-ce5c0ef33e5f.jsonl` | sandcastle-pro Review Session, Issue 05: The page the Office Manager uses | 595 |
| 2026-12-11 12:40 | `sessions/51fca822-bb48-4f11-81ef-c71be3c52129.jsonl` | sandcastle-pro Pull Request body writer, Issue 05: The page the Office Manager uses | 444 |
| 2026-12-12 12:56 | `sessions/6f75f800-1e54-4455-9948-49c2cbbd1e7a.jsonl` | sandcastle-pro Implementer, Issue 06: Evidence, release file, README draft | 834 |
| 2026-12-12 13:02 | `sessions/f7e53424-a85b-4099-91a9-1ff94ab48a41.jsonl` | sandcastle-pro Review Session, Issue 06: Evidence, release file, README draft | 1,496 |
| 2026-12-12 13:17 | `sessions/78e128b6-e197-4852-81b0-f5accfc3f3e1.jsonl` | Interactive: UI grilling session, three prototype variants, Issues 08 and 09 (+ subagents) | 4,189 |
| 2026-12-12 13:37 | `sessions/3ec047da-527a-4093-bf52-4705816106b4.jsonl` | sandcastle-pro Implementer, Issue 08: Data Check messages, blank Status, and the email cap | 863 |
| 2026-12-12 13:40 | `sessions/efcef1b5-90e9-448d-9666-07233a872f4f.jsonl` | sandcastle-pro Review Session, Issue 08: Data Check messages, blank Status, and the email cap | 491 |
| 2026-12-12 13:41 | `sessions/01b86491-6b73-4ad4-bb1b-a5a8c8da8128.jsonl` | sandcastle-pro Pull Request body writer, Issue 08: Data Check messages, blank Status, and the email cap | 351 |
| 2026-12-12 14:21 | `sessions/097c0382-5058-43c9-b95d-1a6156c2ccea.jsonl` | sandcastle-pro Implementer, Issue 09: UI redesign: the workspace layout | 1,857 |
| 2026-12-12 14:34 | `sessions/21ec4d3d-6e64-498c-b8a4-48943630d2e1.jsonl` | sandcastle-pro Review Session, Issue 09: UI redesign: the workspace layout | 957 |
| 2026-12-12 15:34 | `sessions/d01cbc3a-7f86-4af2-9321-ee030de04ec1.jsonl` | Interactive: retro of Issues 01–09 and their agent sessions (retro-findings.md) | 699 |
| 2026-12-13 12:49 | `sessions/fdfca396-5da0-45e6-979b-3e738fb49739.jsonl` | Interactive: revision after the Discovered Reviewer's feedback: grilling, Spec, Issues 10 and 11, Issue 11 checks and fixes (+ subagents) | 6,603 |
| 2026-12-13 13:29 | `sessions/3bff974c-0992-4fd6-b940-b597f7cc6b15.jsonl` | sandcastle-pro Implementer, Issue 10: Conflicting Applications: flag lines that disagree instead of choosing one | 1,419 |
| 2026-12-13 13:36 | `sessions/3783ff5c-ba01-4c64-bac3-09b165ded62c.jsonl` | sandcastle-pro Review Session, Issue 10: Conflicting Applications: flag lines that disagree instead of choosing one | 709 |
| 2026-12-13 13:37 | `sessions/0c77bd38-c808-434a-9ded-bf91b8344df2.jsonl` | sandcastle-pro Pull Request body writer, Issue 10: Conflicting Applications: flag lines that disagree instead of choosing one | 554 |
