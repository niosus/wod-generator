// The workout timer: the phone's bar (#wodTimerCompactCard), the wide card
// (#wodTimerDesktopCard), what the full screen (timer-full.js) has in common with them, and the
// cue effects. Functions that need the facade take `ui` first and call back through it, so UI
// stays the public surface.
import { AppState, WorkoutTimer } from '../../core/index.js';
import { giveFocus } from '../focus.js';
import { titleCase } from '../labels.js';
import * as timerFocusModal from '../modals/timer-focus-modal.js';
import { animateHeight, canMove, MS, play, pop, stop } from '../motion.js';
import { RoundFeedback, tapOrigin } from '../round-feedback.js';
import { measureBar } from '../shell/bar-heights.js';
import { isWide, wideScreen } from '../wide-screen.js';
import {
  bindSecondTap,
  ignoreSecondTap,
  isRightAfterCount,
  isStillCounting,
  noteCountingTap
} from './second-tap.js';
import { renderTapArea } from './timer-full.js';
import {
  partsOf,
  placeOf,
  roundAction,
  roundCaption,
  roundsOfTarget,
  setText,
  targetsOf
} from './timer-parts.js';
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
  forgetRendered();
  ui.renderTimerSnapshot(WorkoutTimer.getSnapshot());
  animateTimerOpen(isWide());
}

/** Clear the timer and hide it, without asking. */
export function closeWorkoutTimer(ui) {
  if (!ui._isTimerOpen) return;
  ui._isTimerOpen = false;
  ui.closeTimerFocusModal();
  WorkoutTimer.reset();

  forgetRendered();
  animateTimerClose(isWide());
}

/** End the workout. The clock is paused while the question about that is open. */
export async function stopWorkoutTimer(ui) {
  if (WorkoutTimer.getStatus() === 'running') WorkoutTimer.startOrPause();
  if (!(await ui.confirmTimerStop())) return;
  ui.closeWorkoutTimer();
  focusStart();
}

/** Back to the start, where the timer waits for Start. */
export async function restartWorkoutTimer(ui) {
  if (!(await ui.confirmTimerRestart())) return;
  WorkoutTimer.reset();
  // The button for it is gone.
  if (ui._isTimerFocusOpen) giveFocus(fullToggle());
  else focusToggle();
}

const fullToggle = () => document.querySelector('#timerFocusCard [data-timer-action="toggle"]');

/** The large button: start, pause, go on, or back to the start when it is over. */
function toggleTimer(ui) {
  const status = WorkoutTimer.getStatus();
  if (status === 'finished') ui.restartWorkoutTimer();
  // Before the clock runs there is nothing to pause.
  else if (status === 'countdown') WorkoutTimer.reset();
  else WorkoutTimer.startOrPause();
}

/** Draw everything again the next time. */
function forgetRendered() {
  for (const card of timerCards()) card._lastSnapKey = null;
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
}

export function handleTimerAction(ui, action) {
  switch (action) {
    case 'toggle':
      toggleTimer(ui);
      break;
    case 'restart':
      ui.restartWorkoutTimer();
      break;
    case 'mute':
      WorkoutTimer.toggleMute();
      break;
    case 'focus':
      ui.openTimerFocusModal();
      break;
    case 'stop':
      ui.stopWorkoutTimer();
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

/** The count, and what its button does. The last round of a For Time workout finishes it. */
function renderCount(card, snap) {
  const { roundTarget, isLastRound } = snap;
  setText(card.querySelector('[data-timer-round-word]'), roundCaption(snap));
  setText(card.querySelector('[data-timer-round-target]'), roundTarget ? `of ${roundTarget}` : '');
  card.toggleAttribute('data-last', Boolean(isLastRound));
  card.querySelector('[data-timer-last]').hidden = !isLastRound;
  const plus = card.querySelector('[data-timer-action="round-plus"]');
  const action = roundAction(snap);
  // The phone's button has the count in it, the wide card's has not.
  const hasCount = plus.matches('[data-timer-part]');
  const count = roundTarget ? roundsOfTarget(snap) : `${snap.rounds} ${roundCaption(snap)}`;
  // In the order it is read on the screen.
  const name = isLastRound ? `${action}, ${count}` : `${count}. ${action}`;
  plus.ariaLabel = hasCount ? name : action;
  if (!hasCount) plus.title = action;
}

/** The parts of the phone's bar or the wide card that differ between formats. */
function renderCardParts(card, snap) {
  const isPaused = snap.status === 'paused';
  card.toggleAttribute('data-paused', isPaused);
  renderCount(card, snap);
  for (const button of card.querySelectorAll('[data-timer-action^="round-"]')) {
    button.setAttribute('aria-disabled', String(isPaused));
  }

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

// The countdown is too short to be drawn in steps. Its bar runs by itself, and every draw
// only checks that it has not left the timer's clock.
const sweeps = new WeakMap();

function sweepCountdown(el, snap) {
  let sweep = sweeps.get(el);
  if (snap.status !== 'countdown' || !canMove(el)) {
    sweep?.cancel();
    sweeps.delete(el);
    return;
  }
  const ms = WorkoutTimer.COUNTDOWN_SECONDS * 1000;
  const at = (snap.progressPct / 100) * ms;
  if (sweep && Math.abs(sweep.currentTime - at) < 100) return;
  if (!sweep) {
    const frames = [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }];
    sweep = el.animate(frames, { duration: ms, fill: 'forwards' });
    sweep.finished.catch(() => {}); // cancelling it is not an error
    sweeps.set(el, sweep);
  }
  sweep.currentTime = at;
}

export function renderTimerSnapshot(ui, snap) {
  renderStartButtons(AppState.currentWod, WorkoutTimer.getPlan());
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
    snap.roundTarget || 0,
    snap.setNow || '',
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
      sweepCountdown(el, snap);
    });
    each('toggle-label', (el) => setText(el, toggleLabel));
    // Pausing splits the large button into these and Resume (css/styles.css).
    each('paused', (el) => el.toggleAttribute('data-away', snap.status !== 'paused'));
    setIconState(root, '[data-timer-toggle-icon]', toggleIcon, wasDrawn);
    setIconState(root, '[data-timer-mute-icon]', snap.isMuted ? 'off' : 'on', wasDrawn);

    if (root === modal) renderTapArea(modal, snap);
    else renderCardParts(root, snap);
  }

  if (ui._extensionsInitialized) {
    ui._notifyExtensions('onTimerSnapshot', snap);
  }

  if (ui._isTimerFocusOpen) {
    ui.renderTimerFocusMovements(snap);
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
const CHANGES_VIEW = ['focus', 'finish', 'toggle', 'restart', 'stop'];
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
    const plan = WorkoutTimer.getPlan();
    const isCounted = plan?.format === 'AMRAP' || Boolean(plan?.target);
    if (WorkoutTimer.getStatus() !== 'finished') {
      if (isCounted && (area || actionBtn?.dataset.timerAction === 'round-plus')) {
        if (WorkoutTimer.getSnapshot().isLastRound) {
          // One that comes too soon was meant for the round before, and would end the workout.
          if (isRightAfterCount(e)) return;
          ignoreSecondTap(e);
        } else noteCountingTap(e);
      }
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
    if (isCounted) {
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
