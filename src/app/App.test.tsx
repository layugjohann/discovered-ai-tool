// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as core from '../core';
import App from './App';
import { MANAGER_EMAILS_KEY } from './storage';

// Wrap the real core so we can count calls; behaviour is unchanged.
vi.mock('../core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../core')>();
  return { ...actual, parseExport: vi.fn(actual.parseExport), evaluate: vi.fn(actual.evaluate) };
});

const SAMPLE = readFileSync(resolve(__dirname, '../../docs/samples/sample_export.csv'), 'utf8');
const TODAY = '2026-12-11';
const HEADER = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date';

function csv(text: string, name = 'sample_export.csv') {
  return new File([text], name, { type: 'text/csv' });
}

function drop(file: File) {
  fireEvent.drop(screen.getByRole('button', { name: /drop your discovered export/i }), {
    dataTransfer: { files: [file] },
  });
}

/** Renders the page and drops a file; resolves once the workspace is showing. */
async function load(text: string, name = 'sample_export.csv') {
  render(<App today={() => TODAY} />);
  drop(csv(text, name));
  await screen.findByRole('navigation', { name: 'Lists' });
}

const dropSample = () => load(SAMPLE);

const sidebar = () => screen.getByRole('navigation', { name: 'Lists' });
const sidebarItem = (name: string | RegExp) =>
  within(sidebar()).getByRole('button', { name: typeof name === 'string' ? new RegExp(`^${name}`) : name });
const managerPage = (name: string) => screen.getByRole('article', { name: `Stuck List for ${name}` });
const unassignedPage = () => screen.getByRole('region', { name: 'Unassigned List' });
const asOfChip = () => screen.getByRole('button', { name: /^As of/ });

