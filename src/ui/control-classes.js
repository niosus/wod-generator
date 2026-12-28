// Class strings shared by controls whose classes are set from JavaScript.
// Colors are the tokens of css/tokens.css.

// With large text a long name wraps instead of leaving the screen.
const CONTROL = 'touch-target min-h-9 text-sm font-semibold text-center transition';
const SELECTED = 'bg-primary text-on-primary';

/** A standalone toggle, such as a filter. */
export const chipClass = (selected) =>
  `${CONTROL} press rounded-full px-3 ${selected ? SELECTED : 'bg-fill text-ink'}`;
