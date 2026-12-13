import { describe, expect, it, vi } from 'vitest';
import { defaultProfile, evaluate, parseExport, renderEmail } from './index';
import type { Application, ConflictItem, StuckItem, StuckList } from './index';
import { app, parsed } from '../test/fakeParseResult';

const AS_OF = '2026-11-30';

/** Mike Torres's Applications, modelled on docs/samples/sample_export.csv. */
function mikeTorresList(): StuckList {
  const mike = (candidateName: string, jobTitle: string, status: string, statusDate: string | null): Application =>
    app({ candidateName, jobTitle, status, statusDate, hiringManager: 'Mike Torres' });
  const report = evaluate(
    parsed([
      mike('Lena Lee', 'HVAC Technician', 'Interview Requested', null),
      mike('Carla Nguyen', 'HVAC Technician', 'Interview Scheduled', null),
      mike('Hana Lee', 'HVAC Technician', 'Send Assessment', '2026-11-12'),
      mike('Rosa Lopez', 'Plumber', 'Interview Scheduled', '2026-11-17'),
      mike('Rosa Lopez', 'HVAC Technician', 'Assessment Completed', '2026-11-12'),
      mike('Jade Lee', 'HVAC Technician', 'Rejected', '2026-11-27'),
      mike('Kai Brown', 'Plumber', 'Interview Requested', '2026-11-11'),
      mike('Hana Lopez', 'HVAC Technician', 'Send Assessment', '2026-11-25'),
      mike('Lena Lee', 'Plumber', 'Interview Requested', '2026-11-15'),
      mike('Pia Kim', 'Plumber', 'Assessment Completed', '2026-11-28'),
      mike('Ivan Santos', 'Plumber', 'Interview Scheduled', '2026-11-25'),
    ]),
    defaultProfile,
    { asOfDate: AS_OF },
  );
  return report.stuckLists[0];
}

const decodeParts = (eml: string) =>
  eml
    .split(/--=_stuck-candidates_alt\r\n/)
    .slice(1)
    .map((part) => {
      const [headers, body] = part.split('\r\n\r\n');
      return { headers, body: Buffer.from(body.replace(/--=_stuck-candidates_alt--\r\n$/, ''), 'base64').toString('utf8') };
    });

