// The heights of the bottom bar, the timer's bar and its card, as CSS variables for what has
// to stay clear of them. Large text or a long movement makes them higher.

const HEIGHTS = {
  bottomBar: '--bar-height',
  wodTimerCompactCard: '--timer-bar-height',
  wodTimerDesktopCard: '--timer-card-height'
};

/** Write the height of one of them now, before something scrolls. */
export function measureBar(el) {
  // 0 where it is not drawn.
  if (el.offsetHeight === 0) return;
  document.documentElement.style.setProperty(HEIGHTS[el.id], `${el.offsetHeight}px`);
}

/** Keep the variables equal to the heights. */
export function watchBarHeights() {
  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) measureBar(target);
  });
  for (const id of Object.keys(HEIGHTS)) observer.observe(document.getElementById(id));
}
