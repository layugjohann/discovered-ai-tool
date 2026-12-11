import { formatLongDate, mondayOf } from './isoDate';
import type { EmailDraft, IsoDate, StuckItem, StuckList } from './types';

const CRLF = '\r\n';
const BOUNDARY = '=_stuck-candidates_alt';

interface CandidateGroup {
  name: string;
  email: string | null;
  items: StuckItem[];
}

/** Group items by Candidate, keeping the order of each Candidate's first item. */
function byCandidate(items: StuckItem[]): CandidateGroup[] {
  const groups = new Map<string, CandidateGroup>();
  for (const item of items) {
    const a = item.application;
    let group = groups.get(a.candidateKey);
    if (!group) {
      group = { name: a.candidateName, email: a.email, items: [] };
      groups.set(a.candidateKey, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}

const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();

const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);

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
  const subject = `Stuck candidates for ${manager} — week of ${week}`;
  const to = opts.to === null ? null : oneLine(opts.to) || null;
  const fromName = opts.fromName ? oneLine(opts.fromName) : '';

  const stuck = byCandidate(list.items);
  const undated = byCandidate(list.undated);
  const count = list.items.length;
  const intro =
    count > 0
      ? `${count === 1 ? 'This candidate has' : 'These candidates have'} been waiting too long for a next step (as of ${formatLongDate(opts.asOfDate)}).`
      : `No candidates are overdue this week, but some have no date recorded (as of ${formatLongDate(opts.asOfDate)}).`;
  const undatedHeading = 'Check these: no date recorded';
  const undatedIntro = "We can't tell how long these have been waiting. Please check whether they need action.";
  const signOff = 'Thanks';

  // Plain text
  const text: string[] = [`Hi ${firstName},`, '', intro];
  for (const c of stuck) {
    text.push('', candidateLine(c));
    for (const item of c.items) {
      text.push(`  - ${oneLine(item.application.jobTitle)}: ${item.reason} (${days(item.daysStuck ?? 0)})`);
      text.push(`    Next: ${item.nextAction}`);
    }
  }
  if (undated.length > 0) {
    text.push('', undatedHeading, undatedIntro);
    for (const c of undated) {
      text.push('', candidateLine(c));
      for (const item of c.items) {
        text.push(`  - ${oneLine(item.application.jobTitle)}: ${item.reason}`);
        text.push(`    Next: ${item.nextAction}`);
      }
    }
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
    `<p>${h(intro)}</p>`,
  ];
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
  if (undated.length > 0) {
    html.push(`<h3>${h(undatedHeading)}</h3>`, `<p>${h(undatedIntro)}</p>`);
    htmlCandidates(undated, false);
  }
  html.push(fromName ? `<p>${h(signOff)},<br>${h(fromName)}</p>` : `<p>${h(signOff)}.</p>`, '</body></html>');
  const htmlBody = html.join('\n') + '\n';

  return { to, subject, text: textBody, html: htmlBody, eml: buildEml(to, subject, textBody, htmlBody) };
}

function candidateLine(c: CandidateGroup): string {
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
