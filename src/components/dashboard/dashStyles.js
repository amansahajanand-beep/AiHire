// One set of spacing tokens for every Dashboard card, so edges and baselines line up across rows.
// Content cards: 20px of padding on phones, 24px from 640px up. Cards that hold a table take the
// horizontal value only, because the table runs edge to edge.
export const CARD_PAD = 'p-5 sm:p-6';
export const CARD_PAD_X = 'px-5 sm:px-6';
export const CARD_PAD_TOP = 'pt-5 sm:pt-6';

// Shared by the header of every card that has a "View all" action.
export const VIEW_ALL_BUTTON =
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 h-8 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors';

/** The id of the tab button for `value` in a PeriodTabs group. A tab panel points back at it with aria-labelledby. */
export const periodTabId = (idPrefix, value) => `${idPrefix}-tab-${value}`;
