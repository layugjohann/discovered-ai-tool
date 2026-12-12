// Shared button and control styles, so every page looks the same.

export const focusRing =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2';

const base = `inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

/** The one main action on a page, e.g. Download email draft. */
export const primaryButton = `${base} bg-indigo-600 text-white shadow-sm hover:bg-indigo-700`;

/** Every other button. */
export const secondaryButton = `${base} border border-slate-300 bg-white text-slate-800 shadow-sm hover:bg-slate-50`;

/** A button that reads like a link, e.g. Undo or Show 50 more. */
export const linkButton = `rounded text-sm font-medium text-indigo-700 underline-offset-2 hover:text-indigo-900 hover:underline ${focusRing}`;

export const textInput = `rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 ${focusRing}`;
