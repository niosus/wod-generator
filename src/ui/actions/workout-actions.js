// Workout actions: share and copy the workout or setup link.

import {
  AppState,
  DEFAULT_EQUIPMENT_STATES,
  STORAGE_KEY,
  WorkoutGenerator,
  WorkoutSharing
} from '../../core/index.js';
import { lucide } from '../lucide-icons.js';

let copyWodTimeout = null;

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

export async function shareWod(ui, wod) {
  if (!wod) return;
  const shareBtn = document.getElementById('shareWodBtn');
  const shareLabel = document.getElementById('shareWodLabel');
  try {
    const shareUrl = await WorkoutSharing.createShareUrl(wod);

    if (window.history && window.history.replaceState) {
      try {
        if (new URL(shareUrl).origin === window.location.origin) {
          window.history.replaceState(null, '', shareUrl);
        }
      } catch {}
    }

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
    if (navigator.share && isMobile) {
      try {
        const clockLabel = WorkoutGenerator.getClockBadgeLabel(wod);
        await navigator.share({
          title: `WODROLL: ${wod.title}`,
          text: `${wod.title} (${wod.badgeFormat}${clockLabel ? ' • ' + clockLabel : ''}) - ${wod.prescriptionHeader}`,
          url: shareUrl
        });
        ui.showToast('Workout shared!');
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }

    await WorkoutSharing.copyToClipboard(shareUrl);

    if (shareLabel) shareLabel.textContent = 'Copied!';
    const icon = shareBtn ? shareBtn.querySelector('i') : null;
    if (icon) icon.setAttribute('data-lucide', 'check');
    lucide.createIcons();

    ui.showToast('Workout link copied to clipboard!');

    setTimeout(() => {
      if (shareLabel) shareLabel.textContent = 'Share';
      if (icon) icon.setAttribute('data-lucide', 'share-2');
      lucide.createIcons();
    }, 2200);
  } catch (err) {
    console.error('Share workout error:', err);
    ui.showToast('Could not copy link to clipboard.', 'error');
  }
}

/**
 * Wire share setup, generate / re-roll, share and copy workout, and reset
 * preferences.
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

  // Share WOD Link
  const shareBtn = document.getElementById('shareWodBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      const wod = AppState.currentWod;
      if (!wod) return;
      await ui.shareWod(wod);
    });
  }

  // Copy WOD Card Image (with plain-text fallback)
  const copyWodBtn = document.getElementById('copyWodBtn');
  copyWodBtn.addEventListener('click', async () => {
    const wod = AppState.currentWod;
    if (!wod) return;

    const buildFallbackText = async () => {
      let shareUrl = '';
      try {
        shareUrl = await WorkoutSharing.createShareUrl(wod);
      } catch {}
      const clockLabel = WorkoutGenerator.getClockBadgeLabel(wod);
      const textParts = [
        `${wod.title} (${wod.badgeFormat}${clockLabel ? ' • ' + clockLabel : ''})`,
        WorkoutGenerator.formatBannerPrescriptionHeader(wod.prescriptionHeader, wod.format),
        ...wod.items.map((i) => {
          const subSuffix =
            (i.isOptionalGear || i.isMissingGear) && i.alternative
              ? ` [Or Sub: ${i.alternative.text}]`
              : '';
          return `- ${i.copyText || i.prescriptionText}${subSuffix}`;
        }),
        `\nStimulus: ${wod.stimulus}`
      ];
      if (shareUrl) {
        textParts.push(`\nWorkout Link: ${shareUrl}`);
      }
      return textParts.join('\n');
    };

    let result = { mode: 'text' };
    try {
      result = await WorkoutSharing.copyWodImageToClipboard(wod, buildFallbackText);
    } catch {
      ui.showToast('Could not copy workout to clipboard.', 'error');
      return;
    }

    const label = document.getElementById('copyWodLabel');
    const iconEl = copyWodBtn.querySelector('svg, i');
    if (label) label.textContent = 'Copied!';
    if (iconEl) iconEl.setAttribute('data-lucide', 'check');
    lucide.createIcons();

    ui.showToast(
      result.mode === 'image'
        ? 'Workout card image copied to clipboard!'
        : 'Workout text copied to clipboard!'
    );

    clearTimeout(copyWodTimeout);
    copyWodTimeout = setTimeout(() => {
      if (label) label.textContent = 'Copy';
      const currentIcon = copyWodBtn.querySelector('svg, i');
      if (currentIcon) currentIcon.setAttribute('data-lucide', 'copy');
      lucide.createIcons();
    }, 1800);
  });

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
