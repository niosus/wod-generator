// Workout timer dock (compact and desktop cards), its focus modal content and
// cue effects. Functions that need the facade take `ui` first and call back
// through it, so UI stays the public surface.

import { html } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import {
  AppState,
  BiomechanicalStickAnimator,
  WorkoutGenerator,
  WorkoutTimer
} from '../../core/index.js';
import * as timerFocusModal from '../modals/timer-focus-modal.js';
import { renderOwned } from '../render-owned.js';
import { RoundFeedback } from '../round-feedback.js';

export function toggleWorkoutTimer(ui) {
  if (ui._isTimerOpen) {
    ui.closeWorkoutTimer();
  } else {
    ui.openWorkoutTimer();
  }
}

export function animateWorkspaceFlip(applyLayoutFn) {
  const col = document.getElementById('wodPrimaryColumn');
  const firstRect = col ? col.getBoundingClientRect() : null;

  if (col && col._flipTimer) {
    clearTimeout(col._flipTimer);
    col._flipTimer = null;
  }

  applyLayoutFn();

  if (!col || !firstRect) return;
  const lastRect = col.getBoundingClientRect();
  const dx = firstRect.left - lastRect.left;
  const dy = firstRect.top - lastRect.top;

  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;

  col.style.transition = 'none';
  col.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  col.style.willChange = 'transform';
  void col.offsetWidth;

  requestAnimationFrame(() => {
    col.style.transition = 'transform 0.34s cubic-bezier(0.16, 1, 0.3, 1)';
    col.style.transform = 'translate3d(0, 0, 0)';
  });

  const cleanup = () => {
    col.style.transition = '';
    col.style.transform = '';
    col.style.willChange = '';
    if (col._flipTimer) {
      clearTimeout(col._flipTimer);
      col._flipTimer = null;
    }
  };
  col.addEventListener('transitionend', cleanup, { once: true });
  col._flipTimer = setTimeout(cleanup, 380);
}

export function clearTimerExitStyles(timerSection) {
  if (!timerSection) return;
  if (timerSection._closeTimeout) {
    clearTimeout(timerSection._closeTimeout);
    timerSection._closeTimeout = null;
  }
  timerSection.classList.remove('timer-dock-exit');
  timerSection.style.position = '';
  timerSection.style.top = '';
  timerSection.style.left = '';
  timerSection.style.width = '';
  timerSection.style.zIndex = '';
  timerSection.style.pointerEvents = '';
}

export function openWorkoutTimer(ui) {
  const wod = AppState.currentWod;
  if (ui.isOutdated || !wod || !wod.items || wod.items.length === 0) return;
  if (ui._isTimerOpen) return;
  if (!WorkoutTimer.getPlan() || WorkoutTimer.getPlan().wod !== wod) {
    WorkoutTimer.setWorkout(wod, { preserveIfSame: true });
  }

  ui._isTimerOpen = true;
  const timerSection = document.getElementById('wodTimerSection');
  const grid = document.getElementById('wodWorkspaceGrid');
  const main = document.getElementById('appMain');
  const headerInner = document.getElementById('headerInner');
  const footer = document.getElementById('appFooter');
  const badge = document.getElementById('wodTimeCapBadge');

  ui._clearTimerExitStyles(timerSection);

  ui._animateWorkspaceFlip(() => {
    [main, headerInner, footer].forEach((el) => {
      if (!el) return;
      el.classList.remove('max-w-3xl');
      el.classList.add('max-w-3xl', 'lg:max-w-6xl', 'xl:max-w-[1164px]');
    });

    if (grid) {
      grid.classList.add(
        'lg:grid-cols-[minmax(0,1fr)_340px]',
        'xl:grid-cols-[minmax(0,1fr)_376px]',
        'lg:gap-5',
        'lg:items-start'
      );
    }

    if (timerSection) {
      timerSection.classList.remove('hidden', 'timer-dock-enter');
      void timerSection.offsetWidth;
      timerSection.classList.add('timer-dock-enter');
    }
  });

  if (badge) {
    badge.setAttribute('aria-expanded', 'true');
  }

  if (timerSection) timerSection._lastSnapKey = null;
  ui._lastTimeCapKey = null;
  ui._lastTimerHighlightKey = null;
  ui.renderTimerSnapshot(WorkoutTimer.getSnapshot());
}

