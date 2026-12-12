# 06: Evidence, release file, README draft

Status: done
Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/6
Blocked by: 04, 05
Stacked on: issue/04-fixtures-and-evidence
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

## Comments

Usage: Implementer 68 input, 17,802 output, 57,034 cache creation, 1,650,933 cache read; Review Session 16 input, 4,622 output, 237,998 cache creation, 1,732,922 cache read.

**Review Session: Critical Findings not fixed**

- docs/evidence/*.png screenshots are missing (the Issue requires one for the sample and each listed fixture, with large.csv viewport-only). The README says they are not yet taken. I tried to take them, but Chrome would not start in the sandbox (Mach port bootstrap_check_in: Permission denied). Run `npm run build && npx playwright install chromium && npm run screenshots` on a normal machine and commit the PNGs.

**Review Session: Non-critical Findings**

- The README's Office Manager section uses 'row' ('the same row appearing twice', 'no Hiring Manager on a row'). Glossary lists 'row' as an Avoid word for Application, though here it means a line of the file.
- test-output.txt times `npm ci` rather than the 'clean npm install' the Issue asks for, and npm's download cache was already warm (the file says so). Fine as evidence, but the human may want a cold-cache timing.
- The README links to https://layugjohann.github.io/discovered-ai-tool/, which won't work until the human enables Pages. Worth a note in the draft.

**Resolution (2026-12-12):** the missing screenshots were taken outside the sandbox with `npm run screenshots` (commit 7b3acbd) and merged with Pull Request #6. The README findings (the word "row"; the Pages link only works once Pages is enabled) move to Issue 09, which rewrites that README section.
