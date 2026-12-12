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

function csv(text: string, name = 'sample_export.csv') {
  return new File([text], name, { type: 'text/csv' });
}

function drop(file: File) {
  fireEvent.drop(screen.getByRole('button', { name: /drop your discovered export|showing/i }), {
    dataTransfer: { files: [file] },
  });
}

async function dropSample() {
  render(<App today={() => TODAY} />);
  drop(csv(SAMPLE));
  await screen.findByRole('article', { name: 'Stuck List for Dana Wu' });
}

const unassignedList = () => screen.getByRole('region', { name: 'Unassigned List' });

beforeEach(() => {
  localStorage.clear();
  vi.mocked(core.parseExport).mockClear();
  vi.mocked(core.evaluate).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('App', () => {
  it('drop the sample: shows both Hiring Managers, the Unassigned List with the Electrician jobs, and a Data Check', async () => {
    await dropSample();
    expect(screen.getByRole('article', { name: 'Stuck List for Dana Wu' })).toBeTruthy();
    expect(screen.getByRole('article', { name: 'Stuck List for Mike Torres' })).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(2);

    expect(within(unassignedList()).getByRole('heading', { name: 'Electrician' })).toBeTruthy();
    expect(within(unassignedList()).getByText('Hana Smith')).toBeTruthy();

    expect(screen.getByText(/^Data Check:/)).toBeTruthy();
    expect(screen.getByText('No Hiring Manager')).toBeTruthy();
    expect(screen.getByText(/Counting days up to/).textContent).toContain('Mon 30 Nov 2026 (newest date in your file)');
  });

  it('shows the summary figures and groups a Candidate with several jobs', async () => {
    await dropSample();
    const summary = screen.getByRole('region', { name: 'Summary' });
    expect(within(summary).getByText('rows read').nextSibling?.textContent).toBe('47');
    expect(within(summary).getByText('Applications').nextSibling?.textContent).toBe('44');
    const mike = screen.getByRole('article', { name: 'Stuck List for Mike Torres' });
    expect(within(mike).getByText('Check these: no date recorded')).toBeTruthy();
  });

  it('groups a Candidate with several stuck jobs under one name', async () => {
    render(<App today={() => TODAY} />);
    drop(
      csv(
        [
          'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date',
          'Ada Example,ada@example.com,Plumber,Mike Torres,Assessment Completed,2026-11-01',
          'Ada Example,ada@example.com,HVAC Technician,Mike Torres,Offer Sent,2026-11-02',
          'Bo Example,bo@example.com,Plumber,Mike Torres,New candidate,2026-11-30',
        ].join('\n'),
        'two-jobs.csv',
      ),
    );
    const mike = await screen.findByRole('article', { name: 'Stuck List for Mike Torres' });
    expect(within(mike).getByText('(2 jobs)')).toBeTruthy();
    expect(within(mike).getAllByText(/Ada Example/)).toHaveLength(1);
    expect(within(mike).getByText('29 days · Long overdue')).toBeTruthy();
  });

  it('drop an empty file: explains it in plain English and shows no lists', async () => {
    render(<App today={() => TODAY} />);
    drop(csv('', 'empty.csv'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/empty|nothing/i);
    expect(alert.textContent).not.toMatch(/null|parse|invalid/i);
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('drop a file that is not a CSV: explains it in plain English', async () => {
    render(<App today={() => TODAY} />);
    drop(new File(['x'], 'export.xlsx', { type: 'application/vnd.ms-excel' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Excel');
    expect(core.parseExport).not.toHaveBeenCalled();
  });

  it('assign a job: the Unassigned List shrinks, the manager card grows, the file is not read again', async () => {
    const user = userEvent.setup();
    await dropSample();
    const before = within(unassignedList()).getAllByRole('listitem').length;
    const mikeBefore = within(screen.getByRole('article', { name: 'Stuck List for Mike Torres' })).getAllByRole('listitem').length;

    await user.type(within(unassignedList()).getByLabelText('Assign Electrician to'), 'Mike Torres');
    await user.click(within(unassignedList()).getByRole('button', { name: 'Assign' }));

    expect(within(unassignedList()).queryByRole('heading', { name: 'Electrician' })).toBeNull();
    expect(within(unassignedList()).getByText('Nothing is unassigned.')).toBeTruthy();
    expect(within(unassignedList()).getAllByRole('listitem').length).toBeLessThan(before);
    const mikeAfter = within(screen.getByRole('article', { name: 'Stuck List for Mike Torres' })).getAllByRole('listitem').length;
    expect(mikeAfter).toBeGreaterThan(mikeBefore);
    expect(JSON.parse(localStorage.getItem('stuck-candidates:job-manager-overrides')!)).toEqual({ Electrician: 'Mike Torres' });
    expect(core.parseExport).toHaveBeenCalledTimes(1);

    await user.click(within(unassignedList()).getByRole('button', { name: /Stop assigning Electrician/ }));
    expect(within(unassignedList()).getByRole('heading', { name: 'Electrician' })).toBeTruthy();
  });

  it('changing the As-of Date re-runs evaluate without reading the file again, and shows the stale banner', async () => {
    const user = userEvent.setup();
    await dropSample();
    const evaluations = vi.mocked(core.evaluate).mock.calls.length;
    expect(screen.queryByText(/may be out of date/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Use today instead' }));
    expect(screen.getByText(/Counting days up to/).textContent).toContain('Fri 11 Dec 2026 (today)');
    expect(within(screen.getByRole('region', { name: 'As-of Date' })).getByRole('status').textContent).toMatch(/may be out of date/);

    fireEvent.change(screen.getByLabelText('Pick a date'), { target: { value: '2026-12-01' } });
    expect(screen.getByText(/Counting days up to/).textContent).toContain('Tue 1 Dec 2026 (the date you picked)');

    expect(vi.mocked(core.evaluate).mock.calls.length).toBeGreaterThan(evaluations);
    expect(vi.mocked(core.evaluate).mock.calls.at(-1)![2].asOfDate).toBe('2026-12-01');
    expect(core.parseExport).toHaveBeenCalledTimes(1);
  });

  it('downloads the .eml from renderEmail, addressed to the saved manager email', async () => {
    const user = userEvent.setup();
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blobs.push(b as Blob);
      return 'blob:local';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await dropSample();
    const dana = screen.getByRole('article', { name: 'Stuck List for Dana Wu' });
    expect(within(dana).getByText(/No email address yet/)).toBeTruthy();
    await user.type(within(dana).getByLabelText('Email address for Dana Wu'), 'dana.wu@example.com');
    expect(within(dana).queryByText(/No email address yet/)).toBeNull();
    expect(JSON.parse(localStorage.getItem(MANAGER_EMAILS_KEY)!)).toEqual({ 'dana wu': 'dana.wu@example.com' });

    await user.click(within(dana).getByRole('button', { name: 'Download email draft' }));
    expect(blobs).toHaveLength(1);
    const report = vi.mocked(core.evaluate).mock.results.at(-1)!.value as core.Report;
    const list = report.stuckLists.find((l) => l.hiringManager === 'Dana Wu')!;
    const expected = core.renderEmail(list, { asOfDate: '2026-11-30', to: 'dana.wu@example.com' });
    expect(await blobs[0].text()).toBe(expected.eml);
    expect(expected.eml).toContain('To: dana.wu@example.com');
  });

  it('remembers a manager email from an earlier visit', async () => {
    localStorage.setItem(MANAGER_EMAILS_KEY, JSON.stringify({ 'mike torres': 'mike@example.com' }));
    await dropSample();
    const mike = screen.getByRole('article', { name: 'Stuck List for Mike Torres' });
    expect((within(mike).getByLabelText('Email address for Mike Torres') as HTMLInputElement).value).toBe('mike@example.com');
  });

  it('copies the email text', async () => {
    const user = userEvent.setup();
    await dropSample();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const dana = screen.getByRole('article', { name: 'Stuck List for Dana Wu' });
    await user.click(within(dana).getByRole('button', { name: 'Copy email text' }));
    await waitFor(() => expect(within(dana).getByText(/Copied/)).toBeTruthy());
    expect(writeText.mock.calls[0][0]).toMatch(/^Hi Dana,/);

    // The copied text no longer matches once the As-of Date changes, so the message goes away.
    await user.click(screen.getByRole('button', { name: 'Use today instead' }));
    expect(within(dana).queryByText(/Copied/)).toBeNull();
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

  it('shows the rules in use from the Customer Profile', () => {
    render(<App today={() => TODAY} />);
    const rules = screen.getByRole('table');
    expect(within(rules).getByRole('rowheader', { name: 'Assessment Completed' })).toBeTruthy();
    expect(within(rules).getByText('Never (closed)')).toBeTruthy();
  });
});
