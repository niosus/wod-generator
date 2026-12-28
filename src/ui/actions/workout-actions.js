// Workout actions: share the setup link, roll and reset preferences.
// Sharing a workout lives in modals/share-modal.js.

import {
  AppState,
  DEFAULT_EQUIPMENT_STATES,
  STORAGE_KEY,
  WorkoutSharing
} from '../../core/index.js';
import { confirmLinkCopied } from '../settings/setup-panel.js';

export async function shareConfig(ui) {
  try {
    const shareUrl = WorkoutSharing.createConfigShareUrl(AppState);
    if (window.history && window.history.replaceState) {
      try {
        if (new URL(shareUrl).origin === window.location.origin) {
          window.history.replaceState(null, '', shareUrl);
        }
      } catch {}
    }
    await WorkoutSharing.copyToClipboard(shareUrl);
    confirmLinkCopied();
  } catch (err) {
    console.error('Share config error:', err);
    ui.showToast('Could not copy the setup link.', 'error');
  }
}

/**
 * Wire share setup, roll and reset preferences.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindWorkoutActions({ ui }) {
  document.getElementById('copyConfigModalBtn').addEventListener('click', () => ui.shareConfig());

  // Roll, in Setup and on the workout
  const generateBtn = document.getElementById('generateWodBtn');
  generateBtn.addEventListener('click', () => {
    if (ui._guardTimerFromWorkoutReplace(() => generateBtn.click())) return;
    ui.closeSetup();
    ui.generateAndDisplayWod();
  });
  document.getElementById('rerollWodBtn').addEventListener('click', () => {
    ui.generateAndDisplayWod();
  });
  // Reset Preferences Button
  const resetPrefsBtn = document.getElementById('resetPrefsBtn');
  resetPrefsBtn.addEventListener('click', () => {
    if (
      ui._guardTimerFromWorkoutReplace(
        () => resetPrefsBtn.click(),
        'Resetting settings will also reset your running timer.'
      )
    )
      return;
    localStorage.removeItem(STORAGE_KEY);
    ui.clearConfigUrl();
    AppState.theme = 'system';
    AppState.equipmentStates = { ...DEFAULT_EQUIPMENT_STATES };
    AppState.includeHardMovements = false;
    AppState.initDefaultExclusions();
    AppState.mode = 'smart';
    AppState.format = 'ANY';
    AppState.duration = 'medium';
    AppState.saveToStorage();
    ui.applyTheme();
    ui.renderEquipmentGrid();
    ui.renderMovementMatrix();
    ui.renderParameterControls();
    ui.closeSetup();
    ui.generateAndDisplayWod();
    ui.showToast('Settings reset.');
  });
}
