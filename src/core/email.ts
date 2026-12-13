import { formatLongDate, mondayOf } from './isoDate';
import { displayDate } from './parse/dates';
import type { Application, ConflictingLine, EmailDraft, IsoDate, StuckItem, StuckList } from './types';

const CRLF = '\r\n';

/** The draft names at most this many Conflicting, this many Stuck and this many Undated Applications. */
const EMAIL_CAP = 50;
const BOUNDARY = '=_stuck-candidates_alt';

interface CandidateGroup<T = StuckItem> {
  name: string;
  email: string | null;
  items: T[];
}

/** Group items by Candidate, keeping the order of each Candidate's first item. */
function byCandidate<T extends { application: Application }>(items: T[]): CandidateGroup<T>[] {
  const groups = new Map<string, CandidateGroup<T>>();
  for (const item of items) {
    const { candidateKey, candidateName, email } = item.application;
    let group = groups.get(candidateKey);
    if (!group) {
      group = { name: candidateName, email, items: [] };
      groups.set(candidateKey, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}

/** "2,527": digits grouped by thousands, without depending on the machine's locale. */
const count = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * "…and 10 more Stuck Applications: 4 Interview Scheduled, 4 Send Assessment, 2 Offer Sent."
 * Statuses ordered by count, largest first (ties by name); null when nothing is left over.
 */
function moreLine(rest: StuckItem[], what: string): string | null {
  if (rest.length === 0) return null;
  const byStatus = new Map<string, { status: string; key: string; n: number }>();
  for (const item of rest) {
    const status = oneLine(item.application.status);
    const key = status.toLowerCase();
    const entry = byStatus.get(key) ?? { status, key, n: 0 };
    entry.n++;
    byStatus.set(key, entry);
  }
  const statuses = [...byStatus.values()]
    .sort((a, b) => b.n - a.n || byName(a.key, b.key))
    .map((s) => `${count(s.n)} ${s.status}`);
  return `…and ${count(rest.length)} more ${what}${rest.length === 1 ? '' : 's'}: ${statuses.join(', ')}.`;
}

/** Compares by UTF-16 code units, not `localeCompare`, so the draft is the same on every machine (as `count` is). */
const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();

const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);

/** "the export has different Statuses for this job", or "…different dates…" when only the Status Date differs. */
function whatDisagrees(app: Application): string {
  const statuses = new Set((app.conflictingLines ?? []).map((l) => oneLine(l.status).toLowerCase()));
  return `the export has different ${statuses.size > 1 ? 'Statuses' : 'dates'} for this job`;
}

/** "Offer Sent, 24 Nov 2026 (line 25)"; "…, no date recorded (line 9)"; an unreadable date as written. */
function describeLine(line: ConflictingLine): string {
  const status = oneLine(line.status) || 'no Status';
  const when = line.statusDate ? displayDate(line.statusDate) : oneLine(line.rawDate) || 'no date recorded';
  const which = line.lines.length === 1 ? `line ${line.lines[0]}` : `lines ${line.lines.slice(0, -1).join(', ')} and ${line.lines.at(-1)}`;
  return `${status}, ${when} (${which})`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderEmail(
  list: StuckList,
  opts: { asOfDate: IsoDate; to: string | null; fromName?: string },
): EmailDraft {
  const manager = oneLine(list.hiringManager);
  const firstName = manager.split(' ')[0] || manager;
  const week = formatLongDate(mondayOf(opts.asOfDate));
  const subject = `Stuck Candidates for ${manager} — week of ${week}`;
  const to = opts.to === null ? null : oneLine(opts.to) || null;
  const fromName = opts.fromName ? oneLine(opts.fromName) : '';

  // The draft is capped; the page shows every Application. StuckList.items is already longest-waiting first.
  const conflicting = byCandidate(list.conflicting.slice(0, EMAIL_CAP));
  const moreConflicting = list.conflicting.length > EMAIL_CAP ? moreConflictingLine(list.conflicting.length - EMAIL_CAP) : null;
  const stuck = byCandidate(list.items.slice(0, EMAIL_CAP));
  const undated = byCandidate(list.undated.slice(0, EMAIL_CAP));
  const moreStuck = moreLine(list.items.slice(EMAIL_CAP), 'Stuck Application');
  const moreUndated = moreLine(list.undated.slice(EMAIL_CAP), 'Undated Application');
  const asOf = formatLongDate(opts.asOfDate);
  const intro =
    stuck.length > 0
      ? `${stuck.length === 1 ? 'This Candidate has' : 'These Candidates have'} been waiting too long for a next step (as of ${asOf}).`
      : undated.length > 0
        ? `No Candidates are Stuck this week, but some have no date recorded (as of ${asOf}).`
        : `No Candidates are Stuck this week (as of ${asOf}).`;
  const conflictHeading = 'Check these first: lines disagree in the export';
  const conflictIntro =
    "The export has different Statuses or dates for these. We haven't guessed which is right. Please check them in Discovered.";
  const undatedHeading = 'Check these: no date recorded';
  const undatedIntro = "We can't tell how long these have been waiting. Please check whether they need action.";
  const signOff = 'Thanks';

  // Plain text
  const text: string[] = [`Hi ${firstName},`];
  if (conflicting.length > 0) {
    text.push('', conflictHeading, conflictIntro);
    for (const c of conflicting) {
      text.push('', candidateLine(c));
      for (const item of c.items) {
        text.push(`  - ${oneLine(item.application.jobTitle)}: ${whatDisagrees(item.application)}`);
        for (const line of item.application.conflictingLines ?? []) text.push(`    · ${describeLine(line)}`);
        text.push(`    Next: ${item.nextAction}`);
      }
    }
    if (moreConflicting) text.push('', moreConflicting);
  }
  text.push('', intro);
  for (const c of stuck) {
    text.push('', candidateLine(c));
    for (const item of c.items) {
      text.push(`  - ${oneLine(item.application.jobTitle)}: ${item.reason} (${days(item.daysStuck ?? 0)})`);
      text.push(`    Next: ${item.nextAction}`);
    }
  }
  if (moreStuck) text.push('', moreStuck);
  if (undated.length > 0) {
    text.push('', undatedHeading, undatedIntro);
    for (const c of undated) {
      text.push('', candidateLine(c));
      for (const item of c.items) {
        text.push(`  - ${oneLine(item.application.jobTitle)}: ${item.reason}`);
        text.push(`    Next: ${item.nextAction}`);
      }
    }
    if (moreUndated) text.push('', moreUndated);
  }
  text.push('', fromName ? `${signOff},` : `${signOff}.`);
  if (fromName) text.push(fromName);
  const textBody = text.join('\n') + '\n';

  // HTML
  const h = escapeHtml;
  const html: string[] = [
    '<!DOCTYPE html>',
    '<html><head><meta charset="utf-8"></head>',
    '<body style="font-family: Arial, sans-serif; font-size: 14px; color: #222;">',
    `<p>Hi ${h(firstName)},</p>`,
  ];
  if (conflicting.length > 0) {
    html.push(`<h3>${h(conflictHeading)}</h3>`, `<p>${h(conflictIntro)}</p>`, '<ul>');
    for (const c of conflicting) {
      html.push(`<li><strong>${h(oneLine(c.name))}</strong>${c.email ? ` (${h(oneLine(c.email))})` : ''}<ul>`);
      for (const item of c.items) {
        html.push(`<li>${h(oneLine(item.application.jobTitle))}: ${h(whatDisagrees(item.application))}<ul>`);
        for (const line of item.application.conflictingLines ?? []) html.push(`<li>${h(describeLine(line))}</li>`);
        html.push(`</ul>Next: ${h(item.nextAction)}</li>`);
      }
      html.push('</ul></li>');
    }
    html.push('</ul>');
    if (moreConflicting) html.push(`<p>${h(moreConflicting)}</p>`);
  }
  html.push(`<p>${h(intro)}</p>`);
  const htmlCandidates = (groups: CandidateGroup[], dated: boolean) => {
    html.push('<ul>');
    for (const c of groups) {
      html.push(`<li><strong>${h(oneLine(c.name))}</strong>${c.email ? ` (${h(oneLine(c.email))})` : ''}<ul>`);
      for (const item of c.items) {
        const when = dated ? ` (${h(days(item.daysStuck ?? 0))})` : '';
        html.push(
          `<li>${h(oneLine(item.application.jobTitle))}: ${h(item.reason)}${when}<br>Next: ${h(item.nextAction)}</li>`,
        );
      }
      html.push('</ul></li>');
    }
    html.push('</ul>');
  };
  if (stuck.length > 0) htmlCandidates(stuck, true);
  if (moreStuck) html.push(`<p>${h(moreStuck)}</p>`);
  if (undated.length > 0) {
    html.push(`<h3>${h(undatedHeading)}</h3>`, `<p>${h(undatedIntro)}</p>`);
    htmlCandidates(undated, false);
    if (moreUndated) html.push(`<p>${h(moreUndated)}</p>`);
  }
  html.push(fromName ? `<p>${h(signOff)},<br>${h(fromName)}</p>` : `<p>${h(signOff)}.</p>`, '</body></html>');
  const htmlBody = html.join('\n') + '\n';

  return { to, subject, text: textBody, html: htmlBody, eml: buildEml(to, subject, textBody, htmlBody) };
}

function moreConflictingLine(n: number): string {
  return `…and ${count(n)} more Conflicting Application${n === 1 ? '' : 's'} to check.`;
}

function candidateLine(c: CandidateGroup<unknown>): string {
  return c.email ? `${oneLine(c.name)} (${oneLine(c.email)})` : oneLine(c.name);
}

// ---------- Unsent .eml draft (MIME; no Date/From, the mail client adds them) ----------

function buildEml(to: string | null, subject: string, text: string, html: string): string {
  const headers = ['X-Unsent: 1'];
  if (to !== null) headers.push(`To: ${to}`);
  headers.push(
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${BOUNDARY}"`,
  );
  const part = (type: string, body: string) => [
    `--${BOUNDARY}`,
    `Content-Type: ${type}; charset=UTF-8`,
    'Content-Transfer-Encoding: base64',
    '',
    wrap(base64(utf8(body.replace(/\r?\n/g, CRLF))), 76),
  ];
  return [
    ...headers,
    '',
    ...part('text/plain', text),
    ...part('text/html', html),
    `--${BOUNDARY}--`,
    '',
  ].join(CRLF);
}

/** RFC 2047 encoded-words for non-ASCII header values, folded so no line is too long. */
function encodeHeader(value: string): string {
  if (/^[\x20-\x7e]*$/.test(value)) return value;
  const words: string[] = [];
  let chunk = '';
  for (const ch of value) {
    if (utf8(chunk + ch).length > 39) {
      words.push(chunk);
      chunk = '';
    }
    chunk += ch;
  }
  if (chunk) words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${base64(utf8(w))}?=`).join(`${CRLF} `);
}

const utf8 = (s: string) => new TextEncoder().encode(s);

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += b === undefined ? '=' : B64[(n >> 6) & 63];
    out += c === undefined ? '=' : B64[n & 63];
  }
  return out;
}

function wrap(s: string, width: number): string {
  const lines: string[] = [];
  for (let i = 0; i < s.length; i += width) lines.push(s.slice(i, i + width));
  return lines.join(CRLF);
}
