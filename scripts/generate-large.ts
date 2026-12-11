// Deterministically generates src/core/fixtures/large.csv: 12,000 data lines of fake applications
// (example.com emails) with mixed date formats and about 2% messiness.
// Run: npm run generate:large   (the file is not committed; the e2e test generates the same rows in memory)
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LARGE_DATA_LINES = 12_000;
const SEED = 20261130;

const HEADER = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const FIRST = ['Ada', 'Ben', 'Cara', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivan', 'Jade', 'Kai', 'Lena', 'Marco', 'Nia', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sam', 'Tara'];
const LAST = ['Brown', 'Garcia', 'Kim', 'Lee', 'Lopez', 'Nguyen', 'Patel', 'Reyes', 'Santos', 'Smith'];
const JOBS: [string, string | null][] = [
  ['Plumber', 'Mike Torres'],
  ['HVAC Technician', 'Mike Torres'],
  ['Office Assistant', 'Dana Wu'],
  ['Customer Service Rep', 'Dana Wu'],
  ['Electrician', null],
  ['Site Supervisor', 'Raj Mehta'],
  ['Estimator', 'Lucy Ortega'],
];
const STATUSES = ['New candidate', 'Send Assessment', 'Assessment Completed', 'Interview Requested', 'Interview Scheduled', 'Offer Sent', 'Rejected'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** mulberry32: small, fast, deterministic. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A Status Date between 1 Sep and 30 Nov 2026, written in one of the supported formats. */
function writeDate(dayOffset: number, format: number): string {
  const d = new Date(Date.UTC(2026, 8, 1 + dayOffset));
  const [y, m, day] = [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()];
  if (format < 0.4) return `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (format < 0.65) return `${day} ${MONTHS[m]} ${y}`;
  if (format < 0.75) return `${day} ${MONTH_NAMES[m]} ${y}`;
  return `${m + 1}/${day}/${y}`;
}

export function generateLarge(): string {
  const rand = random(SEED);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const lines: string[] = [HEADER];
  let previous: string[] | null = null;

  for (let i = 0; lines.length <= LARGE_DATA_LINES; i++) {
    const first = pick(FIRST);
    const last = pick(LAST);
    const [job, manager] = pick(JOBS);
    const cells = [
      `${first} ${last}`,
      `${first}.${last}.${i}@example.com`.toLowerCase(),
      job,
      manager ?? '',
      pick(STATUSES),
      writeDate(Math.floor(rand() * 91), rand()),
      rand() < 0.3 ? '' : String(40 + Math.floor(rand() * 61)),
    ];

    // About 2% of lines are messy, one kind of mess each.
    if (rand() < 0.02) {
      const mess = Math.floor(rand() * 9);
      if (mess === 0) lines.push('');
      else if (mess === 1 && previous) lines.push(previous.join(','));
      else if (mess === 2 && previous) {
        // Same Application, different Status and Status Date.
        const conflict = [...previous];
        conflict[4] = pick(STATUSES);
        conflict[5] = writeDate(Math.floor(rand() * 91), 0);
        lines.push(conflict.join(','));
      } else if (mess === 3) lines.push([...cells.slice(0, 3), '', ...cells.slice(4)].join(','));
      else if (mess === 4) lines.push([...cells.slice(0, 5), '', cells[6]].join(','));
      else if (mess === 5) lines.push([...cells.slice(0, 5), 'TBD', cells[6]].join(','));
      else if (mess === 6) lines.push([...cells.slice(0, 4), pick(['On Hold', 'Hired']), ...cells.slice(5)].join(','));
      else if (mess === 7) lines.push([cells[0], '', ...cells.slice(2)].join(','));
      else lines.push([`  ${cells[0].toUpperCase()} `, ...cells.slice(1)].join(','));
      continue;
    }
    lines.push(cells.join(','));
    previous = cells;
  }
  return lines.join('\n') + '\n';
}

export const LARGE_PATH = resolve(fileURLToPath(new URL('.', import.meta.url)), '../src/core/fixtures/large.csv');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = generateLarge();
  writeFileSync(LARGE_PATH, text);
  console.log(`Wrote ${LARGE_PATH} (${(Buffer.byteLength(text) / 1024 / 1024).toFixed(2)} MB)`);
}
