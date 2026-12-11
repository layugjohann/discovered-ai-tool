# 03: Stuck rules, Stuck Lists, Unassigned List, email drafts

Status: awaiting-merge
Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/3
Blocked by: 01
Stacked on: issue/02-parse-and-normalize
Spec: .scratch/stuck-candidates/spec.md

**What to build:** `evaluate(parsed, profile, opts): Report` in `src/core/evaluate.ts` and `renderEmail(list, opts): EmailDraft` in `src/core/email.ts`, following the Spec and the rules table in `docs/definition-of-done.md`. Work test-first. Build `ParseResult` objects by hand in tests, so these tests don't depend on the parser. Do not change `src/core/types.ts`.

**Checklist: evaluate**

- [ ] For every status in the profile: exactly at the Threshold is `on-track`, Threshold + 1 is `stuck`.
- [ ] Days Stuck is right across month ends and DST dates, using UTC arithmetic on IsoDate strings and never `Date.now()`.
- [ ] Closed Status gives `closed`; a status not in the profile gives `unknown-status` plus a Data Check entry; an open status with no date gives `undated`.
- [ ] Status matching ignores case and extra spaces.
- [ ] Grouping by Hiring Manager ignores case and spacing, and displays the first-seen spelling.
- [ ] `jobManagerOverrides` apply only when `hiringManager` is null. Still null means the Unassigned List plus `missing-hiring-manager`.
- [ ] Sorting follows the Spec; managers with nothing stuck or undated are left out.
- [ ] `future-date` and `stale-export` entries follow the Spec.
- [ ] `sum(outcomes) === parsed.applications.length` in every test.

**Checklist: renderEmail**

- [ ] The subject is short and names the manager and the week, e.g. `Stuck candidates for Mike Torres — week of Mon 30 Nov 2026`.
- [ ] The text and HTML bodies have a one-line greeting, then each Candidate once with each of their jobs underneath (job, reason, Days Stuck, Next Action), then a "Check these: no date recorded" section when there are undated items, then a short sign-off. No jargon.
- [ ] `eml` is an unsent draft as the Spec describes: `X-Unsent: 1`, `MIME-Version`, multipart/alternative text + HTML, UTF-8, CRLF line endings, an encoded subject when non-ASCII, no `To:` header when `to` is null, and no `Date:` or `From:` header (the mail client adds them).
- [ ] All Export values are HTML-escaped: a candidate named `<script>` renders as text.
- [ ] A test prints the rendered text body for a sample-like Mike Torres list, so a reviewer can read it in the Gate output.

## Comments

Usage: Implementer 36 input, 25,399 output, 48,768 cache creation, 752,143 cache read; Review Session 22 input, 5,397 output, 41,195 cache creation, 514,078 cache read.

**Review Session: Non-critical Findings**

- evaluate() is one long function. Working out the Hiring Manager, classifying the outcome and placing the item into a bucket could be split into helpers.
- src/core/testHelpers.ts lives next to production core code. It isn't exported from index.ts, but a test-only location or name would make that clearer.

**Review Session: Spec disagreement (not acted on)**

- The Issue asks for 'a valid RFC 5322 message' but lists only X-Unsent, MIME-Version, multipart/alternative, UTF-8, CRLF and the encoded subject. RFC 5322 §3.6 also requires Date: and From:. Core has no real date (no Date.now()) or sender address, and mail clients fill these in for X-Unsent drafts, so the Issue should either drop 'valid RFC 5322' or say how Date/From are supplied.

**Spec disagreement resolved (2026-12-11)**

- "Valid RFC 5322" dropped. `eml` is an unsent draft with no `Date:` or `From:`; the mail client adds them. Spec, checklist and the comment in `types.ts` updated. Branch rebased onto `main`.

Usage: Implementer 26 input, 6,386 output, 36,752 cache creation, 480,790 cache read; Review Session 12 input, 4,165 output, 41,450 cache creation, 263,685 cache read.

**Review Session: Non-critical Findings**

- renderEmail is one long function; building the text body, the HTML body and the header values could be split into helpers.
- The To: header in the eml is not RFC 2047/6532-encoded, so a non-ASCII (internationalized) address would put raw UTF-8 in the header; only the Subject is encoded.

**Gate passed**: every command exited 0 (log: `.sandcastle/logs/gate-03-2026-12-11T11-53-12-431Z.log`).

Usage: Body writer 2 input, 1,454 output, 33,943 cache creation, 12,003 cache read.

**Pull Request opened**: https://github.com/layugjohann/discovered-ai-tool/pull/3

Stacked on Base Issue 02: this Pull Request targets `issue/02-parse-and-normalize`, the branch of https://github.com/layugjohann/discovered-ai-tool/pull/2. Merge that Pull Request first.
