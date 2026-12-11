# 01: Scaffold and contracts

Status: awaiting-merge
Pull Request: https://github.com/layugjohann/discovered-ai-tool/pull/1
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

## Comments

Usage: Implementer 20 input, 6,808 output, 25,014 cache creation, 298,066 cache read; Review Session 12 input, 2,632 output, 62,616 cache creation, 377,802 cache read.

**Review Session: Non-critical Findings**

- vite.config.ts uses __dirname; Vite warns that its future native config loader won't support it and suggests import.meta.dirname.
- tsconfig.json loads Node types for the whole project, including src/core, so the typecheck won't catch Node-only code in core. A separate tsconfig for tests and config files would fix that.
- profile.test.ts reads the sample Export's Status column by the literal header 'Status' instead of the profile's aliases, and has its own normalize helper that will duplicate the matching logic parsing adds later.
- boundary.test.ts only checks files directly inside src/core, not subfolders, and searches the whole file text, so 'document', 'window' or 'Date.now' in a comment would fail the test.

**Gate passed**: every command exited 0 (log: `.sandcastle/logs/gate-01-2026-12-11T10-42-16-142Z.log`).

Usage: Body writer 2 input, 1,356 output, 58,058 cache creation, 12,003 cache read.

**Pull Request opened**: https://github.com/layugjohann/discovered-ai-tool/pull/1
