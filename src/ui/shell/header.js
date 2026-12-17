// Header chrome: the app version badge and the theme toggle (Auto / Light /
// Dark, with a reset-to-Auto button). The inline script in index.html applies
// the theme before first paint; this module keeps it in sync afterwards.
import { lucide } from '../lucide-icons.js';

let headerResizeObserver = null;
let headerResizeBound = false;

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
 * The theme the toggle switches to: the opposite of what is shown now.
 * @param {string} theme
 */
export const nextTheme = (theme) => (isDarkTheme(theme) ? 'light' : 'dark');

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
 * Apply `theme` to <html> and the toggle's icon, label, tooltip and Auto button.
 * @param {string} theme system | light | dark
 * @returns {boolean} whether the page is now dark
 */
export function renderTheme(theme) {
  const isDark = isDarkTheme(theme);

  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.classList.toggle('dark', isDark);
  }

  const btn = document.getElementById('themeToggleBtn');
  const iconEl = document.getElementById('themeToggleIcon');
  const labelEl = document.getElementById('themeToggleLabel');
  const autoBtn = document.getElementById('themeAutoResetBtn');

  if (iconEl) iconEl.setAttribute('data-lucide', isDark ? 'moon' : 'sun');

  if (theme === 'system') {
    if (labelEl) labelEl.textContent = 'Auto';
    if (btn)
      btn.title = isDark
        ? 'Theme: Auto (Dark) — Click to switch to Light'
        : 'Theme: Auto (Light) — Click to switch to Dark';
    if (autoBtn) {
      autoBtn.classList.add('hidden');
      autoBtn.classList.remove('inline-flex');
    }
  } else {
    if (labelEl) labelEl.textContent = isDark ? 'Dark' : 'Light';
    if (btn)
      btn.title = isDark
        ? 'Theme: Dark — Click to switch to Light'
        : 'Theme: Light — Click to switch to Dark';
    if (autoBtn) {
      autoBtn.classList.remove('hidden');
      autoBtn.classList.add('inline-flex');
    }
  }

  lucide.createIcons();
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
 * Wire the theme toggle and the reset-to-Auto button.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindHeader({ ui }) {
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => ui.cycleTheme());
  }
  const themeAutoBtn = document.getElementById('themeAutoResetBtn');
  if (themeAutoBtn) {
    themeAutoBtn.addEventListener('click', () => ui.resetThemeToAuto());
  }
}

/** Keep the --header-height CSS variable equal to #appHeader's height. */
export function syncHeaderHeightVar() {
  const header = document.getElementById('appHeader');
  if (!header || typeof document === 'undefined') return;
  const applyHeight = () => {
    const h = Math.round(header.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty('--header-height', `${h}px`);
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
