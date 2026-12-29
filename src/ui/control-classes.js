// Class strings shared by controls whose classes are set from JavaScript.
// Colors are the tokens of css/tokens.css.

const CONTROL = 'touch-target h-9 text-sm font-semibold whitespace-nowrap text-center transition';
const SELECTED = 'bg-primary text-on-primary';

/**
 * One option inside a segmented control (a tinted container with p-1).
 * @param {boolean} selected
 */
export const segmentClass = (selected) =>
  `${CONTROL} rounded-lg px-2 sm:px-3 ${selected ? 'bg-seg text-ink' : 'text-sub hover:text-ink'}`;

/** A standalone toggle, such as a filter. */
export const chipClass = (selected) =>
  `${CONTROL} press rounded-full px-3 ${selected ? SELECTED : 'bg-fill text-ink'}`;

/** A standalone toggle that sits on the page instead of on a card. */
export const pageToggleClass = (selected) =>
  `h-11 px-3 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
    selected
      ? SELECTED
      : 'bg-zinc-200/60 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-950 dark:text-zinc-50'
  }`;
