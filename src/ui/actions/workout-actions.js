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

    const headerLabel = document.getElementById('shareConfigLabel');
    if (headerLabel) {
      headerLabel.textContent = 'Copied!';
      setTimeout(() => {
        headerLabel.textContent = 'Share Setup';
      }, 2000);
    }
    ui.showToast('Short setup link copied! Anyone opening it gets your exact gear & settings.');
  } catch (err) {
    console.error('Share config error:', err);
    ui.showToast('Could not copy setup link to clipboard.', 'error');
  }
}

/**
 * Wire share setup, generate / re-roll and reset preferences.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindWorkoutActions({ ui }) {
  // Share Config (Header + Advanced Modal Footer)
  const shareCfgBtn = document.getElementById('shareConfigBtn');
  if (shareCfgBtn) {
    shareCfgBtn.addEventListener('click', () => ui.shareConfig());
  }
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
  const outdatedRollBtn = document.getElementById('outdatedOverlayRollBtn');
  if (outdatedRollBtn) {
    outdatedRollBtn.addEventListener('click', () => {
      ui.generateAndDisplayWod();
    });
  }

  // Reset Preferences Button
  const resetPrefsBtn = document.getElementById('resetPrefsBtn');
  resetPrefsBtn.addEventListener('click', () => {
    if (
      ui._guardTimerFromWorkoutReplace(
        () => resetPrefsBtn.click(),
        'Resetting preferences will reset your running timer.'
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
    ui.showToast('Preferences reset to defaults.');
  });
}
