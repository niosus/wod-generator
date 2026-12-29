// The version badge and the button that switches between light and dark. The inline
// script in index.html applies the theme before first paint; this module keeps it in
// sync afterwards.
import { lucide } from '../lucide-icons.js';
import { pop } from '../motion.js';

let headerResizeObserver = null;
let headerResizeBound = false;
let recolorTimer = null;

/** Show `v<version>` in #appVersionBadge when the build injected a version. */
export function renderAppVersion() {
  if (typeof document === 'undefined') return;
  const badge = document.getElementById('appVersionBadge');
  if (!badge) return;
  const version = typeof __APP_VERSION__ !== 'undefined' ? String(__APP_VERSION__).trim() : '';
  if (!version) return;
  badge.textContent = `v${version}`;
  badge.classList.remove('hidden');
}

const prefersDark = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

/**
 * Whether `theme` (system | light | dark) shows dark right now.
 * @param {string} theme
 */
export const isDarkTheme = (theme) => theme === 'dark' || (theme === 'system' && prefersDark());

/**
 * The theme the button switches to: the opposite of what is shown now. When the device
 * shows that anyway, the app follows the device again.
 * @param {'system' | 'light' | 'dark'} theme
 * @returns {'system' | 'light' | 'dark'}
 */
export function nextTheme(theme) {
  const next = isDarkTheme(theme) ? 'light' : 'dark';
  return isDarkTheme(next) === isDarkTheme('system') ? 'system' : next;
}

/**
 * Call `onChange` when the system colour scheme changes.
 * @param {() => void} onChange
 */
export function watchSystemTheme(onChange) {
  if (typeof window !== 'undefined' && window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onChange);
    }
  }
}

/**
 * Safari on iOS reads the color of a strip at the edge of the screen (.page-edge) only
 * when it appears. So take the strips out until the page has changed its color.
 */
function refreshPageEdges(root) {
  clearTimeout(recolorTimer);
  root.classList.add('recoloring');
  recolorTimer = setTimeout(() => root.classList.remove('recoloring'), 350);
}

/**
 * Apply `theme` to <html> and to the button's icon and name.
 * @param {string} theme system | light | dark
 * @returns {boolean} whether the page is now dark
 */
export function renderTheme(theme) {
  const isDark = isDarkTheme(theme);
  const root = document.documentElement;
  const isChange = root.classList.contains('dark') !== isDark;
  if (isChange) refreshPageEdges(root);
  root.classList.toggle('dark', isDark);

  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  const button = document.getElementById('themeToggleBtn');
  button?.setAttribute('aria-label', label);
  button?.setAttribute('title', label);
  document.getElementById('themeToggleIcon')?.setAttribute('data-lucide', isDark ? 'moon' : 'sun');
  lucide.createIcons();
  // Around the icon, because createIcons() puts a new one in its place each time.
  const iconEl = button?.querySelector('[data-theme-icon]');
  if (isChange && iconEl) pop(iconEl);
  return isDark;
}

/**
 * Match the iOS status bar to the theme. Inside the Capacitor app (wodroll-app)
 * this calls `Capacitor.Plugins.SystemBars.setStyle({ style: 'DARK' | 'LIGHT' })`;
 * on the web it does nothing.
 * @param {boolean} isDark
 */
export function syncNativeStatusBar(isDark) {
  if (typeof window === 'undefined') return;
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return;
  const systemBars = cap.Plugins && cap.Plugins.SystemBars;
  if (!systemBars || typeof systemBars.setStyle !== 'function') return;
  const style = isDark ? 'DARK' : 'LIGHT';
  Promise.resolve(systemBars.setStyle({ style })).catch(() => {});
}

/**
 * Wire the button that switches between light and dark.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindHeader({ ui }) {
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => ui.cycleTheme());
  }
}

/** Keep the --top-buttons-height CSS variable equal to #appHeader's height. */
export function syncHeaderHeightVar() {
  const header = document.getElementById('appHeader');
  if (!header || typeof document === 'undefined') return;
  const applyHeight = () => {
    const h = Math.round(header.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty('--top-buttons-height', `${h}px`);
    }
  };
  applyHeight();
  if (typeof ResizeObserver !== 'undefined' && !headerResizeObserver) {
    headerResizeObserver = new ResizeObserver(applyHeight);
    headerResizeObserver.observe(header);
  }
  if (!headerResizeBound) {
    headerResizeBound = true;
    window.addEventListener('resize', applyHeight, { passive: true });
  }
}