export function closeWorkoutTimer(ui) {
  if (!ui._isTimerOpen) return;
  ui._isTimerOpen = false;
  ui.closeTimerFocusModal();

  if (WorkoutTimer.isActive()) {
    WorkoutTimer.startOrPause();
  }
  WorkoutTimer.suspendAudio(0);

  const timerSection = document.getElementById('wodTimerSection');
  if (timerSection) timerSection._lastSnapKey = null;
  ui._lastTimeCapKey = null;
  ui._lastTimerHighlightKey = null;
  const grid = document.getElementById('wodWorkspaceGrid');
  const main = document.getElementById('appMain');
  const headerInner = document.getElementById('headerInner');
  const footer = document.getElementById('appFooter');
  const badge = document.getElementById('wodTimeCapBadge');

  const timerRect =
    timerSection && !timerSection.classList.contains('hidden')
      ? timerSection.getBoundingClientRect()
      : null;

  ui._clearTimerExitStyles(timerSection);

  if (timerSection && timerRect && timerRect.width > 0) {
    timerSection.classList.remove('timer-dock-enter');
    timerSection.style.position = 'fixed';
    timerSection.style.top = `${timerRect.top}px`;
    timerSection.style.left = `${timerRect.left}px`;
    timerSection.style.width = `${timerRect.width}px`;
    timerSection.style.zIndex = '15';
    timerSection.style.pointerEvents = 'none';
  }

  ui._animateWorkspaceFlip(() => {
    if (grid) {
      grid.classList.remove(
        'lg:grid-cols-[minmax(0,1fr)_340px]',
        'xl:grid-cols-[minmax(0,1fr)_376px]',
        'lg:gap-5',
        'lg:items-start'
      );
    }
    [main, headerInner, footer].forEach((el) => {
      if (!el) return;
      el.classList.remove('lg:max-w-6xl', 'xl:max-w-[1164px]');
      el.classList.add('max-w-3xl');
    });
  });

  if (timerSection) {
    if (timerRect && timerRect.width > 0) {
      void timerSection.offsetWidth;
      timerSection.classList.add('timer-dock-exit');
      const finalizeClose = () => {
        if (ui._isTimerOpen) return;
        timerSection.classList.add('hidden');
        ui._clearTimerExitStyles(timerSection);
      };
      timerSection.addEventListener('animationend', finalizeClose, { once: true });
      timerSection._closeTimeout = setTimeout(finalizeClose, 280);
    } else {
      timerSection.classList.add('hidden');
    }
  }

  if (badge) {
    badge.setAttribute('aria-expanded', 'false');
  }

  ui.syncTimerRowHighlights(null);
  if (AppState.currentWod) {
    const timeCapTextEl = document.getElementById('wodTimeCapText');
    if (timeCapTextEl) {
      timeCapTextEl.textContent = WorkoutGenerator.getClockBadgeLabel(AppState.currentWod);
    }
  }
  ui._updateTimeCapBadgeState(false, 'idle');
}

// The focus view duplicates the inline timer cards. While it is open they show
// a blank placeholder instead of live data (their size is kept, so the page
// does not jump). See .timer-card-covered in styles.css.
function setTimerCardsCovered(covered) {
  ['wodTimerCompactCard', 'wodTimerDesktopCard'].forEach((id) => {
    document.getElementById(id)?.classList.toggle('timer-card-covered', covered);
  });
}

export function openTimerFocusModal(ui) {
  ui._lastFocusKey = null;
  setTimerCardsCovered(true);
  timerFocusModal.openTimerFocusModal(AppState.currentWod ? AppState.currentWod.title || '' : null);
  ui.renderTimerSnapshot(WorkoutTimer.getSnapshot());
}

