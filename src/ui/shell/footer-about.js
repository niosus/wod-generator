// The footer's "About" disclosure. It used to be a <details> whose <summary>
// also held the GitHub link (interactive content inside <summary>). Now the row
// is a plain div: the About button is the control (aria-expanded), a click
// anywhere else on the row still toggles, as before, and the link just opens.
// `open` on the wrapper keeps Tailwind's `group-open:` chevron rotation.

/** @param {boolean} open */
export function setFooterAboutOpen(open) {
  const wrap = document.getElementById('appFooterAbout');
  const btn = document.getElementById('appFooterAboutBtn');
  const panel = document.getElementById('appFooterAboutPanel');
  if (!wrap || !btn || !panel) return;
  wrap.toggleAttribute('open', open);
  btn.setAttribute('aria-expanded', String(open));
  panel.classList.toggle('is-collapsed', !open);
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
