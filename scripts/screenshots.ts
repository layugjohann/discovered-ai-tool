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
  /** large.csv renders about 780,000 px tall; a full-page screenshot of that crashes Chrome. */
  fullPage: boolean;
}

const shots: Shot[] = [
  { csv: resolve(root, 'docs/samples/sample_export.csv'), out: 'sample.png', fullPage: true },
  { csv: resolve(fixtures, 'missing-fields.csv'), out: 'missing-fields.png', fullPage: true },
  { csv: resolve(fixtures, 'duplicates.csv'), out: 'duplicates.png', fullPage: true },
  { csv: resolve(fixtures, 'reordered-extra-columns.csv'), out: 'reordered-extra-columns.png', fullPage: true },
  { csv: resolve(fixtures, 'empty.csv'), out: 'empty.png', fullPage: true },
  { csv: resolve(fixtures, 'large.csv'), out: 'large.png', fullPage: false },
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

    // Either the Report appears, or the drop zone explains why the file can't be used.
    const summary = tab.getByRole('region', { name: 'Summary' });
    const alert = tab.getByRole('alert');
    await summary.or(alert).first().waitFor({ timeout: 60_000 });

    // Open the Data Check so the screenshot shows what was found.
    const dataCheck = tab.locator('details[aria-label="Data Check"]');
    if ((await dataCheck.count()) > 0) await dataCheck.evaluate((d) => ((d as HTMLDetailsElement).open = true));

    const path = resolve(outDir, shot.out);
    await tab.screenshot({ path, fullPage: shot.fullPage });
    const shown = (await summary.count()) > 0 ? 'Report' : `message: ${(await alert.innerText()).replace(/\s+/g, ' ')}`;
    console.log(`${shot.out}: ${shown}${shot.fullPage ? '' : ' (viewport only)'}`);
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
