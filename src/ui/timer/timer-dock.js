// The workout timer: the phone's bar (#wodTimerCompactCard), the wide card
// (#wodTimerDesktopCard), what the full screen (timer-full.js) has in common with them, and the
// cue effects. Functions that need the facade take `ui` first and call back through it, so UI
// stays the public surface.
import { AppState, BiomechanicalStickAnimator, WorkoutTimer } from '../../core/index.js';
import { giveFocus } from '../focus.js';
import { titleCase } from '../labels.js';
import { getActiveModalCount } from '../modals/modal-base.js';
import * as timerFocusModal from '../modals/timer-focus-modal.js';
import { animateHeight, MS, play, pop, reducedMotion, stop } from '../motion.js';
import { RoundFeedback, tapOrigin } from '../round-feedback.js';
import { measureBar } from '../shell/bar-heights.js';
import { isWide, wideScreen } from '../wide-screen.js';
import { bindSecondTap, ignoreSecondTap, isStillCounting, noteCountingTap } from './second-tap.js';
import { renderTapArea } from './timer-full.js';
import { partsOf, placeOf, roundWord, setText, targetsOf } from './timer-parts.js';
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

export function openTimerFocusModal(ui) {
  ui._lastFocusKey = null;
  timerFocusModal.openTimerFocusModal(
    AppState.currentWod ? titleCase(AppState.currentWod.title) : null
  );
  ui.renderTimerSnapshot(WorkoutTimer.getSnapshot());
}

