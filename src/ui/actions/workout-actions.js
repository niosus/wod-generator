// Workout actions: share the setup link, generate / re-roll and reset preferences.
// Sharing a workout lives in modals/share-modal.js.

import {
  AppState,
  DEFAULT_EQUIPMENT_STATES,
  STORAGE_KEY,
  WorkoutSharing
} from '../../core/index.js';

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

    ui.showToast('Setup link copied. It opens WODROLL with your equipment and settings.');
  } catch (err) {
    console.error('Share config error:', err);
    ui.showToast('Could not copy the setup link.', 'error');
  }
}

/**
 * Wire share setup, generate / re-roll and reset preferences.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindWorkoutActions({ ui }) {
  const copyCfgModalBtn = document.getElementById('copyConfigModalBtn');
  if (copyCfgModalBtn) {
    copyCfgModalBtn.addEventListener('click', () => ui.shareConfig());
  }

  // Generate (from Advanced Modal) & Re-Roll WOD Buttons
  document.getElementById('generateWodBtn').addEventListener('click', () => {
    ui.closeAdvancedModal();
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
    ui.closeAdvancedModal();
    ui.generateAndDisplayWod();
    ui.showToast('Settings reset.');
  });
}
