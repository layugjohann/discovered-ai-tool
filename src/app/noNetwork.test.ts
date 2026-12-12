import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// ADR-0001: the page makes no network calls; the Export never leaves the browser.
const appDir = __dirname;
const sources = readdirSync(appDir).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));

describe('src/app makes no network calls', () => {
  it('has source files to check', () => {
    expect(sources).toContain('App.tsx');
  });

  it.each(sources)('%s uses no network API and loads nothing from the web', (file) => {
    const code = readFileSync(resolve(appDir, file), 'utf8');
    expect(code).not.toMatch(/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/);
    expect(code).not.toMatch(/https?:\/\//);
  });
});
