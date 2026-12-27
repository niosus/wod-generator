// Quick bar (presets, duration, source mode, skill toggle, Tune badge), the
// "outdated workout" state of the roll buttons and the floating re-roll bar.
// The buttons are static markup in index.html; this module only sets their
// classes and labels.
import { BiomechanicalStickAnimator, MOVEMENTS_DB } from '../../core/index.js';
import { chipClass, pageToggleClass, segmentClass } from '../control-classes.js';
import { lucide } from '../lucide-icons.js';

let wodOutdated = false;

export const isWodOutdated = () => wodOutdated;
export const setWodOutdated = (value) => {
  wodOutdated = value;
};

/**
 * Show or clear the "settings changed" state on the workout card and the roll
 * buttons. The timer-reset guard runs in the facade before this is called.
 * @param {boolean} isOutdated
 * @param {object} [hooks]
 * @param {() => void} [hooks.onOutdated] runs first when the workout goes out of date
 */
export function markWodOutdated(isOutdated, { onOutdated } = {}) {
  wodOutdated = isOutdated;
  const card = document.getElementById('wodCardContainer');
  const mainGenBtn = document.getElementById('generateWodBtn');
  const rerollBtn = document.getElementById('rerollWodBtn');
  const floatRerollBtn = document.getElementById('floatingRerollBtn');
  const rerollLabel = document.getElementById('rerollWodLabel');
  const floatRerollLabel = document.getElementById('floatingRerollLabel');
  const actionButtons = [mainGenBtn, rerollBtn, floatRerollBtn].filter(Boolean);

  if (isOutdated) {
    if (onOutdated) onOutdated();
    if (card) card.classList.add('wod-outdated');
    if (rerollLabel) rerollLabel.textContent = 'Update';
    if (floatRerollLabel) floatRerollLabel.textContent = 'Update';

    actionButtons.forEach((btn) => {
      btn.classList.remove('btn-bump');
      void btn.offsetWidth;
      btn.classList.add('btn-bump');
      btn.addEventListener(
        'animationend',
        () => {
          btn.classList.remove('btn-bump');
        },
        { once: true }
      );
    });
  } else {
    if (card) card.classList.remove('wod-outdated');
    if (rerollLabel) rerollLabel.textContent = 'Re-roll';
    if (floatRerollLabel) floatRerollLabel.textContent = 'Re-roll';
    actionButtons.forEach((btn) => {
      btn.classList.remove('btn-bump');
    });
  }
  lucide.createIcons();
  BiomechanicalStickAnimator.notifyStateChange();
}

/**
 * Show the floating re-roll bar while the top re-roll button is scrolled out of
 * view and no modal is open.
 * @param {number} activeModalCount
 */
export function updateFloatingRerollVisibility(activeModalCount) {
  const floatingBar = document.getElementById('floatingRerollBar');
  const topRerollBtn = document.getElementById('rerollWodBtn');
  if (!floatingBar || !topRerollBtn) return;

  const isTopBtnHidden = topRerollBtn.offsetParent === null;
  const header = document.querySelector('header');
  const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
  const rect = topRerollBtn.getBoundingClientRect();
  const isTopBtnOffScreen =
    !isTopBtnHidden && (rect.bottom <= headerBottom + 4 || rect.top >= window.innerHeight);
  const shouldShow = isTopBtnOffScreen && activeModalCount === 0;

  floatingBar.classList.toggle('opacity-100', shouldShow);
  floatingBar.classList.toggle('translate-y-0', shouldShow);
  floatingBar.classList.toggle('pointer-events-auto', shouldShow);
  floatingBar.classList.toggle('opacity-0', !shouldShow);
  floatingBar.classList.toggle('translate-y-10', !shouldShow);
  floatingBar.classList.toggle('pointer-events-none', !shouldShow);
  floatingBar.classList.toggle('invisible', !shouldShow);
}

/**
 * Highlight the quick bar's (and the advanced modal's) preset, duration, mode
 * and skill buttons for `state`, and update the Tune button's override count.
 * The facade then redraws the pool summary.
 * @param {object} state AppState
 */
