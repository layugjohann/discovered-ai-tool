import { describe, expect, it } from 'vitest';
import { defaultProfile, evaluate, renderEmail } from './index';
import type { Application, StuckList } from './index';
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
      'Stuck candidates for Mike Torres — week of Mon 30 Nov 2026',
    );
    // A mid-week As-of Date still names the Monday of that week.
    expect(renderEmail(mikeTorresList(), { asOfDate: '2026-12-03', to: null }).subject).toBe(
      'Stuck candidates for Mike Torres — week of Mon 30 Nov 2026',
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

  it('says "this candidate" when one Candidate is stuck on several jobs', () => {
    const list = mikeTorresList();
    const rosa = list.items.filter((i) => i.application.candidateName === 'Rosa Lopez');
    expect(rosa).toHaveLength(2);
    const { text } = renderEmail({ ...list, items: rosa, undated: [] }, { asOfDate: AS_OF, to: null });
    expect(text).toContain('This candidate has been waiting too long');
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
      expect(decoded).toBe('Stuck candidates for Zoë Ångström-Müller — week of Mon 30 Nov 2026');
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
