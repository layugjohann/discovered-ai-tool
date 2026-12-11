import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// src/core/ must stay pure: no React, no DOM, no clock, nothing from src/app/.
const coreDir = __dirname;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Blanks out comments so a word like "window" in a comment is not a violation. Leaves strings alone. */
function stripComments(text: string): string {
  return text.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (_match, str) =>
    str ?? '',
  );
}

function violations(text: string): string[] {
  const code = stripComments(text);
  const found: string[] = [];
  for (const [, spec] of code.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    if (/^react(-dom)?(\/|$)/.test(spec)) found.push(`imports ${spec}`);
    if (/(^|\/)app(\/|$)/.test(spec)) found.push(`imports ${spec}`);
  }
  for (const [word] of code.matchAll(/\b(document|window|Date\.now)\b/g)) found.push(`uses ${word}`);
  return found;
}

const files = sourceFiles(coreDir).map((path) => relative(coreDir, path));

describe('src/core boundary', () => {
  it('finds files in subfolders too', () => {
    expect(files).toContain('parse.ts');
    expect(files.some((f) => f.includes('/'))).toBe(true);
  });

  it.each(files)('%s imports nothing from React, the DOM or src/app, and never reads the clock', (file) => {
    expect(violations(readFileSync(resolve(coreDir, file), 'utf8'))).toEqual([]);
  });

  it('ignores comments but still catches code', () => {
    expect(violations('// uses window here\n/* document\n Date.now */ const a = 1;')).toEqual([]);
    expect(violations("const url = 'http://x'; // window")).toEqual([]);
    expect(violations('const w = window;')).toEqual(['uses window']);
    expect(violations("import x from 'react';")).toEqual(['imports react']);
    expect(violations("import x from '../app/App';")).toEqual(['imports ../app/App']);
  });
});
