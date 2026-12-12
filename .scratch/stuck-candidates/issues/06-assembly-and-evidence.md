# 06: Evidence, release file, README draft

Status: ready-for-agent
Blocked by: 04, 05
Spec: .scratch/stuck-candidates/spec.md

**What to build:** Everything the reviewers need to run and trust the tool without reading code: screenshots against normal and messy input, saved test output, a downloadable release file, a Pages workflow, and drafts of the README and the "what next" note for the human to rewrite.

**Checklist:**

- [ ] `scripts/screenshots.ts` (Playwright) opens the built `dist/stuck-candidates.html` from `file://`, loads the sample, `missing-fields.csv`, `duplicates.csv`, `reordered-extra-columns.csv`, `empty.csv` and `large.csv` (not committed: the script runs `npm run generate:large` first), and saves a full-page screenshot of each to `docs/evidence/`, except `large.csv`: take a viewport-only screenshot of that one. The page for 12,000 rows is about 780,000 px tall and a full-page screenshot crashes Chrome. Playwright is a dev dependency only and is not part of `npm test`.
- [ ] `docs/evidence/test-output.txt` holds the full `npm test` output, including the 10k timing, plus timings for a clean `npm install`, `npm test` and `npm run build` (total under 10 minutes).
- [ ] No screenshot shows a crash or a blank page.
- [ ] Note: `npm run build` prints `dist/index.html`, but the `rename-output` plugin in `vite.config.ts` renames it to `dist/stuck-candidates.html` afterwards. That is correct; don't "fix" it. Check the file exists rather than reading Vite's log.
- [ ] `release/stuck-candidates.html` is a committed copy of the build, so it can be downloaded without building.
- [ ] `.github/workflows/pages.yml` builds and publishes `dist/` to GitHub Pages on push to `main`. Do not enable Pages; the human does that.
- [ ] `README.md` draft, Office Manager first: "1. Open the link (or double-click stuck-candidates.html). 2. Drag in your Monday export. 3. Download each manager's email and send it." Then: what "stuck" means (the rules table), what the Data Check tells you, setting manager emails, assigning unassigned jobs, privacy. Then "For developers and reviewers": commands, project layout, where the Customer Profile is. No jargon in the Office Manager section.
- [ ] `docs/next-and-reuse.md` draft, half a page: what to build next for this customer, and what is reusable across Discovered's other 200 customers (the Customer Profile, the core engine, the Data Check). Marked at the top as a draft for the human to rewrite.
