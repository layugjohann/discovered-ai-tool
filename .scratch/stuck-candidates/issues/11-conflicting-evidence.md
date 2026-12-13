# 11: Screenshots and visual check of Conflicting Applications

Status: ready-for-human
Blocked by: 10
Spec: .scratch/stuck-candidates/spec.md

**Why a person:** browsers can't start in the sandbox (retro item #1), so a Run can't take screenshots or check the layout. Do this on the host after Issue 10 is merged.

**Checklist:**

- [ ] On `main` with Issue 10 merged, run `npm ci && npm test && npm run build`, then `npm run screenshots`. Commit the updated `docs/evidence/`, including `test-output.txt`.
- [ ] Open `dist/stuck-candidates.html`, click **Try it with the sample file** and open Mike Torres. Check that "Check these first: lines disagree in the export" is at the top of the Candidates tab, with Rosa Lopez and Tara Reyes, and that it shows both Statuses and dates for each.
- [ ] On the Email preview tab, check that the same section comes before the Stuck Candidates and shows Tara's "Offer Sent, 24 Nov 2026" and "New candidate, 30 Nov 2026". Save a screenshot as `docs/evidence/sample-conflicting-email.png`.
- [ ] Check the Data Check page: Tara's entry says "We didn't choose between them. It's on Mike Torres's list to check."
- [ ] Check the layout at 1440, 1280 and 768 px.
- [ ] Collect the agent logs for Issue 10 (`scripts/collect-agent-logs.sh`) to attach to the reply to the Discovered Reviewer.
