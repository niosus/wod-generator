// The footer's "About": its button opens and closes the text, and so does a click anywhere
// else on the row, except on the GitHub link.
// `open` on the wrapper turns the chevron (Tailwind's `group-open:`).

// While the text unfolds at the end of the page, the page goes up with it, or it would be
// below the bottom bar. The bar is measured: `scrollIntoView` in Safari on the iPhone falls
// short while the text grows, and leaves its last lines behind the bar.

/** Room between the text and the bar, in px. */
const GAP = 8;
const BARS = ['bottomBar', 'wodTimerCompactCard'];
/** What someone who scrolls does first. */
const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

let stopFollowing = () => {};

/** The top of the bar that is shown, or the end of the window. */
function barTop() {
  const tops = BARS.map((id) => document.getElementById(id))
    .filter((bar) => bar?.offsetHeight && getComputedStyle(bar).visibility !== 'hidden')
    .map((bar) => bar.getBoundingClientRect().top);
  return Math.min(window.innerHeight, ...tops);
}

/** Move the page up until the panel ends above the bar, but keep its start below the top. */
function reveal(panel) {
  const { top, bottom } = panel.getBoundingClientRect();
  const topRoom = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const by = Math.min(bottom - (barTop() - GAP), top - topRoom);
  if (by > 0) window.scrollBy({ top: by, behavior: 'instant' });
}

function keepInView(panel) {
  // Fires in each frame in which it grows, before that is painted.
  const observer = new ResizeObserver(() => reveal(panel));
  let isStopped = false;
  // Whoever scrolls meanwhile wins.
  const stop = () => {
    isStopped = true;
    observer.disconnect();
    for (const type of INPUTS) window.removeEventListener(type, stop, true);
  };
  for (const type of INPUTS) window.addEventListener(type, stop, { capture: true, passive: true });
  stopFollowing = stop;
  observer.observe(panel);
  const unfolded = panel.getAnimations().map((animation) => animation.finished);
  Promise.allSettled(unfolded).then(() => {
    // One frame more, for the last change of its height.
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (isStopped) return;
        reveal(panel);
        stop();
      })
    );
  });
}

/** @param {boolean} open */
export function setFooterAboutOpen(open) {
  const wrap = document.getElementById('appFooterAbout');
  const btn = document.getElementById('appFooterAboutBtn');
  const panel = document.getElementById('appFooterAboutPanel');
  if (!wrap || !btn || !panel) return;
  wrap.toggleAttribute('open', open);
  btn.setAttribute('aria-expanded', String(open));
  panel.classList.toggle('is-collapsed', !open);
  stopFollowing();
  if (open) keepInView(panel);
}

export function bindFooterAbout() {
  const row = document.getElementById('appFooterAboutRow');
  const wrap = document.getElementById('appFooterAbout');
  if (!row || !wrap) return;
  row.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    setFooterAboutOpen(!wrap.hasAttribute('open'));
  });
}
