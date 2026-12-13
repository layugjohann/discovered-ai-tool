// Takes the evidence screenshots in docs/evidence/ by loading Exports into the built page.
// Run: npm run build && npm run screenshots
// Needs a Playwright browser once: npx playwright install chromium
// Not part of npm test.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const page = resolve(root, 'dist/stuck-candidates.html');
const outDir = resolve(root, 'docs/evidence');
const fixtures = resolve(root, 'src/core/fixtures');

interface Shot {
  csv: string;
  out: string;
  /** What to open after the file loads; by default the page as it first appears. */
  open?: 'email-preview' | 'data-check';
  /** The Hiring Manager to open first; by default the first in the sidebar. */
  manager?: string;
}

const shots: Shot[] = [
  { csv: resolve(root, 'docs/samples/sample_export.csv'), out: 'sample.png' },
  { csv: resolve(root, 'docs/samples/sample_export.csv'), out: 'sample-email-preview.png', open: 'email-preview' },
  // Tara Reyes and Rosa Lopez are Conflicting Applications on Mike Torres's list (Issue 10).
  { csv: resolve(root, 'docs/samples/sample_export.csv'), out: 'sample-conflicting.png', manager: 'Mike Torres' },
  { csv: resolve(root, 'docs/samples/sample_export.csv'), out: 'sample-conflicting-email.png', manager: 'Mike Torres', open: 'email-preview' },
  { csv: resolve(fixtures, 'missing-fields.csv'), out: 'missing-fields.png' },
  { csv: resolve(fixtures, 'missing-fields.csv'), out: 'missing-fields-data-check.png', open: 'data-check' },
  { csv: resolve(fixtures, 'duplicates.csv'), out: 'duplicates.png' },
  { csv: resolve(fixtures, 'reordered-extra-columns.csv'), out: 'reordered-extra-columns.png' },
  { csv: resolve(fixtures, 'empty.csv'), out: 'empty.png' },
  { csv: resolve(fixtures, 'large.csv'), out: 'large.png' },
];

// large.csv is not committed; generate it.
execSync('npm run generate:large', { cwd: root, stdio: 'inherit' });

// Vite logs dist/index.html, then the rename-output plugin renames it; check the file, not the log.
if (!existsSync(page)) {
  console.error(`${page} not found. Run npm run build first.`);
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
let failed = false;
try {
  for (const shot of shots) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const tab = await context.newPage();
    const errors: string[] = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    tab.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await tab.goto(pathToFileURL(page).href);
    await tab.getByRole('heading', { name: 'Stuck Candidates' }).waitFor();
    await tab.getByLabel('Choose a CSV file').setInputFiles(shot.csv);

    // Either the workspace appears, or the start screen explains why the file can't be used.
    const lists = tab.getByRole('navigation', { name: 'Lists' });
    const alert = tab.getByRole('alert');
    await lists.or(alert).first().waitFor({ timeout: 60_000 });

    if (shot.manager) await lists.getByRole('button', { name: new RegExp(shot.manager) }).click();
    if (shot.open === 'email-preview') {
      await tab.getByRole('tab', { name: 'Email preview' }).click();
      await tab.locator('iframe').waitFor();
    }
    if (shot.open === 'data-check') {
      await lists.getByRole('button', { name: /^Data Check/ }).click();
      // Open every group so the screenshot shows each entry.
      // The locator only matches closed groups, so it shrinks as each opens: always click the first.
      const closed = tab.getByRole('region', { name: 'Data Check' }).locator('button[aria-expanded="false"]');
      while ((await closed.count()) > 0) await closed.first().click();
    }

    const path = resolve(outDir, shot.out);
    await tab.screenshot({ path, fullPage: true, animations: 'disabled' });
    const shown = (await lists.count()) > 0 ? `workspace${shot.open ? ` (${shot.open})` : ''}` : `message: ${(await alert.innerText()).replace(/\s+/g, ' ')}`;
    console.log(`${shot.out}: ${shown}`);
    if (errors.length > 0) {
      failed = true;
      console.error(`  errors on the page: ${errors.join(' | ')}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
