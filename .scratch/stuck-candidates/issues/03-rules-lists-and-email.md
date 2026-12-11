# 03: Stuck rules, Stuck Lists, Unassigned List, email drafts

Status: ready-for-agent
Blocked by: 01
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
- [ ] `eml` is a valid RFC 5322 message: `X-Unsent: 1`, `MIME-Version`, multipart/alternative text + HTML, UTF-8, CRLF line endings, an encoded subject when non-ASCII, and no `To:` header when `to` is null.
- [ ] All Export values are HTML-escaped: a candidate named `<script>` renders as text.
- [ ] A test prints the rendered text body for a sample-like Mike Torres list, so a reviewer can read it in the Gate output.
