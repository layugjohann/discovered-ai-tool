import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// src/core/ must stay pure: no React, no DOM, nothing from src/app/.
const coreDir = __dirname;
const sources = readdirSync(coreDir).filter((f) => /\.ts$/.test(f) && !/\.test\.ts$/.test(f));

describe('src/core boundary', () => {
  it.each(sources)('%s imports nothing from React, the DOM or src/app', (file) => {
    const text = readFileSync(resolve(coreDir, file), 'utf8');
    const imports = [...text.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const spec of imports) {
      expect(spec).not.toMatch(/^react(-dom)?(\/|$)/);
      expect(spec).not.toMatch(/(^|\/)app(\/|$)/);
    }
    expect(text).not.toMatch(/\b(document|window|Date\.now)\b/);
  });
});