/** `n` Stuck Applications for one Hiring Manager, longest-waiting first. */
function manyStuck(n: number, manager = 'Mike Torres') {
  const lines = [HEADER];
  for (let i = 1; i <= n; i++) {
    const day = String(1 + (i % 28)).padStart(2, '0');
    lines.push(`Person ${String(i).padStart(3, '0')},p${i}@example.com,Plumber,${manager},Offer Sent,2026-10-${day}`);
  }
  lines.push(`Last One,last@example.com,Plumber,${manager},New candidate,2026-11-30`);
  return lines.join('\n');
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(core.parseExport).mockClear();
  vi.mocked(core.evaluate).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('start screen', () => {
  it('explains the tool, says the file stays here, and offers the sample', () => {
    render(<App today={() => TODAY} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Stuck Candidates' })).toBeTruthy();
    expect(screen.getByText(/Your file never leaves this computer/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try it with the sample file' })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('the sample button loads the bundled sample', async () => {
    const user = userEvent.setup();
    render(<App today={() => TODAY} />);
    await user.click(screen.getByRole('button', { name: 'Try it with the sample file' }));
    expect(sidebarItem('Dana Wu')).toBeTruthy();
    expect(sidebarItem('Mike Torres')).toBeTruthy();
    expect(screen.getByText('sample_export.csv')).toBeTruthy();
    expect(vi.mocked(core.parseExport).mock.calls[0][0]).toBe(SAMPLE);
  });

  it('drop an empty file: explains it in plain English and shows no lists', async () => {
    render(<App today={() => TODAY} />);
    drop(csv('', 'empty.csv'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/empty|nothing/i);
    expect(alert.textContent).not.toMatch(/null|parse|invalid/i);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('drop a file that is not a CSV: explains it in plain English', async () => {
    render(<App today={() => TODAY} />);
    drop(new File(['x'], 'export.xlsx', { type: 'application/vnd.ms-excel' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Excel');
    expect(core.parseExport).not.toHaveBeenCalled();
  });

  it('a missing required column: says every line was skipped, as a range', async () => {
    render(<App today={() => TODAY} />);
    drop(csv(['Candidate Name,Email', 'Ada,ada@example.com', 'Bo,bo@example.com', 'Cy,cy@example.com'].join('\n'), 'x.csv'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('All 3 lines skipped (lines 2–4).');
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('the drop zone is focusable and opens the file chooser from the keyboard', async () => {
    const user = userEvent.setup();
    render(<App today={() => TODAY} />);
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /drop your discovered export/i }));
    await user.keyboard('{Enter}');
    expect(click).toHaveBeenCalled();
  });

  it('Change file goes back to the start screen', async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.click(screen.getByRole('button', { name: 'Change file' }));
    expect(screen.getByRole('button', { name: /drop your discovered export/i })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});

describe('workspace', () => {
  it('drop the sample: the headline, both Hiring Managers in the sidebar, and the first one on screen', async () => {
    await dropSample();
    expect(screen.getByText(/Applications are waiting on 2 Hiring Managers\./)).toBeTruthy();
    expect(sidebarItem('Dana Wu')).toBeTruthy();
    expect(sidebarItem('Mike Torres')).toBeTruthy();
    expect(sidebarItem('Unassigned List')).toBeTruthy();
    expect(sidebarItem('Data Check')).toBeTruthy();
    expect(sidebarItem('Rules')).toBeTruthy();
    // One Stuck List on screen at a time.
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(managerPage('Dana Wu')).toBeTruthy();
    expect(sidebarItem('Dana Wu').getAttribute('aria-current')).toBe('page');
    expect(asOfChip().textContent).toContain('Mon 30 Nov 2026');
    expect(screen.getByText('lines read').nextSibling?.textContent).toBe('47');
  });

  it("the Undated section's sentence reads correctly: no count in front of 'these'", async () => {
    await dropSample();
    // Dana Wu has 2 Undated Applications in the sample.
    expect(managerPage('Dana Wu').textContent).toContain("We can't tell how long these Applications have been waiting.");
  });

  it('selecting a manager in the sidebar shows only their list', async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.click(sidebarItem('Mike Torres'));
    expect(screen.getAllByRole('article')).toHaveLength(1);
    const mike = managerPage('Mike Torres');
    expect(screen.queryByRole('article', { name: 'Stuck List for Dana Wu' })).toBeNull();
    expect(sidebarItem('Mike Torres').getAttribute('aria-current')).toBe('page');
    expect(sidebarItem('Dana Wu').getAttribute('aria-current')).toBeNull();
    expect(within(mike).getByRole('heading', { name: 'Check these: no date recorded' })).toBeTruthy();
  });

  it('on a narrow screen the same pages are in a select', async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.selectOptions(screen.getByLabelText('Show'), screen.getByRole('option', { name: /^Data Check/ }));
    expect(screen.getByRole('region', { name: 'Data Check' })).toBeTruthy();
  });

  it('shows Days Stuck as a fact with its Threshold, and groups a Candidate with several jobs', async () => {
    await load(
      [
        HEADER,
        'Ada Example,ada@example.com,Plumber,Mike Torres,Assessment Completed,2026-11-01',
        'Ada Example,ada@example.com,HVAC Technician,Mike Torres,Offer Sent,2026-11-02',
        'Bo Example,bo@example.com,Plumber,Mike Torres,New candidate,2026-11-30',
      ].join('\n'),
      'two-jobs.csv',
    );
    const table = within(managerPage('Mike Torres')).getByRole('table', { name: 'Stuck Applications for Mike Torres' });
    expect(within(table).getByText('(2 jobs)')).toBeTruthy();
    expect(within(table).getAllByRole('rowheader')).toHaveLength(1);
    expect(within(table).getAllByText('Ada Example')).toHaveLength(1);
    const first = within(table).getAllByRole('row')[1];
    expect(first.textContent).toContain('29 days · Threshold 3');
    expect(document.body.textContent).not.toMatch(/overdue|limit|stale/i);
  });

  it('"Show 50 more" pages through a list of more than 50', async () => {
    const user = userEvent.setup();
    await load(manyStuck(120), 'many.csv');
    const table = () => within(managerPage('Mike Torres')).getByRole('table', { name: 'Stuck Applications for Mike Torres' });
    const rows = () => within(table()).getAllByRole('row').length - 1;
    expect(rows()).toBe(50);
    expect(screen.getByText('Showing 50 of 120. The email names these 50 and counts the rest.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Show 50 more' }));
    expect(rows()).toBe(100);
    expect(screen.getByText('Showing 100 of 120. The email names the first 50 and counts the rest.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Show 20 more' }));
    expect(rows()).toBe(120);
    expect(screen.queryByRole('button', { name: /^Show \d+ more$/ })).toBeNull();
  });

  it('the first 50 shown are exactly the 50 the email names, even when a Candidate has jobs on both sides', async () => {
    // p1 waits longest on Plumber and has a second job ranked last: grouping it under p1 would push
    // the 50th-longest wait off the first page.
    const text = manyStuck(60) + '\nPerson 001,p1@example.com,Electrician,Mike Torres,Offer Sent,2026-11-20';
    await load(text, 'boundary.csv');
    const report = vi.mocked(core.evaluate).mock.results.at(-1)!.value as core.Report;
    const list = report.stuckLists.find((l) => l.hiringManager === 'Mike Torres')!;
    const emailed = list.items.slice(0, 50).map((i) => i.application.jobTitle + ' ' + i.application.candidateName);
    const table = within(managerPage('Mike Torres')).getByRole('table', { name: 'Stuck Applications for Mike Torres' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(50);
    expect(within(table).queryByText('Electrician')).toBeNull();
    expect(within(table).getAllByRole('rowheader')).toHaveLength(emailed.length);
    expect(core.renderEmail(list, { asOfDate: report.asOfDate, to: null }).text).not.toContain('Electrician');
  });

  it('the Email preview tab shows To, Subject and exactly the HTML renderEmail produces, sandboxed', async () => {
    const user = userEvent.setup();
    localStorage.setItem(MANAGER_EMAILS_KEY, JSON.stringify({ 'dana wu': 'dana@example.com' }));
    await dropSample();
    const dana = managerPage('Dana Wu');
    await user.click(within(dana).getByRole('tab', { name: 'Email preview' }));
    expect(within(dana).getByRole('tab', { name: 'Email preview' }).getAttribute('aria-selected')).toBe('true');
    const report = vi.mocked(core.evaluate).mock.results.at(-1)!.value as core.Report;
    const list = report.stuckLists.find((l) => l.hiringManager === 'Dana Wu')!;
    const expected = core.renderEmail(list, { asOfDate: '2026-11-30', to: 'dana@example.com' });
    const panel = within(dana).getByRole('tabpanel');
    expect(within(panel).getByText('dana@example.com')).toBeTruthy();
    expect(within(panel).getByText(expected.subject)).toBeTruthy();
    const frame = within(panel).getByTitle('Email draft for Dana Wu') as HTMLIFrameElement;
    expect(frame.getAttribute('sandbox')).toBe('');
    expect(frame.getAttribute('srcdoc')).toBe(expected.html);
  });

  it('the tabs move with the arrow keys', async () => {
    const user = userEvent.setup();
    await dropSample();
    const dana = managerPage('Dana Wu');
    within(dana).getByRole('tab', { name: /^Candidates/ }).focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(within(dana).getByRole('tab', { name: 'Email preview' }));
    expect(within(dana).getByTitle('Email draft for Dana Wu')).toBeTruthy();
    await user.keyboard('{ArrowLeft}');
    expect(within(dana).getByRole('table', { name: 'Stuck Applications for Dana Wu' })).toBeTruthy();
  });

  it('downloads the .eml from renderEmail, addressed to the saved manager email, and marks the manager Drafted', async () => {
    const user = userEvent.setup();
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blobs.push(b as Blob);
      return 'blob:local';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await dropSample();
    const dana = managerPage('Dana Wu');
    expect(within(dana).getByText(/No email address yet/)).toBeTruthy();
    expect(sidebarItem('Dana Wu').textContent).not.toContain('Drafted');
    expect(sidebarItem('Dana Wu').textContent).toContain('no email address yet');
    await user.type(within(dana).getByLabelText('Email address for Dana Wu'), 'dana.wu@example.com');
    expect(within(dana).queryByText(/No email address yet/)).toBeNull();
    expect(sidebarItem('Dana Wu').textContent).not.toContain('no email address yet');
    expect(JSON.parse(localStorage.getItem(MANAGER_EMAILS_KEY)!)).toEqual({ 'dana wu': 'dana.wu@example.com' });

    await user.click(within(dana).getByRole('button', { name: 'Download email draft' }));
    expect(blobs).toHaveLength(1);
    const report = vi.mocked(core.evaluate).mock.results.at(-1)!.value as core.Report;
    const list = report.stuckLists.find((l) => l.hiringManager === 'Dana Wu')!;
    const expected = core.renderEmail(list, { asOfDate: '2026-11-30', to: 'dana.wu@example.com' });
    expect(await blobs[0].text()).toBe(expected.eml);
    expect(expected.eml).toContain('To: dana.wu@example.com');

    expect(sidebarItem('Dana Wu').textContent).toContain('✓ Drafted');
    expect(sidebarItem('Mike Torres').textContent).not.toContain('Drafted');

    // Kept in memory only: a new file starts with nothing drafted.
    await user.click(screen.getByRole('button', { name: 'Change file' }));
    drop(csv(SAMPLE));
    await screen.findByRole('navigation', { name: 'Lists' });
    expect(sidebarItem('Dana Wu').textContent).not.toContain('Drafted');
  });

  it('remembers a manager email from an earlier visit', async () => {
    const user = userEvent.setup();
    localStorage.setItem(MANAGER_EMAILS_KEY, JSON.stringify({ 'mike torres': 'mike@example.com' }));
    await dropSample();
    await user.click(sidebarItem('Mike Torres'));
    const mike = managerPage('Mike Torres');
    expect((within(mike).getByLabelText('Email address for Mike Torres') as HTMLInputElement).value).toBe('mike@example.com');
  });

  it('copies the email text and marks the manager Drafted', async () => {
    const user = userEvent.setup();
    await dropSample();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const dana = managerPage('Dana Wu');
    await user.click(within(dana).getByRole('button', { name: 'Copy email text' }));
    await waitFor(() => expect(within(dana).getByText(/Copied/)).toBeTruthy());
    expect(writeText.mock.calls[0][0]).toMatch(/^Hi Dana,/);
    expect(sidebarItem('Dana Wu').textContent).toContain('✓ Drafted');

    // The copied text no longer matches once the As-of Date changes, so the message goes away.
    await user.click(asOfChip());
    await user.click(screen.getByRole('radio', { name: /^Today/ }));
    expect(within(managerPage('Dana Wu')).queryByText(/Copied/)).toBeNull();
  });
});

describe('Conflicting Applications (Issue 10)', () => {
  const HEADING = 'Check these first: lines disagree in the export';

  it("Mike Torres's Candidates tab lists them first, with what each line says and the Next Action", async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.click(sidebarItem('Mike Torres'));
    const mike = managerPage('Mike Torres');
    const heading = within(mike).getByRole('heading', { name: HEADING });
    const stuckTable = within(mike).getByRole('table', { name: 'Stuck Applications for Mike Torres' });
    // The section comes before the Stuck table.
    expect(heading.compareDocumentPosition(stuckTable) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const table = within(mike).getByRole('table', { name: 'Conflicting Applications for Mike Torres' });
    const tara = within(table).getByRole('row', { name: /Tara Reyes/ });
    expect(tara.textContent).toContain('HVAC Technician');
    expect(tara.textContent).toContain('Offer Sent');
    expect(tara.textContent).toContain('24 Nov 2026');
    expect(tara.textContent).toContain('Line 25');
    expect(tara.textContent).toContain('New candidate');
    expect(tara.textContent).toContain('Line 24');
    expect(tara.textContent).toContain('Check the current Status in Discovered. If an offer is out, follow up on it.');
    expect(within(table).getByRole('row', { name: /Rosa Lopez/ }).textContent).toContain('Line 48');
    expect(mike.textContent).toContain('2 to check: lines disagree');
    expect(mike.textContent).not.toMatch(/\brows?\b|overdue|stale|\blimit/i);
  });

  it("words the intro as the email does, and keeps each line's label on one line (Issue 11)", async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.click(sidebarItem('Mike Torres'));
    const mike = managerPage('Mike Torres');
    expect(mike.textContent).toContain(
      "The export has different Statuses or dates for these. We haven't guessed which is right. Please check them in Discovered.",
    );
    const table = within(mike).getByRole('table', { name: 'Conflicting Applications for Mike Torres' });
    const label = within(table).getByText(/Line 6$/);
    expect(label.className).toContain('whitespace-nowrap');
  });

  it('the sidebar counts and the one-line summary include them', async () => {
    await dropSample();
    // Mike Torres: 4 Stuck, 2 Undated, 2 Conflicting.
    expect(sidebarItem('Mike Torres').textContent).toMatch(/8$/);
    expect(screen.getByText('to check: lines disagree').nextSibling?.textContent).toBe('2');
  });

  it('the Unassigned List shows a Conflicting Application with no Hiring Manager, with each line', async () => {
    const user = userEvent.setup();
    await load(
      [
        HEADER,
        'Ann Ng,ann@example.com,Roofer,,Offer Sent,2026-11-01',
        'Ann Ng,ann@example.com,Roofer,,Rejected,',
        'Bo Li,bo@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01',
      ].join('\n'),
      'conflict.csv',
    );
    expect(sidebarItem('Unassigned List').textContent).toMatch(/1$/);
    await user.click(sidebarItem('Unassigned List'));
    const roofer = within(unassignedPage()).getByRole('region', { name: 'Roofer' });
    expect(within(roofer).getByRole('heading', { name: HEADING })).toBeTruthy();
    const row = within(roofer).getByRole('row', { name: /Ann Ng/ });
    expect(row.textContent).toContain('Offer Sent');
    expect(row.textContent).toContain('1 Nov 2026');
    expect(row.textContent).toContain('no date recorded');
    expect(row.textContent).toContain('Line 3');

    // Assigning the job moves it onto that manager's list, first.
    await user.type(within(roofer).getByLabelText(/Choose a Hiring Manager/), 'Dana Wu');
    await user.click(within(roofer).getByRole('button', { name: 'Assign' }));
    expect(sidebarItem('Unassigned List').textContent).toMatch(/0$/);
    await user.click(sidebarItem('Dana Wu'));
    expect(within(managerPage('Dana Wu')).getByRole('heading', { name: HEADING })).toBeTruthy();
  });

  it('a manager whose only Application is conflicting still gets a page and an email', async () => {
    const user = userEvent.setup();
    await load([HEADER, 'Ann Ng,ann@example.com,Roofer,Sam Example,Offer Sent,2026-11-01', 'Ann Ng,ann@example.com,Roofer,Sam Example,Rejected,2026-11-03'].join('\n'), 'one.csv');
    expect(screen.getByText(/1 Application is waiting on 1 Hiring Manager\./)).toBeTruthy();
    const page = managerPage('Sam Example');
    expect(within(page).getByRole('heading', { name: HEADING })).toBeTruthy();
    await user.click(within(page).getByRole('tab', { name: 'Email preview' }));
    const frame = within(page).getByTitle('Email draft for Sam Example') as HTMLIFrameElement;
    expect(frame.getAttribute('srcdoc')).toContain(HEADING);
  });
});

describe('As-of Date', () => {
  it('the popover offers newest Status Date, today and a picked date; evaluate re-runs without reading the file again', async () => {
    const user = userEvent.setup();
    await dropSample();
    const evaluations = vi.mocked(core.evaluate).mock.calls.length;
    expect(screen.queryByText(/may be out of date/)).toBeNull();
    expect(asOfChip().getAttribute('aria-expanded')).toBe('false');

    await user.click(asOfChip());
    const dialog = screen.getByRole('dialog', { name: 'As-of Date' });
    expect((within(dialog).getByRole('radio', { name: /^Newest Status Date/ }) as HTMLInputElement).checked).toBe(true);
    expect(document.activeElement).toBe(within(dialog).getByRole('radio', { name: /^Newest Status Date/ }));

    await user.click(within(dialog).getByRole('radio', { name: /^Today/ }));
    expect(asOfChip().textContent).toContain('Fri 11 Dec 2026');
    expect(asOfChip().textContent).toContain('(today)');
    expect(screen.getByText(/may be out of date/)).toBeTruthy();

    fireEvent.change(within(dialog).getByLabelText('Pick a date'), { target: { value: '2026-12-01' } });
    expect(asOfChip().textContent).toContain('Tue 1 Dec 2026');
    expect(asOfChip().textContent).toContain('(the date you picked)');
    expect((within(dialog).getByRole('radio', { name: 'A date you pick' }) as HTMLInputElement).checked).toBe(true);

    await user.click(within(dialog).getByRole('radio', { name: /^Newest Status Date/ }));
    expect(asOfChip().textContent).toContain('Mon 30 Nov 2026');

    expect(vi.mocked(core.evaluate).mock.calls.length).toBeGreaterThan(evaluations);
    expect(vi.mocked(core.evaluate).mock.calls.at(-2)![2].asOfDate).toBe('2026-12-01');
    expect(core.parseExport).toHaveBeenCalledTimes(1);
  });

  it('Escape closes the popover and returns focus to the chip', async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.click(asOfChip());
    expect(screen.getByRole('dialog', { name: 'As-of Date' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(asOfChip());
  });
});

describe('Unassigned List', () => {
  it('assign a job: its Applications move to that manager, the sidebar counts update, and Undo takes it back', async () => {
    const user = userEvent.setup();
    await dropSample();
    const count = (name: string) => Number(sidebarItem(name).textContent!.match(/(\d+)\D*$/)![1]);
    const unassignedBefore = count('Unassigned List');
    const mikeBefore = count('Mike Torres');
    expect(unassignedBefore).toBeGreaterThan(0);

    await user.click(sidebarItem('Unassigned List'));
    const electrician = within(unassignedPage()).getByRole('region', { name: 'Electrician' });
    expect(within(electrician).getByText('Hana Smith')).toBeTruthy();
    await user.type(within(electrician).getByLabelText(/Choose a Hiring Manager/), 'Mike Torres');
    await user.click(within(electrician).getByRole('button', { name: 'Assign' }));

    expect(within(unassignedPage()).queryByRole('region', { name: 'Electrician' })).toBeNull();
    expect(within(unassignedPage()).getByText('Nothing is unassigned.')).toBeTruthy();
    expect(count('Unassigned List')).toBe(0);
    expect(count('Mike Torres')).toBe(mikeBefore + unassignedBefore);
    expect(JSON.parse(localStorage.getItem('stuck-candidates:job-manager-overrides')!)).toEqual({ Electrician: 'Mike Torres' });
    expect(core.parseExport).toHaveBeenCalledTimes(1);

    await user.click(sidebarItem('Mike Torres'));
    expect(within(managerPage('Mike Torres')).getByText('Hana Smith')).toBeTruthy();

    await user.click(sidebarItem('Unassigned List'));
    await user.click(within(unassignedPage()).getByRole('button', { name: /Stop assigning Electrician/ }));
    expect(within(unassignedPage()).getByRole('region', { name: 'Electrician' })).toBeTruthy();
    expect(count('Mike Torres')).toBe(mikeBefore);
  });
});

describe('Data Check', () => {
  it('shows a tally of kinds, and the sample\'s No Hiring Manager group with its lines', async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.click(sidebarItem('Data Check'));
    const page = screen.getByRole('region', { name: 'Data Check' });
    const group = within(page).getByRole('button', { name: /^No Hiring Manager/ });
    expect(group.getAttribute('aria-expanded')).toBe('false');
    expect(group.textContent).toMatch(/lines? \d/);
    expect(page.textContent).not.toMatch(/\brows?\b/i);
  });

  it('groups expand, show 20 entries at a time, and page with Show more', async () => {
    const user = userEvent.setup();
    const lines = [HEADER];
    for (let i = 0; i < 25; i++) lines.push(`P${i},p${i}@example.com,Plumber,Mike Torres,Odd Status ${i},2026-11-01`);
    lines.push('Keep,keep@example.com,Plumber,Mike Torres,Offer Sent,2026-11-01');
    lines.push('Keep,keep@example.com,Plumber,Mike Torres,Offer Sent,2026-11-05');
    await load(lines.join('\n'), 'odd.csv');
    await user.click(sidebarItem('Data Check'));
    expect(sidebarItem('Data Check').textContent).toMatch(/2$/); // unknown-status, conflicting-rows

    const page = screen.getByRole('region', { name: 'Data Check' });
    expect(page.textContent).toContain("Statuses we don't know 25");
    const group = within(page).getByRole('button', { name: /^Statuses we don't know/ });
    expect(group.textContent).toContain('lines 2–26');
    await user.click(group);
    expect(group.getAttribute('aria-expanded')).toBe('true');
    const body = document.getElementById(group.getAttribute('aria-controls')!)!;
    expect(within(body).getAllByRole('listitem')).toHaveLength(20);
    expect(within(body).getByText('Showing 20 of 25.')).toBeTruthy();
    await user.click(within(body).getByRole('button', { name: 'Show more' }));
    expect(within(body).getAllByRole('listitem')).toHaveLength(25);
    expect(within(body).queryByRole('button', { name: 'Show more' })).toBeNull();
    expect(within(body).getAllByText(/^What we did:/)).toHaveLength(25);

    await user.click(group);
    expect(group.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Rules', () => {
  it('shows the rules in use from the Customer Profile', async () => {
    const user = userEvent.setup();
    await dropSample();
    await user.click(sidebarItem('Rules'));
    const rules = within(screen.getByRole('region', { name: 'Rules' })).getByRole('table');
    expect(within(rules).getByRole('rowheader', { name: 'Assessment Completed' })).toBeTruthy();
    expect(within(rules).getByText('Never (closed)')).toBeTruthy();
  });
});
