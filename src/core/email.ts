import type { EmailDraft, IsoDate, StuckList } from './types';

export function renderEmail(
  _list: StuckList,
  _opts: { asOfDate: IsoDate; to: string | null; fromName?: string },
): EmailDraft {
  throw new Error('not implemented: renderEmail');
}