export function syncQuickBar(state) {
  const activePreset =
    typeof state.getActiveEquipmentPreset === 'function'
      ? state.getActiveEquipmentPreset()
      : 'custom';

  // Quick Bar Preset buttons
  document.querySelectorAll('.quick-preset-btn').forEach((btn) => {
    const isMatch = btn.dataset.preset === activePreset;
    btn.setAttribute('aria-pressed', String(isMatch));
    btn.className = `quick-preset-btn flex-1 sm:flex-initial ${segmentClass(isMatch)}`;
  });

  const customPresetBadge = document.getElementById('customPresetBadge');
  if (customPresetBadge) {
    customPresetBadge.classList.toggle('hidden', activePreset !== 'custom');
  }

  // Advanced Modal Preset buttons
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    const isMatch = btn.dataset.preset === activePreset;
    btn.setAttribute('aria-pressed', String(isMatch));
    btn.className = `preset-btn ${chipClass(isMatch)}`;
  });

  // Quick Bar Duration buttons
  document.querySelectorAll('.quick-duration-btn').forEach((btn) => {
    const isMatch = btn.dataset.duration === state.duration;
    btn.setAttribute('aria-pressed', String(isMatch));
    btn.className = `quick-duration-btn ${segmentClass(isMatch)}`;
  });

  // Quick Bar Source Mode buttons (Mixed / Generated / Benchmarks)
  document.querySelectorAll('.quick-mode-btn').forEach((btn) => {
    const isMatch = btn.dataset.mode === state.mode;
    btn.setAttribute('aria-pressed', String(isMatch));
    btn.className = `quick-mode-btn flex-1 sm:flex-initial ${segmentClass(isMatch)}`;
  });

  // Quick Bar Skill Toggle
  const skillBtn = document.getElementById('quickSkillToggleBtn');
  if (skillBtn) {
    skillBtn.setAttribute('aria-pressed', String(Boolean(state.includeHardMovements)));
    skillBtn.className = pageToggleClass(state.includeHardMovements);
  }

  // Tune Button Overrides Badge
  const advBadge = document.getElementById('advancedActiveBadge');
  if (advBadge && typeof state.getCustomOverridesCount === 'function') {
    const overrides = state.getCustomOverridesCount();
    if (overrides > 0) {
      advBadge.textContent = String(overrides);
      advBadge.classList.remove('hidden');
    } else {
      advBadge.classList.add('hidden');
    }
  }
}

/**
 * Flip "Rx+" (hard movements) on or off and include or exclude every hard
 * movement to match. Shared by the quick bar toggle and the advanced modal switch.
 * @param {object} state AppState
 */
export function toggleHardMovements(state) {
  state.includeHardMovements = !state.includeHardMovements;
  MOVEMENTS_DB.forEach((m) => {
    if (m.difficulty === 'hard') {
      if (state.includeHardMovements) state.excludedMovements.delete(m.id);
      else state.excludedMovements.add(m.id);
    }
  });
  state.saveToStorage();
}

/**
 * Wire the quick bar and the advanced modal's equipment preset buttons.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {() => object} deps.getState returns AppState
 */
export function bindQuickBar({ ui, getState }) {
  // Simple Mode Quick Bar & Modal: Equipment Presets
  const applyPreset = (preset) => {
    const state = getState();
    if (state.getActiveEquipmentPreset() === preset) return;
    state.applyEquipmentPreset(preset);
    state.saveToStorage();
    ui.renderEquipmentGrid();
    ui.renderMovementMatrix();
    ui.markWodOutdated(true);
  };

  document.querySelectorAll('.quick-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  const customPresetBadge = document.getElementById('customPresetBadge');
  if (customPresetBadge) {
    customPresetBadge.addEventListener('click', () => ui.openAdvancedModal('equipment'));
  }

  // Simple Mode Quick Bar: Duration
  document.querySelectorAll('.quick-duration-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const state = getState();
      if (state.duration === btn.dataset.duration) return;
      state.duration = btn.dataset.duration;
      state.saveToStorage();
      ui.renderParameterControls();
      ui.markWodOutdated(true);
    });
  });

  // Simple Mode Quick Bar: Workout Source Mode (Mixed / Generated / Benchmarks)
  document.querySelectorAll('.quick-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const state = getState();
      if (state.mode === btn.dataset.mode) return;
      state.mode = btn.dataset.mode;
      state.saveToStorage();
      ui.renderParameterControls();
      ui.markWodOutdated(true);
    });
  });

  // Simple Mode Quick Bar: Skill Tier Toggle
  const quickSkillBtn = document.getElementById('quickSkillToggleBtn');
  if (quickSkillBtn) {
    quickSkillBtn.addEventListener('click', () => {
      toggleHardMovements(getState());
      ui.renderMovementMatrix();
      ui.markWodOutdated(true);
    });
  }
}

/**
 * Wire the floating re-roll button and keep the bar's visibility in sync with
 * scrolling, resizing and the top re-roll button's position.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindFloatingReroll({ ui }) {
  const floatingRerollBtn = document.getElementById('floatingRerollBtn');
  const topRerollBtn = document.getElementById('rerollWodBtn');
  if (!floatingRerollBtn || !topRerollBtn) return;

  floatingRerollBtn.addEventListener('click', () => {
    ui.generateAndDisplayWod();
    if (window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  const syncFloating = () => ui.updateFloatingRerollVisibility();
  window.addEventListener('scroll', syncFloating, { passive: true });
  window.addEventListener('resize', syncFloating, { passive: true });
  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(syncFloating, { threshold: [0, 1] });
    observer.observe(topRerollBtn);
  }
  syncFloating();
}
