// The workout timer: the phone's bar (#wodTimerCompactCard), the wide card
// (#wodTimerDesktopCard), the content of the focus modal and the cue effects. Functions that
// need the facade take `ui` first and call back through it, so UI stays the public surface.

import { html } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import { AppState, BiomechanicalStickAnimator, WorkoutTimer } from '../../core/index.js';
import { shortTarget, titleCase } from '../labels.js';
import * as timerFocusModal from '../modals/timer-focus-modal.js';
import { animateHeight, MS, play, reducedMotion, stop } from '../motion.js';
import { renderOwned } from '../render-owned.js';
import { RoundFeedback, tapOrigin } from '../round-feedback.js';
import { measureBar } from '../shell/bar-heights.js';
import { isWide, wideScreen } from '../wide-screen.js';
import {
  animateTimerClose,
  animateTimerOpen,
  focusStart,
  focusToggle,
  isTimerShown,
  renderStartButtons
} from './timer-start.js';

/** Make the timer ready for the shown workout. False when there is nothing to time. */
function prepareTimer(ui) {
  const wod = AppState.currentWod;
  if (ui.isOutdated || !wod?.items?.length) return false;
  if (WorkoutTimer.getPlan()?.wod !== wod) WorkoutTimer.setWorkout(wod, { preserveIfSame: true });
  return true;
}

/** Start or continue the timer, and open it. */
export function startWorkoutTimer(ui) {
  if (!prepareTimer(ui)) return;
  if (!WorkoutTimer.isActive()) WorkoutTimer.startOrPause();
  ui.openWorkoutTimer();
  focusToggle(); // the start button is gone
}

/** Open the timer as it is. */
export function openWorkoutTimer(ui) {
  if (ui._isTimerOpen || !prepareTimer(ui)) return;
  ui._isTimerOpen = true;
  forgetRendered(ui);
  ui.renderTimerSnapshot(WorkoutTimer.getSnapshot());
  animateTimerOpen(isWide());
}

/** Pause the timer and hide it. One that has finished starts over the next time. */
export function closeWorkoutTimer(ui) {
  if (!ui._isTimerOpen) return;
  ui._isTimerOpen = false;
  ui.closeTimerFocusModal();

  if (WorkoutTimer.isActive()) WorkoutTimer.startOrPause();
  if (WorkoutTimer.getStatus() === 'finished') WorkoutTimer.reset();
  WorkoutTimer.suspendAudio(0);

  forgetRendered(ui);
  ui.syncTimerRowHighlights(null);
  animateTimerClose(isWide());
}

/** Draw everything again the next time. */
function forgetRendered(ui) {
  for (const card of timerCards()) card._lastSnapKey = null;
  ui._lastTimerHighlightKey = null;
}

// The focus view duplicates the inline timer cards. While it is open they show
// a blank placeholder instead of live data (their size is kept, so the page
// does not jump). See .timer-card-covered in styles.css.
function setTimerCardsCovered(covered) {
  for (const card of timerCards()) card.classList.toggle('timer-card-covered', covered);
}

export function openTimerFocusModal(ui) {
  ui._lastFocusKey = null;
  setTimerCardsCovered(true);
  timerFocusModal.openTimerFocusModal(
    AppState.currentWod ? titleCase(AppState.currentWod.title) : null
  );
  ui.renderTimerSnapshot(WorkoutTimer.getSnapshot());
}

