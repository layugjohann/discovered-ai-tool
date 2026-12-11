# 01: Scaffold and contracts

Status: ready-for-agent
Blocked by: None
Spec: .scratch/stuck-candidates/spec.md

**What to build:** The project skeleton every later Issue builds on: a Vite + React + TypeScript + Tailwind app with Vitest, the `src/core/` contracts from the Spec, the default Customer Profile, and a single-file build. Read `GLOSSARY.md` and `docs/definition-of-done.md` first.

- `src/core/types.ts` holds the contracts from the Spec, verbatim.
- `src/core/index.ts` exports `parseExport`, `evaluate`, `renderEmail`, `defaultProfile` and the types. The three functions are stubs in `src/core/parse.ts`, `src/core/evaluate.ts` and `src/core/email.ts` that throw `new Error('not implemented: <name>')`.
- `profiles/default.json` is the Customer Profile: aliases for the 7 sample columns (with sensible alternatives such as "Name", "Manager", "Stage", "Last Updated"), `requiredColumns: ["candidateName","jobTitle","status"]`, `dateOrder: "MDY"`, and the 7 statuses from the rules table in `docs/definition-of-done.md`. Rejected has `thresholdDays: null`. `defaultProfile` imports it.
- `src/app/App.tsx` is a placeholder showing the title "Stuck Candidates".

**Checklist:**

- [ ] `package-lock.json` is committed, and the Gate commands `npm ci --no-audit --no-fund`, `npm test` (runs once, no watch) and `npm run build` (typecheck + Vite build) all succeed from a clean clone.
- [ ] `npm run build` emits a single self-contained `dist/stuck-candidates.html` (via `vite-plugin-singlefile`) that shows the placeholder when opened from `file://`.
- [ ] `src/core/types.ts` matches the Spec's contracts exactly.
- [ ] `src/core/` imports nothing from React, the DOM, or `src/app/`.
- [ ] `src/core/profile.test.ts` asserts the default profile covers every status in `docs/samples/sample_export.csv`, and that every status has a non-empty reason and Next Action.
- [ ] The stubs contain no logic beyond throwing, and no test calls them.
- [ ] `README.md` stub lists `npm install`, `npm test`, `npm run dev`, `npm run build`.
- [ ] `.gitignore` covers `node_modules/`, `.DS_Store`, and the sandcastle-pro entries already present.
