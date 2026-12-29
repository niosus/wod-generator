// The footer's "About": its button opens and closes the text, and so does a click anywhere
// else on the row, except on the GitHub link.
// `open` on the wrapper turns the chevron (Tailwind's `group-open:`).

// While the text unfolds at the end of the page, the page goes up with it, or it would be
// below the bottom bar.
let growing = null;

function keepInView(panel) {
  growing = new ResizeObserver(() => {
    panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });
  growing.observe(panel);
  const observer = growing;
  const unfolded = panel.getAnimations().map((animation) => animation.finished);
  Promise.allSettled(unfolded).then(() => {
    // One frame more, for the last change of its height.
    requestAnimationFrame(() => setTimeout(() => observer.disconnect()));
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
  growing?.disconnect();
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