export function closeTimerFocusModal(ui) {
  setTimerCardsCovered(false);
  timerFocusModal.closeTimerFocusModal(() => {
    ui._lastFocusKey = null;
  });
}

export function handleTimerAction(ui, action) {
  switch (action) {
    case 'toggle':
      WorkoutTimer.startOrPause();
      break;
    case 'reset':
      WorkoutTimer.reset();
      break;
    case 'mute':
      WorkoutTimer.toggleMute();
      break;
    case 'focus':
      ui.openTimerFocusModal();
      break;
    case 'close':
      ui.closeWorkoutTimer();
      break;
    case 'finish':
      WorkoutTimer.finishNow();
      break;
    case 'round-plus':
      WorkoutTimer.adjustRounds(1);
      break;
    case 'round-minus':
      WorkoutTimer.adjustRounds(-1);
      break;
  }
}

export function setText(el, val) {
  const str = val == null ? '' : String(val);
  if (el && el.textContent !== str) {
    el.textContent = str;
  }
}

export function setClass(el, cls) {
  if (el && el.className !== cls) {
    el.className = cls;
  }
}

export function setIconState(root, selector, activeKey) {
  if (!root) return;
  root.querySelectorAll(selector).forEach((el) => {
    const key = el.getAttribute(selector.slice(1, -1));
    const isMatch = key === activeKey;
    if (el.classList.contains('hidden') === isMatch) {
      el.classList.toggle('hidden', !isMatch);
    }
    if (el.classList.contains('inline-flex') !== isMatch) {
      el.classList.toggle('inline-flex', isMatch);
    }
  });
}

export function updateTimeCapBadgeState(ui, isOpen, status, liveClockText = null) {
  const badge = document.getElementById('wodTimeCapBadge');
  const textEl = document.getElementById('wodTimeCapText');
  if (!badge) return;

  const nextText =
    isOpen && status !== 'idle' && liveClockText
      ? liveClockText
      : AppState.currentWod
        ? WorkoutGenerator.getClockBadgeLabel(AppState.currentWod)
        : '';
  const stateKey = `${isOpen}:${status}:${nextText}`;
  if (ui._lastTimeCapKey === stateKey) return;
  ui._lastTimeCapKey = stateKey;

  const isRunning = status === 'running' || status === 'countdown';
  if (isOpen) {
    ui._setClass(
      badge,
      'inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold tabular-nums text-zinc-950 dark:text-volt bg-sky-50 dark:bg-volt/15 border border-volt-600/50 dark:border-volt/60 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer'
    );
    ui._setIconState(badge, '[data-cap-icon]', isRunning ? 'pause' : 'timer');
  } else {
    ui._setClass(
      badge,
      'inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold tabular-nums text-zinc-800 dark:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-volt px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer'
    );
    ui._setIconState(badge, '[data-cap-icon]', 'play');
  }

  if (textEl && AppState.currentWod) {
    ui._setText(textEl, nextText);
  }
}

