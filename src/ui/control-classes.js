// Class strings shared by controls whose classes are set from JavaScript.
// Colors are the tokens of css/tokens.css.

const CONTROL = 'touch-target h-9 text-sm font-semibold whitespace-nowrap text-center transition';
const SELECTED = 'bg-primary text-on-primary';

/** A standalone toggle, such as a filter. */
export const chipClass = (selected) =>
  `${CONTROL} press rounded-full px-3 ${selected ? SELECTED : 'bg-fill text-ink'}`;