describe('renderEmail', () => {
  it('prints the text body for a sample-like Mike Torres list (for the reviewer)', () => {
    const draft = renderEmail(mikeTorresList(), { asOfDate: AS_OF, to: 'mike.torres@example.com', fromName: 'Office Manager' });
    process.stdout.write(`\n----- Subject: ${draft.subject}\n${draft.text}-----\n`);
    expect(draft.text).toContain('Hi Mike,');
  });

  it('subject names the Hiring Manager and the week', () => {
    expect(renderEmail(mikeTorresList(), { asOfDate: AS_OF, to: null }).subject).toBe(
      'Stuck Candidates for Mike Torres — week of Mon 30 Nov 2026',
    );
    // A mid-week As-of Date still names the Monday of that week.
    expect(renderEmail(mikeTorresList(), { asOfDate: '2026-12-03', to: null }).subject).toBe(
      'Stuck Candidates for Mike Torres — week of Mon 30 Nov 2026',
    );
    expect(renderEmail(mikeTorresList(), { asOfDate: '2026-12-06', to: null }).subject).toContain('Mon 30 Nov 2026');
  });

  it('lists each Candidate once with their jobs underneath, then the undated section, then a sign-off', () => {
    const { text } = renderEmail(mikeTorresList(), { asOfDate: AS_OF, to: null, fromName: 'Pat' });
    const lines = text.split('\n');
    expect(lines[0]).toBe('Hi Mike,');

    const rosa = lines.indexOf('Rosa Lopez (rosa.lopez@example.com)');
    expect(rosa).toBeGreaterThan(0);
    expect(lines.filter((l) => l.startsWith('Rosa Lopez'))).toHaveLength(1);
    expect(lines.slice(rosa + 1, rosa + 5)).toEqual([
      '  - HVAC Technician: Finished the assessment, nobody has called (18 days)',
      '    Next: Call the candidate',
      '  - Plumber: Interviewed, no decision recorded (13 days)',
      '    Next: Record the interview outcome: offer or reject',
    ]);

    // Lena Lee is stuck on one job and undated on another: once in each section.
    const check = lines.indexOf('Check these: no date recorded');
    expect(check).toBeGreaterThan(rosa);
    expect(lines.slice(0, check).filter((l) => l.startsWith('Lena Lee'))).toHaveLength(1);
    expect(lines.slice(check).filter((l) => l.startsWith('Lena Lee'))).toHaveLength(1);
    expect(lines.slice(check)).toContain('  - HVAC Technician: Invited to interview, never booked');

    // Not stuck: on-track and closed Applications are not mentioned.
    for (const name of ['Pia Kim', 'Jade Lee', 'Hana Lopez', 'Ivan Santos']) expect(text).not.toContain(name);

    expect(lines.slice(-3)).toEqual(['Thanks,', 'Pat', '']);
    expect(text).not.toMatch(/\b(null|undefined|threshold|status date)\b/i);
  });

  it('says "This Candidate" when one Candidate is stuck on several jobs', () => {
    const list = mikeTorresList();
    const rosa = list.items.filter((i) => i.application.candidateName === 'Rosa Lopez');
    expect(rosa).toHaveLength(2);
    const { text } = renderEmail({ ...list, items: rosa, undated: [] }, { asOfDate: AS_OF, to: null });
    expect(text).toContain('This Candidate has been waiting too long');
  });

  it('capitalises Candidate, and never says "overdue"', () => {
    const list = mikeTorresList();
    const several = renderEmail(list, { asOfDate: AS_OF, to: null }).text;
    expect(several).toContain('These Candidates have been waiting too long');
    const undatedOnly = renderEmail({ ...list, items: [] }, { asOfDate: AS_OF, to: null }).text;
    expect(undatedOnly).toContain('No Candidates are Stuck this week, but some have no date recorded');
    expect(several + undatedOnly).not.toMatch(/overdue/i);
  });

  it('leaves out the undated section when nothing is undated', () => {
    const list = mikeTorresList();
    const draft = renderEmail({ ...list, undated: [] }, { asOfDate: AS_OF, to: null });
    expect(draft.text).not.toContain('Check these');
    expect(draft.html).not.toContain('Check these');
    expect(draft.text.trimEnd().endsWith('Thanks.')).toBe(true);
  });

  it('HTML body has the same content', () => {
    const { html } = renderEmail(mikeTorresList(), { asOfDate: AS_OF, to: null });
    expect(html).toContain('<p>Hi Mike,</p>');
    expect(html).toContain('<strong>Rosa Lopez</strong>');
    expect(html).toContain('Finished the assessment, nobody has called (18 days)');
    expect(html).toContain('Next: Call the candidate');
    expect(html).toContain('<h3>Check these: no date recorded</h3>');
    expect(html.match(/<strong>Rosa Lopez<\/strong>/g)).toHaveLength(1);
  });

  it('HTML-escapes every Export value', () => {
    const evil = app({
      candidateName: '<script>alert(1)</script>',
      email: 'x"><img src=x>@example.com',
      jobTitle: 'Plumber & <b>Co</b>',
      status: 'Offer Sent',
      statusDate: '2026-11-01',
    });
    const list: StuckList = {
      hiringManager: '<i>Mike</i> Torres',
      items: [{ application: evil, outcome: 'stuck', reason: 'R <u>', daysStuck: 29, thresholdDays: 7, nextAction: 'N & go' }],
      undated: [],
      conflicting: [],
    };
    const { html, eml } = renderEmail(list, { asOfDate: AS_OF, to: null, fromName: '<Pat>' });
    expect(html).not.toMatch(/<script|<img|<b>|<i>|<u>|<Pat>/);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Plumber &amp; &lt;b&gt;Co&lt;/b&gt;');
    expect(html).toContain('x&quot;&gt;&lt;img src=x&gt;@example.com');
    expect(html).toContain('Hi &lt;i&gt;Mike&lt;/i&gt;');
    expect(decodeParts(eml)[1].body).toBe(html.replace(/\n/g, '\r\n'));
  });

  describe('eml', () => {
    it('is an unsent multipart/alternative UTF-8 message with CRLF line endings', () => {
      const draft = renderEmail(mikeTorresList(), { asOfDate: AS_OF, to: 'mike.torres@example.com' });
      const { eml } = draft;
      expect(eml.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
      for (const line of eml.split('\r\n')) expect(line.length).toBeLessThanOrEqual(78);
      expect(eml).toMatch(/^[\x00-\x7f]*$/);

      const [head] = eml.split('\r\n\r\n');
      const headers = head.split('\r\n');
      expect(headers[0]).toBe('X-Unsent: 1');
      expect(headers).toContain('To: mike.torres@example.com');
      expect(headers).toContain('MIME-Version: 1.0');
      expect(head).toContain('Content-Type: multipart/alternative; boundary="=_stuck-candidates_alt"');

      const parts = decodeParts(eml);
      expect(parts).toHaveLength(2);
      expect(parts[0].headers).toContain('Content-Type: text/plain; charset=UTF-8');
      expect(parts[0].headers).toContain('Content-Transfer-Encoding: base64');
      expect(parts[0].body).toBe(draft.text.replace(/\n/g, '\r\n'));
      expect(parts[1].headers).toContain('Content-Type: text/html; charset=UTF-8');
      expect(parts[1].body).toBe(draft.html.replace(/\n/g, '\r\n'));
      expect(eml.endsWith('--=_stuck-candidates_alt--\r\n')).toBe(true);
    });

    it('encodes a non-ASCII subject (RFC 2047) and it decodes back exactly', () => {
      const list = { ...mikeTorresList(), hiringManager: 'Zoë Ångström-Müller' };
      const draft = renderEmail(list, { asOfDate: AS_OF, to: null });
      const head = draft.eml.split('\r\n\r\n')[0];
      const subject = /^Subject: (.*(?:\r\n .*)*)/m.exec(head)![1];
      const decoded = subject
        .split('\r\n ')
        .map((w) => Buffer.from(/^=\?UTF-8\?B\?(.*)\?=$/.exec(w)![1], 'base64'))
        .reduce((a, b) => Buffer.concat([a, b]), Buffer.alloc(0))
        .toString('utf8');
      expect(decoded).toBe('Stuck Candidates for Zoë Ångström-Müller — week of Mon 30 Nov 2026');
      expect(draft.subject).toBe(decoded);
    });

    it('has no To: header when to is null', () => {
      const draft = renderEmail(mikeTorresList(), { asOfDate: AS_OF, to: null });
      expect(draft.to).toBeNull();
      expect(draft.eml.split('\r\n\r\n')[0]).not.toMatch(/^To:/im);
    });

    it('is a draft: no Date: or From: header (the mail client adds them)', () => {
      const draft = renderEmail(mikeTorresList(), { asOfDate: AS_OF, to: 'mike.torres@example.com', fromName: 'Pat' });
      const head = draft.eml.split('\r\n\r\n')[0];
      expect(head).not.toMatch(/^Date:/im);
      expect(head).not.toMatch(/^From:/im);
    });

    it('cannot be given extra headers through line breaks in Export values', () => {
      const list = { ...mikeTorresList(), hiringManager: 'Mike\r\nBcc: evil@example.com' };
      const draft = renderEmail(list, { asOfDate: AS_OF, to: 'a@example.com\r\nBcc: evil@example.com' });
      const head = draft.eml.split('\r\n\r\n')[0];
      expect(head).not.toMatch(/^Bcc:/im);
    });
  });
});

/** `count` Stuck (or Undated) items for different Candidates, longest-waiting first, Statuses taken in turn from `statuses`. */
function manyItems(count: number, outcome: 'stuck' | 'undated', statuses: string[]): StuckItem[] {
  return Array.from({ length: count }, (_, i) => {
    const n = String(i + 1).padStart(4, '0');
    const status = statuses[i % statuses.length];
    return {
      application: app({ candidateName: `Person ${n}`, status, statusDate: outcome === 'stuck' ? '2026-01-01' : null }),
      outcome,
      reason: `Reason for ${status}`,
      daysStuck: outcome === 'stuck' ? 10_000 - i : null,
      thresholdDays: 3,
      nextAction: 'Call the candidate',
    };
  });
}

const capped = (items: StuckItem[], undated: StuckItem[] = []) =>
  renderEmail({ hiringManager: 'Mike Torres', items, undated, conflicting: [] }, { asOfDate: AS_OF, to: null });

describe('renderEmail: the 50 cap', () => {
  it('names the 50 longest-waiting Stuck Applications, then counts the rest by Status, largest first', () => {
    const items = manyItems(60, 'stuck', ['Send Assessment', 'Interview Scheduled', 'Send Assessment', 'Offer Sent', 'Interview Scheduled']);
    const draft = capped(items);
    for (let i = 1; i <= 50; i++) expect(draft.text).toContain(`Person ${String(i).padStart(4, '0')} (`);
    for (let i = 51; i <= 60; i++) expect(draft.text).not.toContain(`Person ${String(i).padStart(4, '0')}`);
    // Items 51-60 (index 50-59): Statuses by i % 5 → 4 Send Assessment, 4 Interview Scheduled, 2 Offer Sent.
    const more = '…and 10 more Stuck Applications: 4 Interview Scheduled, 4 Send Assessment, 2 Offer Sent.';
    const lines = draft.text.split('\n');
    expect(lines).toContain(more);
    // The "more" line comes right after the last named Application.
    expect(lines.indexOf(more)).toBeGreaterThan(lines.findIndex((l) => l.startsWith('Person 0050')));
    expect(draft.html).toContain(`<p>${more}</p>`);
    expect(draft.html.match(/<strong>Person /g)).toHaveLength(50);
    expect(draft.text).not.toMatch(/full list/i);
    const parts = decodeParts(draft.eml);
    expect(parts[0].body).toBe(draft.text.replace(/\n/g, '\r\n'));
    expect(parts[1].body).toBe(draft.html.replace(/\n/g, '\r\n'));
  });

  it('has no "more" line for exactly 50', () => {
    const draft = capped(manyItems(50, 'stuck', ['Send Assessment']), manyItems(50, 'undated', ['Interview Requested']));
    expect(draft.text.match(/^Person /gm)).toHaveLength(100);
    expect(draft.text).not.toMatch(/more/);
    expect(draft.html).not.toMatch(/more/);
  });

  it('lists Undated Applications separately, capped at 50 with their own "more" line', () => {
    const undated = manyItems(53, 'undated', ['Interview Requested']);
    const draft = capped(manyItems(3, 'stuck', ['Offer Sent']), undated);
    const lines = draft.text.split('\n');
    const check = lines.indexOf('Check these: no date recorded');
    expect(lines.slice(check).filter((l) => l.startsWith('Person '))).toHaveLength(50);
    expect(lines.slice(check)).toContain('…and 3 more Undated Applications: 3 Interview Requested.');
    expect(lines.slice(0, check).some((l) => l.includes('more'))).toBe(false);
    expect(draft.html).toContain('<p>…and 3 more Undated Applications: 3 Interview Requested.</p>');
  });

  it('writes large counts with thousands separators and says "1 more" in the singular', () => {
    expect(capped(manyItems(1_077, 'stuck', ['Send Assessment', 'Offer Sent'])).text).toContain(
      '…and 1,027 more Stuck Applications: 514 Send Assessment, 513 Offer Sent.',
    );
    expect(capped(manyItems(51, 'stuck', ['Offer Sent'])).text).toContain('…and 1 more Stuck Application: 1 Offer Sent.');
  });

  it('counts Statuses written in different case as one, and leaves the Stuck List itself alone', () => {
    const items = manyItems(52, 'stuck', ['Offer Sent']);
    items[51].application = { ...items[51].application, status: 'offer sent' };
    const list: StuckList = { hiringManager: 'Mike Torres', items, undated: [], conflicting: [] };
    expect(renderEmail(list, { asOfDate: AS_OF, to: null }).text).toContain('…and 2 more Stuck Applications: 2 Offer Sent.');
    expect(list.items).toHaveLength(52);
  });

  it('orders Statuses with equal counts by name, the same way on every machine', () => {
    // Items 51-54: two Send Assessment, two Assessment Completed.
    const items = manyItems(54, 'stuck', ['Send Assessment', 'Assessment Completed']);
    const expected = '…and 4 more Stuck Applications: 2 Assessment Completed, 2 Send Assessment.';
    expect(capped(items).text).toContain(expected);
    // A machine whose locale sorted the other way round must not change the draft.
    const reversed = vi.spyOn(String.prototype, 'localeCompare').mockImplementation(function (this: string, other: string) {
      return this < other ? 1 : this > other ? -1 : 0;
    });
    try {
      expect(capped(items).text).toContain(expected);
    } finally {
      reversed.mockRestore();
    }
  });
});

describe('renderEmail: Conflicting Applications first (Issue 10)', () => {
  const HEADER = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
  /** Mike Torres's list from a small Export, through the public API. */
  const listFrom = (...lines: string[]): StuckList => {
    const parsedExport = parseExport([HEADER, ...lines].join('\n'), defaultProfile);
    return evaluate(parsedExport, defaultProfile, { asOfDate: AS_OF }).stuckLists[0];
  };
  const TARA = [
    'Tara Reyes,tara.reyes@example.com,HVAC Technician,Mike Torres,New candidate,30 Nov 2026,85',
    'Tara Reyes,tara.reyes@example.com,HVAC Technician,Mike Torres,Offer Sent,24 Nov 2026,85',
  ];
  const STUCK = 'Kai Brown,kai.brown@example.com,Plumber,Mike Torres,Interview Requested,11/11/2026,';
  const UNDATED = 'Lena Lee,lena.lee@example.com,HVAC Technician,Mike Torres,Interview Requested,,';
  const HEADING = 'Check these first: lines disagree in the export';
  const INTRO = "The export has different Statuses or dates for these. We haven't guessed which is right. Please check them in Discovered.";

  it('opens with the Conflicting Applications, laid out as in the Spec, before the Stuck section', () => {
    const draft = renderEmail(listFrom(...TARA, STUCK, UNDATED), { asOfDate: AS_OF, to: null });
    const lines = draft.text.split('\n');
    expect(lines.slice(0, 11)).toEqual([
      'Hi Mike,',
      '',
      HEADING,
      INTRO,
      '',
      'Tara Reyes (tara.reyes@example.com)',
      '  - HVAC Technician: the export has different Statuses for this job',
      '    · Offer Sent, 24 Nov 2026 (line 3)',
      '    · New candidate, 30 Nov 2026 (line 2)',
      '    Next: Check the current Status in Discovered. If an offer is out, follow up on it.',
      '',
    ]);
    expect(lines[11]).toBe('This Candidate has been waiting too long for a next step (as of Mon 30 Nov 2026).');
    expect(lines.indexOf('Kai Brown (kai.brown@example.com)')).toBeGreaterThan(11);
    expect(lines.indexOf('Check these: no date recorded')).toBeGreaterThan(lines.indexOf('Kai Brown (kai.brown@example.com)'));
    // No Days Stuck for a Conflicting Application.
    expect(lines.slice(5, 10).join('\n')).not.toMatch(/\bdays?\b/);
    expect(draft.text).not.toMatch(/overdue|\brow\b/i);
  });

  it('says "different dates" when only the Status Date differs, and shows undated and unreadable lines as written', () => {
    const { text } = renderEmail(
      listFrom(
        'Ann Ng,ann@example.com,Plumber,Mike Torres,Offer Sent,2026-11-01,',
        'Ann Ng,ann@example.com,Plumber,Mike Torres,Offer Sent,,',
        'Ann Ng,ann@example.com,Plumber,Mike Torres,Offer Sent,soon,',
        'Ann Ng,ann@example.com,Plumber,Mike Torres,Offer Sent,,',
      ),
      { asOfDate: AS_OF, to: null },
    );
    expect(text).toContain(
      [
        'Ann Ng (ann@example.com)',
        '  - Plumber: the export has different dates for this job',
        '    · Offer Sent, 1 Nov 2026 (line 2)',
        '    · Offer Sent, no date recorded (lines 3 and 5)',
        '    · Offer Sent, soon (line 4)',
        '    Next: Check the current Status in Discovered. If an offer is out, follow up on it.',
      ].join('\n'),
    );
  });

  it('replaces the Stuck intro when nothing is Stuck', () => {
    const only = renderEmail(listFrom(...TARA), { asOfDate: AS_OF, to: null }).text;
    expect(only).toContain('No Candidates are Stuck this week (as of Mon 30 Nov 2026).');
    expect(only).not.toContain('waiting too long');
    const withUndated = renderEmail(listFrom(...TARA, UNDATED), { asOfDate: AS_OF, to: null }).text;
    expect(withUndated).toContain('No Candidates are Stuck this week, but some have no date recorded (as of Mon 30 Nov 2026).');
    expect(withUndated.indexOf(HEADING)).toBeLessThan(withUndated.indexOf('No Candidates are Stuck'));
  });

  it('leaves the section out when there is nothing to check', () => {
    const draft = renderEmail(listFrom(STUCK), { asOfDate: AS_OF, to: null });
    expect(draft.text).not.toContain(HEADING);
    expect(draft.html).not.toContain(HEADING);
  });

  it('HTML and .eml say the same as the text', () => {
    const draft = renderEmail(listFrom(...TARA, STUCK), { asOfDate: AS_OF, to: null });
    expect(draft.html).toContain(`<h3>${HEADING}</h3>`);
    expect(draft.html).toContain('<li>Offer Sent, 24 Nov 2026 (line 3)</li>');
    expect(draft.html).toContain('HVAC Technician: the export has different Statuses for this job');
    expect(draft.html).toContain('Next: Check the current Status in Discovered. If an offer is out, follow up on it.');
    expect(draft.html.indexOf(HEADING)).toBeLessThan(draft.html.indexOf('<strong>Kai Brown</strong>'));
    const parts = decodeParts(draft.eml);
    expect(parts[0].body).toBe(draft.text.replace(/\n/g, '\r\n'));
    expect(parts[1].body).toBe(draft.html.replace(/\n/g, '\r\n'));
  });

  it('names at most 50, then "…and N more Conflicting Applications to check."', () => {
    const conflicting: ConflictItem[] = Array.from({ length: 53 }, (_, i) => ({
      application: app({
        candidateName: `Person ${String(i + 1).padStart(4, '0')}`,
        conflictingLines: [
          { lines: [2 * i + 2], status: 'Offer Sent', statusDate: '2026-11-01', rawDate: '2026-11-01', hiringManager: 'Mike Torres' },
          { lines: [2 * i + 3], status: 'Rejected', statusDate: '2026-11-02', rawDate: '2026-11-02', hiringManager: 'Mike Torres' },
        ],
      }),
      nextAction: 'Check the current Status in Discovered.',
    }));
    const list: StuckList = { hiringManager: 'Mike Torres', items: [], undated: [], conflicting };
    const draft = renderEmail(list, { asOfDate: AS_OF, to: null });
    expect(draft.text.match(/^Person /gm)).toHaveLength(50);
    expect(draft.text).not.toContain('Person 0051');
    expect(draft.text).toContain('…and 3 more Conflicting Applications to check.');
    expect(draft.html).toContain('<p>…and 3 more Conflicting Applications to check.</p>');
    expect(draft.html.match(/<strong>Person /g)).toHaveLength(50);
    const one = renderEmail({ ...list, conflicting: conflicting.slice(0, 51) }, { asOfDate: AS_OF, to: null });
    expect(one.text).toContain('…and 1 more Conflicting Application to check.');
    const fifty = renderEmail({ ...list, conflicting: conflicting.slice(0, 50) }, { asOfDate: AS_OF, to: null });
    expect(fifty.text).not.toMatch(/more Conflicting/);
    expect(list.conflicting).toHaveLength(53);
  });
});