export function renderTimerSnapshot(ui, snap) {
  if (!snap) return;

  ui._updateTimeCapBadgeState(ui._isTimerOpen, snap.status, snap.primaryDisplay);
  if (!ui._isTimerOpen && !ui._isTimerFocusOpen) return;

  const roots = [
    ui._isTimerOpen ? document.getElementById('wodTimerSection') : null,
    ui._isTimerFocusOpen ? document.getElementById('timerFocusModal') : null
  ].filter(Boolean);

  // Authoritative round count for every counter (no-op when already showing it;
  // animated changes arrive earlier through the `round` cue).
  RoundFeedback.sync(snap.rounds || 0);

  const toneDotClasses = {
    idle: 'bg-zinc-400 dark:bg-zinc-500',
    countdown: 'bg-amber-500',
    work: 'bg-volt-600 dark:bg-volt',
    rest: 'bg-amber-500 dark:bg-amber-400',
    warning: 'bg-rose-500',
    done: 'bg-emerald-500'
  };

  const tonePhaseClasses = {
    idle: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200',
    countdown: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
    work: 'bg-zinc-950 text-white dark:bg-volt dark:text-zinc-950',
    rest: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
    warning: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35',
    done: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
  };

  const toneProgressClasses = {
    idle: 'bg-zinc-400 dark:bg-zinc-600',
    countdown: 'bg-amber-500',
    work: 'bg-zinc-950 dark:bg-volt',
    rest: 'bg-amber-500 dark:bg-amber-400',
    warning: 'bg-rose-500',
    done: 'bg-emerald-500'
  };

  const isRunning = snap.status === 'running' || snap.status === 'countdown';
  const toggleIconKey = isRunning ? 'pause' : snap.status === 'finished' ? 'restart' : 'play';
  const toggleLabelText = isRunning
    ? 'Pause'
    : snap.status === 'paused'
      ? 'Resume'
      : snap.status === 'finished'
        ? 'Restart'
        : 'Start';
  const muteIconKey = snap.isMuted ? 'off' : 'on';
  const ratio = Math.round(Math.max(0, Math.min(1, (snap.progressPct || 0) / 100)) * 1000) / 1000;
  const nextTransform = `scaleX(${ratio})`;
  const progressClass = `h-full w-full origin-left transition-transform duration-150 ${toneProgressClasses[snap.phaseTone] || toneProgressClasses.work}`;
  const snapKey = [
    snap.status,
    snap.format,
    snap.primaryDisplay,
    snap.secondaryDisplay || '',
    snap.phaseLabel,
    snap.phaseTone,
    snap.subPhaseLabel || '',
    ratio,
    snap.liveTargetText || '',
    snap.nextTargetText || '',
    snap.rounds || 0,
    snap.isMuted ? 1 : 0
  ].join('|');

  roots.forEach((root) => {
    if (root._lastSnapKey === snapKey) return;
    root._lastSnapKey = snapKey;

    root.querySelectorAll('[data-timer-clock]').forEach((el) => {
      ui._setText(el, snap.primaryDisplay);
    });
    root.querySelectorAll('[data-timer-secondary]').forEach((el) => {
      ui._setText(el, snap.secondaryDisplay || '');
    });
    root.querySelectorAll('[data-timer-phase]').forEach((el) => {
      ui._setText(el, snap.phaseLabel);
      let base =
        'px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap';
      if (el.hasAttribute('data-timer-phase-row1')) {
        base =
          'hidden min-[360px]:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0';
      } else if (el.hasAttribute('data-timer-phase-xs')) {
        base =
          'inline-block min-[360px]:hidden px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0';
      }
      ui._setClass(el, `${base} ${tonePhaseClasses[snap.phaseTone] || tonePhaseClasses.idle}`);
    });
    root.querySelectorAll('[data-timer-subphase]').forEach((el) => {
      ui._setText(el, snap.subPhaseLabel || '');
    });
    root.querySelectorAll('[data-timer-status-dot]').forEach((el) => {
      const sizeCls = el.closest('#timerFocusCard') ? 'w-2.5 h-2.5' : 'w-2 h-2';
      ui._setClass(
        el,
        `${sizeCls} rounded-full shrink-0 ${toneDotClasses[snap.phaseTone] || toneDotClasses.idle}`
      );
    });
    root.querySelectorAll('[data-timer-progress]').forEach((el) => {
      if (el.style.transform !== nextTransform) {
        el.style.transform = nextTransform;
      }
      ui._setClass(el, progressClass);
    });
    root.querySelectorAll('[data-timer-toggle-label]').forEach((el) => {
      ui._setText(el, toggleLabelText);
    });
    ui._setIconState(root, '[data-timer-toggle-icon]', toggleIconKey);
    ui._setIconState(root, '[data-timer-mute-icon]', muteIconKey);

    // Active / next movement lines
    root.querySelectorAll('[data-timer-active-line]').forEach((el) => {
      if (snap.liveTargetText) {
        ui._setText(el, snap.liveTargetText);
      } else if (snap.format === 'AMRAP') {
        // The AMRAP round readout lives in its own animated element.
        ui._setText(el, '');
      } else if (snap.format === 'FOR_TIME') {
        ui._setText(el, snap.subPhaseLabel || '');
      } else {
        ui._setText(el, '');
      }
    });

    root.querySelectorAll('[data-timer-next-line]').forEach((el) => {
      ui._setText(el, snap.nextTargetText ? `Next: ${snap.nextTargetText}` : '');
    });

    root.querySelectorAll('[data-timer-compact-right]').forEach((el) => {
      const showForTimeFinish =
        snap.format === 'FOR_TIME' && (snap.status === 'running' || snap.status === 'paused');
      if (snap.format === 'AMRAP' || showForTimeFinish) {
        ui._setText(el, '');
        el.classList.add('hidden');
      } else {
        el.classList.remove('hidden');
        ui._setText(
          el,
          snap.nextTargetText ? `Next: ${snap.nextTargetText}` : snap.secondaryDisplay || ''
        );
      }
    });

    // Round counting only exists once the AMRAP clock has actually started
    // (not while idle or during the get-ready countdown).
    const isAmrap = snap.format === 'AMRAP';
    const roundsActive =
      isAmrap &&
      (snap.status === 'running' || snap.status === 'paused' || snap.status === 'finished');
    root.querySelectorAll('[data-timer-round-minus]').forEach((btn) => {
      btn.classList.toggle('hidden', !roundsActive);
      btn.classList.toggle('inline-flex', roundsActive);
    });
    // Compact card round readout.
    root.querySelectorAll('[data-timer-compact-rounds]').forEach((el) => {
      el.classList.toggle('hidden', !roundsActive);
    });
    // Focus view round counter strip. For AMRAP its space is reserved before
    // the start (invisible) so the card does not jump when the clock starts.
    root.querySelectorAll('[data-timer-round-strip]').forEach((el) => {
      el.classList.toggle('hidden', !isAmrap);
      el.classList.toggle('flex', isAmrap);
      el.classList.toggle('invisible', isAmrap && !roundsActive);
    });
    // Focus view: while an AMRAP clock is live, "+1 Round" is the primary action.
    const roundModeLive = isAmrap && (snap.status === 'running' || snap.status === 'paused');
    root.querySelectorAll('[data-timer-controls]').forEach((el) => {
      const mode = roundModeLive ? 'live' : '';
      if ((el.dataset.roundMode || '') !== mode) el.dataset.roundMode = mode;
    });

    const compactCard = root.querySelector('#wodTimerCompactCard');
    if (compactCard) {
      const compactReset = compactCard.querySelector('[data-timer-action="reset"]');
      if (compactReset) {
        const hideReset = snap.status === 'idle';
        compactReset.classList.toggle('hidden', hideReset);
        compactReset.classList.toggle('flex', !hideReset);
      }
    }

    // Contextual mobile / focus button (+1 Rnd for AMRAP, Finish for For Time)
    root.querySelectorAll('[data-timer-context-btn]').forEach((btn) => {
      if (snap.format === 'AMRAP') {
        btn.classList.toggle('hidden', !roundsActive);
        ui._setText(btn, btn.closest('#wodTimerCompactCard') ? '+1 Rnd' : '+1 Round');
      } else if (
        snap.format === 'FOR_TIME' &&
        (snap.status === 'running' || snap.status === 'paused')
      ) {
        btn.classList.remove('hidden');
        ui._setText(btn, 'Finish');
      } else {
        btn.classList.add('hidden');
      }
    });
  });

  if (ui._extensionsInitialized) {
    ui._notifyExtensions('onTimerSnapshot', snap);
  }

  // Desktop side card contextual panels
  const desktopCard = document.getElementById('wodTimerDesktopCard');
  if (desktopCard) {
    const desktopKey = `${snap.format}|${snap.status}|${snap.nextTargetText || ''}|${snap.ascendingTarget || ''}`;
    if (desktopCard._lastDesktopKey !== desktopKey) {
      desktopCard._lastDesktopKey = desktopKey;
      const stationBox = desktopCard.querySelector('[data-timer-station-box]');
      const nextWrap = desktopCard.querySelector('[data-timer-next-wrap]');
      const ascPill = desktopCard.querySelector('[data-timer-ascending-pill]');
      const amrapBox = desktopCard.querySelector('[data-timer-amrap-box]');
      const forTimeBox = desktopCard.querySelector('[data-timer-fortime-box]');

      const isStationFormat = snap.format === 'EMOM' || snap.format === 'INTERVALS';
      if (stationBox) stationBox.classList.toggle('hidden', !isStationFormat);
      if (nextWrap) nextWrap.classList.toggle('hidden', !snap.nextTargetText);
      if (ascPill) {
        ascPill.classList.toggle('hidden', !snap.ascendingTarget);
        if (snap.ascendingTarget) ui._setText(ascPill, snap.ascendingTarget);
      }
      if (amrapBox) {
        const started =
          snap.status === 'running' || snap.status === 'paused' || snap.status === 'finished';
        amrapBox.classList.toggle('hidden', snap.format !== 'AMRAP' || !started);
      }
      if (forTimeBox) {
        const showFinish =
          snap.format === 'FOR_TIME' && (snap.status === 'running' || snap.status === 'paused');
        forTimeBox.classList.toggle('hidden', !showFinish);
      }
    }
  }

  ui.syncTimerRowHighlights(snap);
  if (ui._isTimerFocusOpen) {
    ui.renderTimerFocusMovements(snap);
  }
}

