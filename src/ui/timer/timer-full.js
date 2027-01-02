// The content of the full-screen timer (#timerFocusCard): the place to tap for each round, or
// to finish, and the movements. Clock, phase and buttons are drawn with the other timer views
// in timer-dock.js. The sheet itself is modals/timer-focus-modal.js.
import { html, nothing } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import { AppState, BiomechanicalStickAnimator, WorkoutTimer } from '../../core/index.js';
import { repsAndSides, withoutInterval } from '../labels.js';
import { MS, play } from '../motion.js';
import { renderOwned } from '../render-owned.js';
import { nameTemplate } from '../wrapping.js';
import {
  hasStations,
  partsOf,
  roundsOfTarget,
  roundWord,
  setText,
  targetsOf
} from './timer-parts.js';

const clockText = (seconds) => WorkoutTimer.formatClock(seconds).replace(/^0/, '');

/** What is said when it is over. The number of an AMRAP is the round count. */
function resultOf(snap) {
  const { format, rounds, roundTarget, totalSec, primaryDisplay, phaseTone } = snap;
  const total = clockText(totalSec);
  if (format === 'AMRAP') return { word: '', hint: `${roundWord(rounds)} in ${total}` };
  if (format !== 'FOR_TIME') return { word: 'Workout complete', hint: `${total} in total` };
  if (phaseTone === 'warning') {
    return { word: 'Time cap', hint: roundTarget ? roundsOfTarget(snap) : `${total} reached` };
  }
  return {
    word: `Finished in ${primaryDisplay.replace(/^0/, '')}`,
    hint: `Under the ${total} cap`
  };
}

const HINTS = {
  AMRAP: { waiting: 'Counts once the clock runs', live: 'Tap to add a round', still: 'Paused' },
  FOR_TIME: { waiting: 'Works once the clock runs', live: 'Tap when you are done', still: 'Paused' }
};

/** For Time with rounds or sets: the count is above it, except on the last, which finishes. */
function countOf(snap, state) {
  const { roundTarget, roundWord: word, isLastRound, setNow } = snap;
  if (isLastRound && state === 'live') {
    return { word: 'Finish', hint: `${roundsOfTarget(snap)} done` };
  }
  const live = setNow ? `Now ${setNow}` : `Tap to add a ${word}`;
  const next = { waiting: HINTS.AMRAP.waiting, live, still: HINTS.AMRAP.still }[state];
  return { word: '', hint: `of ${roundTarget}. ${next}` };
}

/**
 * The large area to tap. It takes taps only while the clock runs, so that a hand on a paused or
 * finished timer counts nothing. When it is over, small buttons correct the count.
 * @param {object} snap from WorkoutTimer
 * @returns {{ state: 'waiting' | 'live' | 'still' | 'done', word: string, hint: string } | null}
 *   null where the current movement has its place
 */
export function tapAreaOf(snap) {
  if (snap.status === 'finished') return { state: 'done', ...resultOf(snap) };
  if (hasStations(snap)) return null;
  const state = { running: 'live', paused: 'still' }[snap.status] ?? 'waiting';
  if (snap.roundTarget) return { state, ...countOf(snap, state) };
  const word = snap.format === 'FOR_TIME' ? 'Finish' : '';
  return { state, word, hint: HINTS[snap.format][state] };
}