/** Back to the bar or card, which has the focus then. */
export function closeTimerFocusModal(ui) {
  if (!ui._isTimerFocusOpen) return;
  timerFocusModal.closeTimerFocusModal(() => {
    ui._lastFocusKey = null;
  });
  if (!ui._isTimerOpen) return;
  // The dialog gives the focus back to what opened it, in Safari with a ring also after a
  // drag. That is hidden when the phone was turned meanwhile, and nothing had the focus when
  // it was pulled up.
  const { activeElement } = document;
  if (shownCard().contains(activeElement)) giveFocus(activeElement);
  else focusToggle();
  // Its row may have changed out of sight.
  ui._lastTimerHighlightKey = null;
  ui.syncTimerRowHighlights(WorkoutTimer.getSnapshot());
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
    case 'end':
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

function setIconState(root, selector, activeKey, animate) {
  root.querySelectorAll(selector).forEach((el) => {
    const key = el.getAttribute(selector.slice(1, -1));
    const isMatch = key === activeKey;
    if (el.classList.contains('hidden') === isMatch) {
      el.classList.toggle('hidden', !isMatch);
    }
    if (el.classList.contains('inline-flex') !== isMatch) {
      el.classList.toggle('inline-flex', isMatch);
      if (isMatch && animate) pop(el);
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

const timerCards = () =>
  ['wodTimerCompactCard', 'wodTimerDesktopCard'].map((id) => document.getElementById(id));
const shownCard = () => timerCards()[isWide() ? 1 : 0];

/** The parts of the phone's bar or the wide card that differ between formats. */
function renderCardParts(card, snap) {
  setText(card.querySelector('[data-timer-round-word]'), roundWord(snap.rounds));

  const parts = partsOf(snap);
  const [now, next] = targetsOf(snap);
  const key = [...Object.values(parts), now, next].join('|');
  if (card._partsKey === key) return;
  card._partsKey = key;

  const nowEl = card.querySelector('[data-timer-active-line]');
  const isNew = nowEl.textContent !== now;
  const appeared = [];
  const change = () => {
    for (const part of card.querySelectorAll('[data-timer-part]')) {
      const isShown = parts[part.dataset.timerPart];
      if (isShown && part.hidden) appeared.push(part);
      part.hidden = !isShown;
    }
    card.toggleAttribute('data-can-end', parts.end);
    setText(nowEl, now);
    setText(card.querySelector('[data-timer-next-line]'), next);
    card.querySelector('[data-timer-next]').hidden = !next;
    stop(card, 'height'); // for the true height
    measureBar(card); // the current row is scrolled clear of the bar next
  };
  if (!isTimerShown()) return change();
  animateHeight(card, change);
  if (isNew) play(nowEl, [{ opacity: 0.2 }, { opacity: 1 }], { ms: MS.quick, key: 'text' });
  for (const part of appeared) {
    play(part, [{ opacity: 0 }, { opacity: 1 }], { ms: MS.quick, key: 'part' });
  }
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
    const wasDrawn = Boolean(root._lastSnapKey);
    root._lastSnapKey = snapKey;

    const each = (name, draw) => root.querySelectorAll(`[data-timer-${name}]`).forEach(draw);
    each('clock', (el) => setText(el, clock));
    each('secondary', (el) => setText(el, snap.secondaryDisplay || ''));
    each('phase', (el) => {
      setText(el, snap.phaseLabel);
      el.dataset.tone = snap.phaseTone;
    });
    each('subphase', (el) => {
      // The full screen has no "Now" line, so it always says it.
      const isFull = root === modal;
      setText(el, isFull ? snap.subPhaseLabel || '' : placeOf(snap));
      el.hidden = !isFull && !el.textContent; // or its gap stays
    });
    each('progress', (el) => {
      el.style.transform = `scaleX(${ratio})`;
      el.dataset.tone = snap.phaseTone;
    });
    each('toggle-label', (el) => setText(el, toggleLabel));
    setIconState(root, '[data-timer-toggle-icon]', toggleIcon, wasDrawn);
    setIconState(root, '[data-timer-mute-icon]', snap.isMuted ? 'off' : 'on', wasDrawn);

    if (root === modal) renderTapArea(modal, snap);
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
          'text-xs font-bold px-2 py-0.5 rounded-lg bg-tint text-on-primary whitespace-nowrap';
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
            'text-xs font-semibold px-2 py-0.5 rounded-lg bg-fill text-ink whitespace-nowrap';
          tag.textContent = 'Next';
          badgeRow.prepend(tag);
        }
      }
    }
  });

  BiomechanicalStickAnimator.notifyStateChange();

  // On narrow screens, gently keep the active station in view when it switches. The page under
  // a sheet stands still. When the full screen closes, this runs again.
  if (
    getActiveModalCount() === 0 &&
    hasStationHighlight &&
    typeof snap.activeItemIndex === 'number' &&
    snap.activeItemIndex !== ui._lastTimerActiveRow
  ) {
    ui._lastTimerActiveRow = snap.activeItemIndex;
    if (rows[snap.activeItemIndex]) {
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

  for (const el of [...timerCards(), document.querySelector('#timerFocusCard .timer-phase')]) {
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

/** What brings other buttons under the finger. */
const CHANGES_VIEW = ['focus', 'finish', 'end', 'close'];
/** What a finger that still counts rounds could hit when the time is over. */
const AFTER_COUNTING = ['round-plus', 'toggle'];

/**
 * Wire the start buttons, and the controls of the timer's bar, card and focus modal.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindTimerDock({ ui }) {
  // Workout Timer Entry & Delegated Controls
  bindSecondTap();
  for (const id of ['wodTimeCapBadge', 'wodStartBtn']) {
    document.getElementById(id).addEventListener('click', (e) => {
      ignoreSecondTap(e);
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
    const area = e.target.closest('[data-timer-context-btn]');
    // Taps that go on when the time is over change neither the result nor start again.
    const isAmrap = WorkoutTimer.getPlan()?.format === 'AMRAP';
    if (WorkoutTimer.getStatus() !== 'finished') {
      if (isAmrap && (area || actionBtn?.dataset.timerAction === 'round-plus')) noteCountingTap(e);
    } else if (area || AFTER_COUNTING.includes(actionBtn?.dataset.timerAction)) {
      if (isStillCounting(e)) return;
    }
    if (actionBtn) {
      const action = actionBtn.dataset.timerAction;
      if (CHANGES_VIEW.includes(action)) ignoreSecondTap(e);
      ui.handleTimerAction(action);
      return;
    }
    if (!area || area.getAttribute('aria-disabled') === 'true') return;
    if (isAmrap) {
      WorkoutTimer.adjustRounds(1);
      return;
    }
    ignoreSecondTap(e);
    WorkoutTimer.finishNow();
  };

  for (const card of timerCards()) card.addEventListener('click', handleTimerContainerClick);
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

  timerFocusModal.bindTimerFocusModal({
    ui,
    bar: document.getElementById('wodTimerCompactCard'),
    onTimerClick: handleTimerContainerClick
  });
}
