// The start buttons, and how the timer comes and goes. Whether it is open is one class on
// the root, `timer-open`. CSS shows the bar on a phone and the card on a wide screen, so
// turning the phone needs no code. The motion follows after that, and never takes a tap.
import { WorkoutTimer } from '../../core/index.js';
import { giveFocus } from '../focus.js';
import { flip, MS, play } from '../motion.js';
import { isWide } from '../wide-screen.js';

const byId = (id) => document.getElementById(id);
const OPEN = 'timer-open';

/** Whether the timer is shown. */
export const isTimerShown = () => document.documentElement.classList.contains(OPEN);
const setShown = (shown) => document.documentElement.classList.toggle(OPEN, shown);

// ---------------------------------------------------------------------------
// The start buttons
// ---------------------------------------------------------------------------

const clockText = (seconds) => WorkoutTimer.formatClock(seconds).replace(/^0/, '');

/** Counting down, running or paused. */
const hasStarted = (snap) => ['countdown', 'running', 'paused'].includes(snap?.status);

/**
 * What a start button says: the length, or the time left of a timer that was hidden.
 * @param {object} wod
 * @param {{ totalSeconds: number }} plan from WorkoutTimer
 * @param {{ status: string, elapsedSec?: number } | null} snap from WorkoutTimer
 * @returns {{ text: string, label: string }}
 */
export function startButtonText(wod, plan, snap) {
  if (hasStarted(snap)) {
    const left = clockText(plan.totalSeconds - snap.elapsedSec);
    return { text: left, label: `Continue timer, ${left} left` };
  }
  const length = clockText(plan.totalSeconds);
  return {
    text: length,
    label: `Start timer, ${length}${wod.format === 'FOR_TIME' ? ' cap' : ''}`
  };
}

/** Draw #wodTimeCapBadge in the phone's bottom bar and #wodStartBtn beside the title. */
export function renderStartButtons(wod, plan, snap) {
  const isEmpty = !plan || !wod?.items?.length;
  const { text, label } = isEmpty ? {} : startButtonText(wod, plan, snap);
  for (const id of ['wodTimeCapBadge', 'wodStartBtn']) {
    const button = byId(id);
    button.classList.toggle('hidden', isEmpty);
    if (isEmpty) continue;
    // This runs on every tick, and mostly nothing has changed.
    const textEl = button.querySelector('[data-start-text]');
    if (textEl.textContent !== text) textEl.textContent = text;
    if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
  }
}

/** Give the focus to the start button that shows. */
export const focusStart = () => giveFocus(byId(isWide() ? 'wodStartBtn' : 'wodTimeCapBadge'));

/** Start or pause, in the timer that shows when it is open. */
export function timerToggle() {
  const card = byId(isWide() ? 'wodTimerDesktopCard' : 'wodTimerCompactCard');
  return card.querySelector('[data-timer-action="toggle"]');
}
export const focusToggle = () => giveFocus(timerToggle());

// ---------------------------------------------------------------------------
// Coming and going
// ---------------------------------------------------------------------------

const KEY = 'timer';
// What CSS hides can still be seen while it moves.
const SEEN = { visibility: 'visible', opacity: 1 };
const UNSEEN = { visibility: 'visible', opacity: 0 };
/** The whole bar, with its shadow. */
const WHOLE = { visibility: 'visible', clipPath: 'inset(-24px round 60px)' };

/** `bar`, clipped to where `el` is. */
function onlyAt(bar, el) {
  const a = bar.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  const sides = [b.top - a.top, a.right - b.right, a.bottom - b.bottom, b.left - a.left];
  return {
    visibility: 'visible',
    clipPath: `inset(${sides.map((side) => `${side}px`).join(' ')} round 28px)`
  };
}

/** The bar grows out of the start button, or shrinks back into it. */
function moveBar(opens) {
  const bar = byId('wodTimerCompactCard');
  const start = byId('wodTimeCapBadge');
  const small = onlyAt(bar, start);
  const moves = [play(bar, opens ? [small, WHOLE] : [WHOLE, small], { key: KEY })];
  const fade = (el, frames, ms) => moves.push(play(el, frames, { ms, key: KEY }));

  for (const el of bar.children) {
    if (opens) fade(el, [{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1 }]);
    else fade(el, [{ opacity: 1 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }]);
  }
  for (const el of start.parentElement.children) {
    if (opens) fade(el, [SEEN, UNSEEN], MS.quick);
    // The start button waits until the bar is back in its place.
    else if (el === start) fade(el, [UNSEEN, { ...UNSEEN, offset: 0.6 }, SEEN]);
    else fade(el, [UNSEEN, SEEN]);
  }
  return moves;
}

const LEAVING = 'is-leaving';

/** The card drops in, and what is below makes room. Or all of that backwards. */
function moveCard(opens) {
  const dock = byId('wodTimerSection');
  const below = [byId('wodCardBody'), byId('appFooter')];
  const shown = { opacity: 1, transform: 'none' };
  const away = { opacity: 0, transform: 'translateY(-8px)' };
  const fadeRoll = (frames) => play(byId('rerollWodBtn'), frames, { ms: MS.quick, key: KEY });

  if (opens) {
    const made = flip(below, () => setShown(true));
    return [made, play(dock, [away, shown], { key: KEY }), fadeRoll([SEEN, UNSEEN])];
  }

  // Out of the way of what moves up, and for the eyes only.
  const { top } = dock.getBoundingClientRect();
  const closed = flip(below, () => {
    const isScrolledUnder = top > dock.previousElementSibling.getBoundingClientRect().bottom + 24;
    const { top: before } = below[0].getBoundingClientRect();
    setShown(false);
    dock.classList.add(LEAVING);
    // Then the rows in view stay where they are.
    if (isScrolledUnder) {
      const { top: after } = below[0].getBoundingClientRect();
      window.scrollBy({ top: after - before, behavior: 'instant' });
    }
    const from = top - dock.parentElement.getBoundingClientRect().top;
    dock.style.setProperty('--leaving-from', `${from}px`);
  });
  const left = play(dock, [shown, away], { ms: MS.quick, key: KEY }).then(() => {
    if (!isTimerShown()) dock.classList.remove(LEAVING);
  });
  return [closed, left, fadeRoll([UNSEEN, SEEN])];
}

/**
 * Show the timer. It is there at once, and then moves into place.
 * @param {boolean} wide
 * @returns {Promise<void>} resolves when nothing moves any more
 */
export async function animateTimerOpen(wide) {
  byId('wodTimerSection').classList.remove(LEAVING);
  if (!wide) setShown(true);
  await Promise.all(wide ? moveCard(true) : moveBar(true));
}

/**
 * Hide the timer. The page is back at once, and the timer then moves away.
 * @param {boolean} wide
 * @returns {Promise<void>} resolves when nothing moves any more
 */
export async function animateTimerClose(wide) {
  if (!wide) setShown(false);
  await Promise.all(wide ? moveCard(false) : moveBar(false));
}
