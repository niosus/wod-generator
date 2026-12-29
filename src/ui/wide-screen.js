// From this width Setup is a sidebar beside the workout and sheets are centered dialogs.
// The same width is `lg` in Tailwind and in css/.

/** The media query, to read (`matches`) or to follow (`change`). */
export const wideScreen = () => window.matchMedia('(min-width: 1024px)');

/** Whether the window is that wide now. */
export const isWide = () => wideScreen().matches;