/** Draw the area to tap, and say which of the parts show. */
export function renderTapArea(modal, snap) {
  const card = modal.querySelector('.timer-full');
  const tap = modal.querySelector('[data-timer-tap]');
  const area = tapAreaOf(snap);
  const isAmrap = snap.format === 'AMRAP';
  const isCounted = isAmrap || Boolean(snap.roundTarget);
  card.dataset.status = snap.status;
  // Nothing is current any more when it is over. A list of all movements stays.
  const isListGone = area !== null && hasStations(snap) && snap.activeItemIndex !== 'all';
  card.dataset.main = isListGone ? 'result' : area ? 'tap' : 'moves';
  tap.hidden = !area;
  modal.querySelector('.timer-moves').hidden = isListGone;
  if (!area) return;

  const { state, word, hint } = area;
  tap.dataset.state = state;
  tap.dataset.tone = snap.phaseTone;
  const canTap = state === 'live';
  tap.querySelector('[data-timer-context-btn]').setAttribute('aria-disabled', String(!canTap));
  tap.querySelector('[data-timer-tap-count]').hidden = !isAmrap && !(isCounted && !word);
  setText(tap.querySelector('[data-timer-tap-word]'), word);
  setText(tap.querySelector('[data-timer-tap-hint]'), hint);

  const [minus, plus] = tap.querySelectorAll('[data-timer-action]');
  const canCorrect = partsOf(snap).rounds;
  minus.hidden = !canCorrect || !['live', 'done'].includes(state);
  minus.setAttribute('aria-disabled', String(!snap.rounds));
  plus.hidden = !canCorrect || state !== 'done';
}

/** What to know besides the name: "24 / 16 kg", "6 per side". */
const detailsOf = ({ loadBadge, repsDisplay }) =>
  [loadBadge, repsAndSides(repsDisplay).perSide].filter(Boolean);

const currentTemplate = (item, now, next) => html`
  <div class="timer-current">
    <span class="timer-figure"><canvas id="timerFocusCanvas" width="72" height="72"></canvas></span>
    <div class="timer-current-text">
      <p class="timer-current-name">${nameTemplate(now)}</p>
      ${detailsOf(item).map((detail) => html`<p>${detail}</p>`)}
      ${next ? html`<p class="timer-current-next">Next: ${next}</p>` : nothing}
    </div>
  </div>`;

/** The minute of rest between two rounds of an EMOM. */
const restTemplate = (now, next) => html`
  <div class="timer-current">
    <div class="timer-current-text">
      <p class="timer-current-name">${now}</p>
      ${next ? html`<p class="timer-current-next">Next: ${next}</p>` : nothing}
    </div>
  </div>`;

const listTemplate = (items) => html`
  <ul>
    ${items.map((item) => {
      const { total } = repsAndSides(item.repsDisplay);
      const name = withoutInterval(item.prescriptionText || item.movement?.name);
      return html`<li>
        ${total ? html`<b>${total}</b>` : nothing} ${nameTemplate(name)}
        ${detailsOf(item).map((detail) => html`<span class="timer-moves-detail">${detail}</span>`)}
      </li>`;
    })}
  </ul>`;

// Drawn anew for each movement, so that the canvas is a new one.
let drawn = 0;

/** Draw the current movement, or all of them. Does nothing when they are there already. */
export function renderFullTimerMovements(ui, snap) {
  const area = document.getElementById('timerFocusMovementsArea');
  const wod = AppState.currentWod;
  if (!area || !Array.isArray(wod?.items)) return;

  const [now, next] = targetsOf(snap);
  const key = [wod.title, snap.format, snap.activeItemIndex, now, next].join('|');
  if (ui._lastFocusKey === key) return;
  const isChange = Boolean(ui._lastFocusKey);
  ui._lastFocusKey = key;

  BiomechanicalStickAnimator.unregisterCanvasesIn(area);
  const item = hasStations(snap) ? wod.items[snap.activeItemIndex] : null;
  drawn += 1;
  const content = item?.movement
    ? currentTemplate(item, now, next)
    : snap.isRest
      ? restTemplate(now, next)
      : listTemplate(wod.items);
  renderOwned(keyed(drawn, content), area);
  const canvas = area.querySelector('canvas');
  if (canvas) {
    BiomechanicalStickAnimator.registerCanvas(canvas, item.movement.poseType, { mode: 'preview' });
  }
  if (isChange) play(area, [{ opacity: 0.2 }, { opacity: 1 }], { ms: MS.quick, key: 'text' });
}
