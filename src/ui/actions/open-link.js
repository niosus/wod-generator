// Opening a shared link in the running page. The iPhone app calls this for a link that was
// tapped; the website reads its own address when it starts (UI.init).

import { AppState, WorkoutSharing } from '../../core/index.js';

let turns = 0;
let lastOpened = 0; // the turn of the newest link with something to open

function closeEverything(ui) {
  ui.closeTimerFocusModal();
  ui.closeMovementDemoModal();
  ui.closeScaleModal();
  ui.closeBenchmarksModal();
  ui.closeShareModal();
  ui.closeAdvancedModal();
  ui.closeSetup();
}

function showWorkout(ui, wod) {
  ui.displayWod(wod);
  ui.showSharedNotice(wod);
  window.scrollTo(0, 0);
}

function applySetup(ui, config) {
  // Light or dark is the choice of whoever opens the link.
  AppState.applyConfig({ ...config, theme: AppState.theme });
  AppState.saveToStorage();
  ui.renderEquipmentGrid();
  ui.renderMovementMatrix();
  ui.renderParameterControls();
  ui.generateAndDisplayWod();
  ui.showToast('Custom setup loaded from link.');
}

/**
 * Show the workout or apply the setup of a link. A timer with time left is asked about first.
 * When more links come in meanwhile, only the last one is opened.
 * @param {object} ui the UI facade
 * @param {string} href
 * @returns {Promise<'opened' | 'kept' | 'superseded' | 'unknown' | 'invalid' | 'none'>}
 *   'kept': the user kept the timer. 'unknown': the link needs a newer version; the caller
 *   says so.
 */
export async function openSharedLink(ui, href) {
  turns += 1;
  const turn = turns;
  const link = await WorkoutSharing.readSharedLink(href);
  if (link.kind === 'invalid') ui.showToast("This link can't be read.", 'error');
  if (link.kind !== 'workout' && link.kind !== 'setup') return link.kind;
  if (turn < lastOpened) return 'superseded';
  lastOpened = turn;

  if (ui._hasTimerInProgress()) {
    // Waits for the same answer as a question that is already open, and runs after it.
    const reset = await ui._confirmTimerReset('Opening this link will reset your running timer.');
    if (turn !== lastOpened) return 'superseded';
    if (!reset) return 'kept';
  }
  ui._runWithTimerResetAllowed(() => {
    closeEverything(ui);
    if (link.kind === 'workout') showWorkout(ui, link.wod);
    else applySetup(ui, link.config);
  });
  return 'opened';
}
