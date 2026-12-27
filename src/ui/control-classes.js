// Class strings shared by controls whose classes are set from JavaScript.
// Sizes and colors follow DESIGN.md.

const CONTROL =
  'touch-target h-9 rounded-lg text-sm font-semibold whitespace-nowrap text-center transition';
const SELECTED = 'bg-zinc-950 text-white dark:bg-volt dark:text-zinc-950';

const SEGMENT = `${CONTROL} px-2 sm:px-3`;

/**
 * One option inside a segmented control (a tinted container with p-1).
 * @param {boolean} selected
 * @param {string} [selectedBg] background when selected
 */
export const segmentClass = (selected, selectedBg = 'bg-white dark:bg-zinc-600') =>
  `${SEGMENT} ${
    selected
      ? `${selectedBg} text-zinc-950 dark:text-zinc-50`
      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50'
  }`;

/** A standalone toggle, such as a filter. */
export const chipClass = (selected) =>
  `${CONTROL} px-3 ${
    selected
      ? SELECTED
      : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-950 dark:text-zinc-50'
  }`;

/** A standalone toggle that sits on the page instead of on a card. */
export const pageToggleClass = (selected) =>
  `h-11 px-3 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
    selected
      ? SELECTED
      : 'bg-zinc-200/60 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-950 dark:text-zinc-50'
  }`;
