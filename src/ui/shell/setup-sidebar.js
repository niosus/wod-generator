// Setup beside the workout on a wide screen. Whether it is open is one class on the root,
// `setup-open`: CSS makes room for it from 1024px, and a phone has the sheet instead. The
// inline script in index.html sets the class before first paint. page-frame.js wires it.
import { flip, play } from '../motion.js';
import { isWide } from '../wide-screen.js';

const OPEN = 'setup-open';
const STORAGE_KEY = 'wodroll_setup_open';

const byId = (id) => document.getElementById(id);

/** Whether Setup is open beside the workout, or would be if the screen were wide. */
export const isSidebarOpen = () => document.documentElement.classList.contains(OPEN);

/** What it pushes aside. Movements, on its way out, goes back under it. */
const pushed = () => [
  document.querySelector('.page-content > .wordmark'),
  ...['wodPrimaryColumn', 'appFooterAbout', 'rerollWodBtn', 'advancedModal'].map(byId)
];

// CSS hides it when it is closed. It can still be seen while it moves.
const SHOWN = { visibility: 'visible', transform: 'none' };
const AWAY = { visibility: 'visible', transform: 'translateX(-100%)' };

/**
 * Open or close it, and remember that. The page has its new shape at once, and then moves.
 * @param {boolean} open
 * @param {{ still?: boolean }} [opts] without moving, for when the window changes
 */
export function setSidebarOpen(open, { still = false } = {}) {
  if (open === isSidebarOpen()) return;
  try {
    if (open) localStorage.setItem(STORAGE_KEY, '1');
    else localStorage.removeItem(STORAGE_KEY);
  } catch {} // blocked: it is closed again after a reload

  const change = () => document.documentElement.classList.toggle(OPEN, open);
  if (still || !isWide()) {
    change();
    return;
  }
  flip(pushed(), change);
  play(byId('setupColumn'), open ? [AWAY, SHOWN] : [SHOWN, AWAY], { key: 'sidebar' });
}
