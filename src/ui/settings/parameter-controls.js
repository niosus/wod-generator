// Advanced modal, rules tab: the source mode, format and duration pickers. The
// buttons are static markup in index.html; this module sets their classes.

const ACTIVE =
  'bg-zinc-950 text-white border-zinc-950 dark:bg-volt/15 dark:border-volt dark:text-volt shadow-sm';
const IDLE =
  'bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white';

/**
 * Highlight the mode, format and duration buttons for `state`.
 * @param {object} state AppState
 */
export function renderParameterControls(state) {
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === state.mode;
    btn.className = `mode-btn py-2.5 px-2 rounded-xl border text-xs font-semibold transition flex flex-col items-center text-center gap-0.5 ${
      active ? ACTIVE : IDLE
    }`;
  });

  document.querySelectorAll('.format-btn').forEach((btn) => {
    const active = btn.dataset.format === state.format;
    btn.className = `format-btn py-2 px-2 rounded-xl border text-xs font-mono font-semibold transition ${
      btn.dataset.format === 'INTERVALS' ? 'col-span-2 sm:col-span-1 ' : ''
    }${active ? ACTIVE : IDLE}`;
  });

  document.querySelectorAll('.duration-btn').forEach((btn) => {
    const active = btn.dataset.duration === state.duration;
    btn.className = `duration-btn py-2.5 px-2.5 rounded-xl border text-xs font-semibold transition flex flex-col items-center ${
      active ? ACTIVE : IDLE
    }`;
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
