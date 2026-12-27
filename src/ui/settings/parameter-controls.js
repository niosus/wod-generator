// Advanced modal, rules tab: the source mode, format and duration pickers. The
// buttons are static markup in index.html; this module sets their classes.
import { segmentClass } from '../control-classes.js';

/**
 * Highlight the mode, format and duration buttons for `state`.
 * @param {object} state AppState
 */
export function renderParameterControls(state) {
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === state.mode;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = `mode-btn ${segmentClass(active)}`;
  });

  document.querySelectorAll('.format-btn').forEach((btn) => {
    const active = btn.dataset.format === state.format;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = `format-btn ${
      btn.dataset.format === 'INTERVALS' ? 'col-span-2 sm:col-span-1 ' : ''
    }${segmentClass(active)}`;
  });

  document.querySelectorAll('.duration-btn').forEach((btn) => {
    const active = btn.dataset.duration === state.duration;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = `duration-btn ${segmentClass(active)}`;
  });
}

/**
 * Wire the mode, format and duration pickers.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {() => object} deps.getState returns AppState
 */
export function bindParameterControls({ ui, getState }) {
  const pickers = [
    { gridId: 'modeSelectorGrid', selector: '.mode-btn', key: 'mode' },
    { gridId: 'formatSelectorGrid', selector: '.format-btn', key: 'format' },
    { gridId: 'durationSelectorGrid', selector: '.duration-btn', key: 'duration' }
  ];
  for (const { gridId, selector, key } of pickers) {
    document.getElementById(gridId).addEventListener('click', (e) => {
      const btn = e.target.closest(selector);
      if (!btn) return;
      const state = getState();
      state[key] = btn.dataset[key];
      state.saveToStorage();
      ui.renderParameterControls();
      ui.markWodOutdated(true);
    });
  }
}