export function closeTimerFocusModal(ui) {
  setTimerCardsCovered(false);
  timerFocusModal.closeTimerFocusModal(() => {
    ui._lastFocusKey = null;
    if (!ui._isTimerOpen) focusStart(); // closed by End: the bar or card is gone too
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
      focusStart();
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

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function setIconState(root, selector, activeKey) {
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

const TOGGLES = {
  idle: ['play', 'Start'],
  countdown: ['pause', 'Pause'],
  running: ['pause', 'Pause'],
  paused: ['play', 'Resume'],
  finished: ['restart', 'Restart']
};

/** Which part of a timer card the format needs now, besides the clock. */
function partsOf({ format, status }) {
  const isUnderWay = status === 'running' || status === 'paused';
  return {
    // Counting only starts with the clock, not while it says "Get ready".
    rounds: format === 'AMRAP' && (isUnderWay || status === 'finished'),
    finish: format === 'FOR_TIME' && isUnderWay,
    now: (format === 'EMOM' || format === 'INTERVALS') && (isUnderWay || status === 'countdown')
  };
}

const timerCards = () =>
  ['wodTimerCompactCard', 'wodTimerDesktopCard'].map((id) => document.getElementById(id));

/** The current movement and the next one, or nothing where there is none. */
function targetsOf(snap) {
  if (snap.activeItemIndex === 'all') return ['All movements every minute', ''];
  return [shortTarget(snap.liveTargetText), shortTarget(snap.nextTargetText)];
}

/** The parts of the phone's bar or the wide card that differ between formats. */
function renderCardParts(card, snap) {
  setText(card.querySelector('[data-timer-round-word]'), snap.rounds === 1 ? 'round' : 'rounds');

  const parts = partsOf(snap);
  const [now, next] = targetsOf(snap);
  const key = [parts.rounds, parts.finish, parts.now, now, next].join('|');
  if (card._partsKey === key) return;
  card._partsKey = key;

  const nowEl = card.querySelector('[data-timer-active-line]');
  const isNew = nowEl.textContent !== now;
  const change = () => {
    for (const part of card.querySelectorAll('[data-timer-part]')) {
      part.hidden = !parts[part.dataset.timerPart];
    }
    setText(nowEl, now);
    setText(card.querySelector('[data-timer-next-line]'), next);
    card.querySelector('[data-timer-next]').hidden = !next;
    stop(card, 'height'); // for the true height
    measureBar(card); // the current row is scrolled clear of the bar next
  };
  if (!isTimerShown()) return change();
  animateHeight(card, change);
  if (isNew) play(nowEl, [{ opacity: 0.2 }, { opacity: 1 }], { ms: MS.quick, key: 'text' });
}

/** The buttons and the round count of the full-screen timer. */
function renderFocusControls(modal, snap) {
  const { rounds, finish } = partsOf(snap);
  const isAmrap = snap.format === 'AMRAP';
  const minus = modal.querySelector('[data-timer-round-minus]');
  minus.classList.toggle('hidden', !rounds);
  minus.classList.toggle('inline-flex', rounds);
  // For AMRAP its space is reserved before the start, so nothing jumps when the clock starts.
  const strip = modal.querySelector('[data-timer-round-strip]');
  strip.classList.toggle('hidden', !isAmrap);
  strip.classList.toggle('flex', isAmrap);
  strip.classList.toggle('invisible', isAmrap && !rounds);
  // While an AMRAP clock is live, "+1 round" is the primary action.
  modal.querySelector('[data-timer-controls]').dataset.roundMode =
    rounds && snap.status !== 'finished' ? 'live' : '';
  const button = modal.querySelector('[data-timer-context-btn]');
  button.classList.toggle('hidden', !rounds && !finish);
  setText(button, isAmrap ? '+1 round' : 'Finish');
}

export function renderTimerSnapshot(ui, snap) {
  renderStartButtons(AppState.currentWod, WorkoutTimer.getPlan(), snap);
  if (!snap) return;
  if (!ui._isTimerOpen && !ui._isTimerFocusOpen) return;

  const modal = ui._isTimerFocusOpen ? document.getElementById('timerFocusModal') : null;
  const cards = ui._isTimerOpen ? timerCards() : [];

  // Authoritative round count for every counter (no-op when already showing it;
  // animated changes arrive earlier through the `round` cue).
  RoundFeedback.sync(snap.rounds || 0);

  const [toggleIcon, toggleLabel] = TOGGLES[snap.status];
  // Always four digits, so that nothing beside the clock moves.
  const clock = snap.primaryDisplay.padStart(5, '0');
  const ratio = Math.round(Math.max(0, Math.min(1, (snap.progressPct || 0) / 100)) * 1000) / 1000;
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

  for (const root of [...cards, modal]) {
    if (!root || root._lastSnapKey === snapKey) continue;
    root._lastSnapKey = snapKey;

    const each = (name, draw) => root.querySelectorAll(`[data-timer-${name}]`).forEach(draw);
    each('clock', (el) => setText(el, clock));
    each('secondary', (el) => setText(el, snap.secondaryDisplay || ''));
    each('phase', (el) => {
      setText(el, snap.phaseLabel);
      el.dataset.tone = snap.phaseTone;
    });
    each('subphase', (el) => setText(el, snap.subPhaseLabel || ''));
    each('progress', (el) => {
      el.style.transform = `scaleX(${ratio})`;
      el.dataset.tone = snap.phaseTone;
    });
    each('toggle-label', (el) => setText(el, toggleLabel));
    setIconState(root, '[data-timer-toggle-icon]', toggleIcon);
    setIconState(root, '[data-timer-mute-icon]', snap.isMuted ? 'off' : 'on');

    if (root === modal) renderFocusControls(modal, snap);
    else renderCardParts(root, snap);
  }

  if (ui._extensionsInitialized) {
    ui._notifyExtensions('onTimerSnapshot', snap);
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
      const badgeRow = row.querySelector('[data-wod-row-meta]');
      if (badgeRow) {
        const tag = document.createElement('span');
        tag.dataset.timerRowTag = 'now';
        tag.className =
          'text-xs font-bold px-2 py-0.5 rounded-lg bg-volt-700 text-white dark:bg-volt dark:text-zinc-950 whitespace-nowrap';
        tag.textContent = snap.ascendingTarget ? `Now ${snap.ascendingTarget}` : 'Now';
        badgeRow.prepend(tag);
      }
    } else {
      row.classList.add('wod-row-dimmed');
      if (isNext) {
        const badgeRow = row.querySelector('[data-wod-row-meta]');
        if (badgeRow) {
          const tag = document.createElement('span');
          tag.dataset.timerRowTag = 'next';
          tag.className =
            'text-xs font-semibold px-2 py-0.5 rounded-lg bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 whitespace-nowrap';
          tag.textContent = 'Next';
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
    if (!isWide() && (snap.status === 'running' || snap.status === 'countdown')) {
      const activeRow = rows[snap.activeItemIndex];
      if (activeRow && typeof activeRow.scrollIntoView === 'function') {
        activeRow.scrollIntoView({
          behavior: reducedMotion() ? 'instant' : 'smooth',
          block: 'nearest'
        });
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
        <div class="flex items-center gap-3">
          <div class="w-14 h-14 rounded-xl bg-zinc-100 dark:bg-zinc-950 shrink-0 overflow-hidden">
            <canvas id="timerFocusCanvas" width="72" height="72" class="w-14 h-14 block"></canvas>
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-lg font-bold text-zinc-950 dark:text-zinc-50 leading-snug break-words">${targetText}</p>
            ${nextTargetText ? html`<p class="text-base text-zinc-600 dark:text-zinc-400">Next: ${nextTargetText}</p>` : ''}
          </div>
        </div>
      `;

// AMRAP / FOR_TIME / EVERY_MIN: compact checklist of all movements so you always see the WOD
const checklistTemplate = (items) => html`
      <ul class="space-y-2">
        ${items.map(
          (it) => html`
          <li class="flex items-baseline justify-between gap-3 text-base">
            <span class="font-semibold text-zinc-950 dark:text-zinc-50">${it.prescriptionText || it.movement?.name || ''}</span>
            <span class="tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap shrink-0">${it.repsDisplay}</span>
          </li>
        `
        )}
      </ul>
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

/** Where the tap was that the timer answers now. The wave of a round starts there. */
let tappedAt = null;

export function handleTimerCue(ui, cue, snap) {
  if (!cue) return;
  if (cue.type === 'round') {
    // Round feedback has its own visuals; skip the generic card pulse below.
    RoundFeedback.bump(cue.delta, cue.rounds, tappedAt);
    return;
  }
  if (cue.type === 'countdown_pip') return; // the last seconds have their color

  for (const el of [...timerCards(), document.getElementById('timerFocusCard')]) {
    el.classList.remove('timer-cue-pulse');
    void el.offsetWidth;
    el.classList.add('timer-cue-pulse');
  }

  if (cue.type === 'complete' || cue.type === 'time_cap') {
    ui._notifyExtensions('onWorkoutFinished', {
      wod: AppState.currentWod,
      timerSnapshot: snap || WorkoutTimer.getSnapshot(),
      cue
    });
  }
}

const DOUBLE_TAP_MS = 400;

/**
 * After Start other buttons of the phone's bar are under the finger, and after Finish as
 * well. The second tap of a double tap is not meant for them.
 * @returns {{ expect: (e: Event, ...actions: string[]) => void, isOne: (e: Event, action?: string) => boolean }}
 */
function doubleTapGuard() {
  let tap = null;
  return {
    expect: (e, ...actions) => (tap = { actions, at: e.timeStamp }),
    // `detail` is 0 for the keyboard. There is no `action` beside the buttons.
    isOne: (e, action) =>
      e.detail > 0 && !!tap?.actions.includes(action) && e.timeStamp - tap.at < DOUBLE_TAP_MS
  };
}

/**
 * Wire the start buttons, and the controls of the timer's bar, card and focus modal.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindTimerDock({ ui }) {
  // Workout Timer Entry & Delegated Controls
  const secondTap = doubleTapGuard();
  for (const id of ['wodTimeCapBadge', 'wodStartBtn']) {
    document.getElementById(id).addEventListener('click', (e) => {
      // The pill is over the bar's Pause and, to the left of it, its clock.
      secondTap.expect(e, 'toggle', 'focus');
      ui.startWorkoutTimer();
    });
  }

  const handleTimerContainerClick = (e) => {
    tappedAt = tapOrigin(e);
    act(e);
    tappedAt = null;
  };
  const act = (e) => {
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

  const [bar, card] = timerCards();
  bar.addEventListener('click', (e) => {
    const action = e.target.closest('[data-timer-action]')?.dataset.timerAction;
    if (secondTap.isOne(e, action)) return;
    if (action === 'finish') secondTap.expect(e, 'focus'); // the clock grows into its place
    handleTimerContainerClick(e);
  });
  card.addEventListener('click', handleTimerContainerClick);
  // Turning the phone hides the one that has the focus. The browser may have taken the focus
  // from it by then.
  let lastFocused = null;
  document.addEventListener('focusin', (e) => (lastFocused = e.target));
  // A press elsewhere takes the focus away on purpose.
  document.addEventListener('pointerdown', (e) => {
    if (!timerCards().some((el) => el.contains(e.target))) lastFocused = null;
  });
  wideScreen().addEventListener('change', () => {
    const active = document.activeElement;
    const had = active === document.body ? lastFocused : active;
    if (ui._isTimerOpen && timerCards().some((el) => el.contains(had))) focusToggle();
  });

  timerFocusModal.bindTimerFocusModal({ ui: ui, onTimerClick: handleTimerContainerClick });
}