export function syncTimerRowHighlights(ui, snap) {
  const listEl = document.getElementById('wodMovementsList');
  if (!listEl) return;

  const hasStationHighlight = Boolean(
    snap &&
      ui._isTimerOpen &&
      (snap.format === 'EMOM' || snap.format === 'INTERVALS') &&
      snap.status !== 'idle' &&
      snap.status !== 'finished' &&
      snap.activeItemIndex !== null &&
      snap.activeItemIndex !== undefined
  );

  const highlightKey = hasStationHighlight
    ? `${snap.activeItemIndex}:${snap.nextItemIndex ?? ''}:${snap.ascendingTarget || ''}`
    : 'none';

  if (ui._lastTimerHighlightKey === highlightKey) {
    return;
  }
  ui._lastTimerHighlightKey = highlightKey;

  const rows = Array.from(listEl.querySelectorAll('[data-wod-row-index]'));
  rows.forEach((row, idx) => {
    row.classList.remove('wod-row-active', 'wod-row-dimmed');
    const existingTag = row.querySelector('[data-timer-row-tag]');
    if (existingTag) existingTag.remove();

    if (!hasStationHighlight) return;

    const isAll = snap.activeItemIndex === 'all';
    const isActive = isAll || snap.activeItemIndex === idx;
    const isNext = !isAll && snap.nextItemIndex === idx;

    if (isActive) {
      row.classList.add('wod-row-active');
      const badgeRow = row.querySelector('.flex.flex-wrap.items-center.gap-1\\.5.mb-1');
      if (badgeRow) {
        const tag = document.createElement('span');
        tag.dataset.timerRowTag = 'now';
        tag.className =
          'font-mono text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-volt-600 text-white dark:bg-volt dark:text-zinc-950 whitespace-nowrap';
        tag.textContent = snap.ascendingTarget ? `NOW • ${snap.ascendingTarget}` : 'NOW';
        badgeRow.prepend(tag);
      }
    } else {
      row.classList.add('wod-row-dimmed');
      if (isNext) {
        const badgeRow = row.querySelector('.flex.flex-wrap.items-center.gap-1\\.5.mb-1');
        if (badgeRow) {
          const tag = document.createElement('span');
          tag.dataset.timerRowTag = 'next';
          tag.className =
            'font-mono text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 whitespace-nowrap';
          tag.textContent = 'NEXT';
          badgeRow.prepend(tag);
        }
      }
    }
  });

  BiomechanicalStickAnimator.notifyStateChange();

  // On narrow screens, gently keep the active station in view when it switches
  if (
    hasStationHighlight &&
    typeof snap.activeItemIndex === 'number' &&
    snap.activeItemIndex !== ui._lastTimerActiveRow
  ) {
    ui._lastTimerActiveRow = snap.activeItemIndex;
    if (!ui._isTimerFocusOpen && rows[snap.activeItemIndex]) {
      BiomechanicalStickAnimator.playPreview(rows[snap.activeItemIndex]);
    }
    if (window.innerWidth < 1024 && (snap.status === 'running' || snap.status === 'countdown')) {
      const activeRow = rows[snap.activeItemIndex];
      if (activeRow && typeof activeRow.scrollIntoView === 'function') {
        activeRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  } else if (!hasStationHighlight) {
    ui._lastTimerActiveRow = null;
  }
}

// The focus modal's movement area is redrawn from scratch whenever its content
// key changes (as the old innerHTML did), so the canvas is always new.
let focusRender = 0;

const activeMovementTemplate = (targetText, nextTargetText) => html`
        <div class="rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-volt-600/50 dark:border-volt/50 p-3 flex items-center gap-3">
          <div class="w-14 h-14 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
            <canvas id="timerFocusCanvas" width="72" height="72" class="w-14 h-14 block"></canvas>
          </div>
          <div class="min-w-0 flex-1">
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-volt-600 dark:text-volt">Active Movement</span>
            <p class="text-base font-extrabold text-zinc-950 dark:text-white leading-snug break-words">${targetText}</p>
            ${nextTargetText ? html`<p class="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">Next: ${nextTargetText}</p>` : ''}
          </div>
        </div>
      `;

// AMRAP / FOR_TIME / EVERY_MIN: compact checklist of all movements so you always see the WOD
const checklistTemplate = (items) => html`
      <div class="rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800/80 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
        ${items.map(
          (it) => html`
          <div class="px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-zinc-900 dark:text-zinc-100 truncate">${it.prescriptionText || it.movement?.name || ''}</span>
            <span class="font-mono font-bold px-2 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0">${it.repsDisplay}</span>
          </div>
        `
        )}
      </div>
    `;

export function renderTimerFocusMovements(ui, snap) {
  const area = document.getElementById('timerFocusMovementsArea');
  const wod = AppState.currentWod;
  if (!area || !wod || !Array.isArray(wod.items)) return;

  const focusKey = `${wod.title}:${snap.format}:${snap.activeItemIndex}:${snap.ascendingTarget || ''}:${snap.nextTargetText || ''}`;
  if (ui._lastFocusKey === focusKey) return;
  ui._lastFocusKey = focusKey;

  BiomechanicalStickAnimator.unregisterCanvasesIn(area);
  if (
    (snap.format === 'EMOM' || snap.format === 'INTERVALS') &&
    typeof snap.activeItemIndex === 'number'
  ) {
    const item = wod.items[snap.activeItemIndex];
    const mov = item?.movement;
    if (!mov) return;
    const targetText = snap.liveTargetText || `${item.repsDisplay} ${mov.name}`;

    focusRender += 1;
    renderOwned(keyed(focusRender, activeMovementTemplate(targetText, snap.nextTargetText)), area);
    const canvas = document.getElementById('timerFocusCanvas');
    if (canvas) {
      BiomechanicalStickAnimator.registerCanvas(canvas, mov.poseType, { mode: 'preview' });
    }
    return;
  }

  focusRender += 1;
  renderOwned(keyed(focusRender, checklistTemplate(wod.items)), area);
}

export function pulseOnce(el, animClass) {
  if (!el) return;
  el.classList.remove(animClass);
  void el.offsetWidth;
  el.classList.add(animClass);
  el.addEventListener(
    'animationend',
    () => {
      el.classList.remove(animClass);
    },
    { once: true }
  );
}

export function animateTimerRefresh(ui) {
  if (!ui._isTimerOpen) return;
  const timerSection = document.getElementById('wodTimerSection');
  if (!timerSection) return;

  [
    document.getElementById('wodTimerCompactCard'),
    document.getElementById('wodTimerDesktopCard')
  ].forEach((card) => {
    ui._pulseOnce(card, 'wod-card-refresh');
  });

  timerSection.querySelectorAll('[data-timer-accent]').forEach((bar) => {
    ui._pulseOnce(bar, 'accent-glow-sweep');
  });
  timerSection.querySelectorAll('[data-timer-clock], [data-timer-phase]').forEach((el) => {
    ui._pulseOnce(el, 'rep-pulse');
  });
  timerSection
    .querySelectorAll('[data-timer-active-line], [data-timer-secondary]')
    .forEach((el) => {
      ui._pulseOnce(el, 'text-pulse');
    });
}

export function handleTimerCue(ui, cue, snap) {
  if (!cue) return;
  if (cue.type === 'round') {
    // Round feedback has its own visuals; skip the generic card pulse below.
    RoundFeedback.bump(cue.delta, cue.rounds);
    return;
  }
  if (cue.type === 'countdown_pip') {
    document
      .querySelectorAll('#wodTimerSection [data-timer-clock], #timerFocusModal [data-timer-clock]')
      .forEach((el) => {
        el.classList.remove('timer-warning-tick');
        void el.offsetWidth;
        el.classList.add('timer-warning-tick');
      });
    return;
  }

  const pulseTargets = [
    document.getElementById('wodTimerCompactCard'),
    document.getElementById('wodTimerDesktopCard'),
    document.getElementById('timerFocusCard')
  ].filter(Boolean);

  pulseTargets.forEach((el) => {
    el.classList.remove('timer-cue-pulse');
    void el.offsetWidth;
    el.classList.add('timer-cue-pulse');
  });

  const accentBar = document.getElementById('wodAccentBar');
  if (
    accentBar &&
    (cue.type === 'minute_change' || cue.type === 'complete' || cue.type === 'time_cap')
  ) {
    accentBar.classList.remove('accent-glow-sweep');
    void accentBar.offsetWidth;
    accentBar.classList.add('accent-glow-sweep');
  }

  if (cue.type === 'complete' || cue.type === 'time_cap') {
    ui._notifyExtensions('onWorkoutFinished', {
      wod: AppState.currentWod,
      timerSnapshot: snap || WorkoutTimer.getSnapshot(),
      cue
    });
  }
}

/**
 * Wire the time-cap badge (opens the timer), the timer controls in the dock
 * and in the focus modal.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindTimerDock({ ui }) {
  // Workout Timer Entry & Delegated Controls
  const timeCapBadge = document.getElementById('wodTimeCapBadge');
  if (timeCapBadge) {
    timeCapBadge.addEventListener('click', () => ui.toggleWorkoutTimer());
  }

  const handleTimerContainerClick = (e) => {
    const actionBtn = e.target.closest('[data-timer-action]');
    if (actionBtn) {
      ui.handleTimerAction(actionBtn.dataset.timerAction);
      return;
    }
    const ctxBtn = e.target.closest('[data-timer-context-btn]');
    if (ctxBtn) {
      const snap = WorkoutTimer.getSnapshot();
      if (!snap) return;
      if (snap.format === 'AMRAP') {
        WorkoutTimer.adjustRounds(1);
      } else if (snap.format === 'FOR_TIME') {
        WorkoutTimer.finishNow();
      }
    }
  };

  const timerSection = document.getElementById('wodTimerSection');
  if (timerSection) {
    timerSection.addEventListener('click', handleTimerContainerClick);
  }

  timerFocusModal.bindTimerFocusModal({ ui: ui, onTimerClick: handleTimerContainerClick });
}
