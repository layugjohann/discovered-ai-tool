import type { CustomerProfile, EvaluateOptions, ParseResult, Report } from './types';

export function evaluate(_parsed: ParseResult, _profile: CustomerProfile, _opts: EvaluateOptions): Report {
  throw new Error('not implemented: evaluate');
}
