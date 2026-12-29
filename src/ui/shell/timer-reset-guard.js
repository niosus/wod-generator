// RUNNING-TIMER GUARD
// A started timer (counting down, running or paused, open or hidden) is not thrown away by a
// settings change or a new roll without asking first. The question is the
// native <dialog id="timerResetDialog"> in index.html; "Keep timer" is the
// default (focused, and what Escape or any other close request means).
import { giveFocus } from '../focus.js';
import { closeModalEl, openModalEl } from '../modals/modal-base.js';

let resetAllowed = false;
let acceptedSettings = null;
let pendingPrompt = null;

export const isTimerResetAllowed = () => resetAllowed;
export const getPendingPrompt = () => pendingPrompt;
export const getAcceptedSettings = () => acceptedSettings;
/** Record the settings the current workout (and any timer on it) reflects. */
export const setAcceptedSettings = (settings) => {
  acceptedSettings = settings;
};

/**
 * Whether there is time left to continue, also while the timer is hidden.
 * @param {{ getStatus(): string }} timer WorkoutTimer
 */
export function hasTimerInProgress(timer) {
  return ['countdown', 'running', 'paused'].includes(timer.getStatus());
}

/** @param {object} state AppState */
export function captureGeneratorSettings(state) {
  return {
    equipmentStates: { ...state.equipmentStates },
    includeHardMovements: state.includeHardMovements,
    excludedMovements: new Set(state.excludedMovements),
    mode: state.mode,
    format: state.format,
    duration: state.duration
  };
}

/**
 * Put `settings` back into `state` and save. The caller redraws the panel.
 * @param {object} state AppState
 * @param {object} settings from captureGeneratorSettings
 */
export function restoreGeneratorSettings(state, settings) {
  state.equipmentStates = { ...settings.equipmentStates };
  state.includeHardMovements = settings.includeHardMovements;
  state.excludedMovements = new Set(settings.excludedMovements);
  state.mode = settings.mode;
  state.format = settings.format;
  state.duration = settings.duration;
  state.saveToStorage();
}

/** Run `fn` with the guard lifted. */
export function runWithTimerResetAllowed(fn) {
  resetAllowed = true;
  try {
    fn();
  } finally {
    resetAllowed = false;
  }
}

/**
 * Called after a setting has already changed. Returns true when the change is
 * held while the user decides: "Reset timer" runs `onReset` with the guard
 * lifted, "Keep timer" passes the settings accepted before the change to
 * `onKeep`. One prompt covers a burst of changes.
 * @param {object} deps
 * @param {() => boolean} deps.timerInProgress
 * @param {() => void} deps.onReset
 * @param {(accepted: object) => void} deps.onKeep
 */
export function guardSettingsChange({ timerInProgress, onReset, onKeep }) {
  if (resetAllowed || !acceptedSettings || !timerInProgress()) return false;
  if (pendingPrompt) return true;
  const accepted = acceptedSettings;
  confirmTimerReset('Changing this will reset your running timer.').then((reset) => {
    if (reset) runWithTimerResetAllowed(onReset);
    else onKeep(accepted);
  });
  return true;
}

/**
 * For actions that reset the timer on purpose (roll, benchmark, reset
 * preferences, intensity). Call before the action changes anything. Returns true when the
 * action must stop; "Reset timer" re-runs it with the guard lifted.
 * @param {object} deps
 * @param {() => boolean} deps.timerInProgress
 * @param {() => void} deps.rerun
 * @param {string} deps.message
 * @param {() => void} [deps.onKeep]
 */
export function guardWorkoutReplace({ timerInProgress, rerun, message, onKeep }) {
  if (resetAllowed || !timerInProgress()) return false;
  if (!pendingPrompt) {
    confirmTimerReset(message).then((reset) => {
      if (reset) runWithTimerResetAllowed(rerun);
      else onKeep?.();
    });
  }
  return true;
}

/**
 * Show the dialog. Resolves true for "Reset timer", false for "Keep
 * timer" (Escape and other close requests count as Keep).
 * @param {string} message
 * @returns {Promise<boolean>}
 */
export function confirmTimerReset(message) {
  if (pendingPrompt) return pendingPrompt;
  const dialog = document.getElementById('timerResetDialog');
  const card = document.getElementById('timerResetCard');
  const keepBtn = document.getElementById('timerResetKeepBtn');
  const resetBtn = document.getElementById('timerResetConfirmBtn');
  if (!dialog || !keepBtn || !resetBtn || typeof dialog.showModal !== 'function') {
    return Promise.resolve(true); // no dialog support: behave as before
  }
  const desc = document.getElementById('timerResetDialogDesc');
  if (desc) desc.textContent = message;

  pendingPrompt = new Promise((resolve) => {
    const onKeep = () => finish(false);
    const onReset = () => finish(true);
    const onCancel = (e) => {
      e.preventDefault();
      finish(false);
    };
    // Capture on window so the app's global Escape handler (which closes
    // the modal underneath) never sees this key press.
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    };
    const finish = (reset) => {
      keepBtn.removeEventListener('click', onKeep);
      resetBtn.removeEventListener('click', onReset);
      dialog.removeEventListener('cancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
      closeModalEl(dialog, card);
      pendingPrompt = null;
      resolve(reset);
    };
    keepBtn.addEventListener('click', onKeep);
    resetBtn.addEventListener('click', onReset);
    dialog.addEventListener('cancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    openModalEl(dialog, card);
    giveFocus(keepBtn);
  });
  return pendingPrompt;
}
