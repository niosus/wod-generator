// The full-screen timer: what each format and state shows, and what a tap does.
import './setup-globals.js';
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();
globalThis.HTMLDialogElement = window.HTMLDialogElement;
globalThis.ResizeObserver = window.ResizeObserver;
let wide = false;
window.matchMedia = (query) => ({
  matches: query === '(min-width: 1024px)' && wide,
  addEventListener() {}
});
window.scrollTo = () => {};
window.Element.prototype.animate = undefined; // every change happens at once

const { AppState, CLASSICAL_BENCHMARKS, WorkoutGenerator, WorkoutTimer } = await import(
  '../src/core/index.js'
);
const { UI } = await import('../src/ui/ui.js');

await UI.init();
after(() => WorkoutTimer.stopLoop());

const $ = (selector) => document.querySelector(`#timerFocusModal ${selector}`);
const AREA = '[data-timer-context-btn]';
const MINUS = '[data-timer-action="round-minus"]';
const PLUS = '[data-timer-action="round-plus"]';
const textOf = (selector) => $(selector).textContent.replace(/\s+/g, ' ').trim();
const rounds = () => WorkoutTimer.getSnapshot().rounds;
/** Taps far enough apart not to be one double tap. */
let now = 0;
const tap = (selector, { after = 1000, detail = 1, x = 0, y = 0 } = {}) => {
  const click = new window.MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    detail,
    clientX: x,
    clientY: y
  });
  now += after;
  Object.defineProperty(click, 'timeStamp', { value: now });
  $(selector).dispatchEvent(click);
};

const nextTask = () => new Promise((resolve) => setTimeout(resolve));

/** Show a workout of `format` in the full screen, `status` after a minute. */
function show(format, status = 'running', { count = 3 } = {}) {
  AppState.format = format;
  let wod;
  do wod = WorkoutGenerator.generate();
  while (wod.isBenchmark || wod.format !== format || wod.items.length < 3);
  UI.displayWod(wod);
  if (status === 'countdown') WorkoutTimer.reset();
  else WorkoutTimer.restoreState({ elapsedMs: 60_000, countdownMs: 0, rounds: count });
  UI.openWorkoutTimer();
  UI.openTimerFocusModal();
  if (status !== 'paused') WorkoutTimer.startOrPause();
  if (status === 'finished') WorkoutTimer.finishNow();
  assert.equal(WorkoutTimer.getStatus(), status);
  return wod;
}

beforeEach(() => {
  wide = false;
  UI.closeWorkoutTimer();
  WorkoutTimer.reset();
});

test('while the clock runs, all of the area counts a round, and − takes one back', () => {
  show('AMRAP');
  assert.equal(textOf('[data-timer-tap-hint]'), 'Tap to add a round');
  for (let i = 0; i < 5; i++) $(AREA).click();
  assert.equal(rounds(), 8);
  tap(MINUS);
  assert.equal(rounds(), 7);
  assert.equal(textOf('[data-round-counter]'), '7');
  assert.ok(!$(AREA).contains($(MINUS)), 'a press on − is not one on the area');
  assert.ok($(PLUS).hidden);
});

test('taps that go on across the finish count nothing, and the keyboard always does', () => {
  show('AMRAP');
  const plus = '#timerFocusCard [data-timer-action="round-plus"]';
  tap('#timerFocusCard [data-timer-context-btn]');
  const rounds = WorkoutTimer.getSnapshot().rounds;
  WorkoutTimer.finishNow();
  for (let i = 0; i < 8; i++) tap(plus, { after: 200 });
  tap('#timerFocusCard [data-timer-action="toggle"]', { after: 200 });
  assert.equal(WorkoutTimer.getStatus(), 'finished');
  assert.equal(WorkoutTimer.getSnapshot().rounds, rounds);
  tap(plus, { after: 200, detail: 0 });
  assert.equal(WorkoutTimer.getSnapshot().rounds, rounds + 1);
  tap(plus);
  assert.equal(WorkoutTimer.getSnapshot().rounds, rounds + 2);
});

test('the area does not count in the countdown, while paused and when finished', () => {
  for (const [status, hint] of [
    ['countdown', 'Counts once the clock runs'],
    ['paused', 'Paused'],
    ['finished', /^rounds in \d+:00$/]
  ]) {
    show('AMRAP', status);
    const before = rounds();
    tap(AREA);
    assert.equal(rounds(), before, status);
    assert.equal($(AREA).getAttribute('aria-disabled'), 'true');
    assert.match(textOf('[data-timer-tap-hint]'), new RegExp(hint));
    // The rest is done with the small buttons.
    const canCorrect = status === 'finished';
    assert.deepEqual([$(MINUS).hidden, $(PLUS).hidden], [!canCorrect, !canCorrect]);
    if (canCorrect) {
      tap(PLUS);
      tap(PLUS);
      tap(MINUS);
      assert.equal(rounds(), before + 1);
    }
    UI.closeWorkoutTimer();
  }
});

test('For time has Finish in its place, and then the result', () => {
  show('FOR_TIME');
  assert.equal(textOf('[data-timer-tap-word]'), 'Finish');
  assert.ok($('[data-timer-tap-count]').hidden && $(MINUS).hidden && $(PLUS).hidden);
  tap(AREA);
  assert.equal(WorkoutTimer.getStatus(), 'finished');
  assert.equal(textOf('[data-timer-tap-word]'), 'Finished in 1:00');
  assert.match(textOf('[data-timer-tap-hint]'), /^Under the \d+:00 cap$/);
  assert.equal($(AREA).getAttribute('aria-disabled'), 'true');
  assert.equal(textOf('[data-timer-action="toggle"]'), 'Restart');
});

test('after Finish the timer goes back to the start at once, but not by a double tap', async () => {
  const restart = '[data-timer-action="toggle"]';
  show('FOR_TIME');
  tap(AREA, { x: 200, y: 700 });
  tap(restart, { after: 150, x: 200, y: 716 }); // the second tap landed lower
  await nextTask();
  assert.equal(WorkoutTimer.getStatus(), 'finished');
  tap(restart, { after: 300, x: 200, y: 780 });
  await nextTask();
  assert.equal(WorkoutTimer.getStatus(), 'idle');
});

test('an EMOM and a Tabata show the current movement, and then that it is over', () => {
  for (const format of ['EMOM', 'INTERVALS']) {
    show(format);
    assert.ok($('[data-timer-tap]').hidden);
    assert.ok($('.timer-current canvas'));
    assert.match(textOf('.timer-current-next'), /^Next: /);
    WorkoutTimer.finishNow();
    assert.ok($('.timer-moves').hidden);
    assert.equal(textOf('[data-timer-tap-word]'), 'Workout complete');
    UI.closeWorkoutTimer();
  }
});

test('a minute of rest says so, and what comes after it', () => {
  const fightGoneBad = CLASSICAL_BENCHMARKS.find(({ id }) => id === 'fight_gone_bad');
  UI.displayWod(WorkoutGenerator.formatBenchmarkWod(fightGoneBad));
  WorkoutTimer.restoreState({ elapsedMs: 5.5 * 60_000, countdownMs: 0, rounds: 0 });
  UI.openWorkoutTimer();
  UI.openTimerFocusModal();
  assert.equal(textOf('.timer-current-name'), 'Rest');
  assert.match(textOf('.timer-current-next'), /^Next: .*Wall Ball Shots/);
  assert.equal($('.timer-current canvas'), null);
  assert.equal(textOf('.timer-phase'), 'Minute 6 of 17');
  const bar = document.querySelector('[data-timer-active-line]');
  assert.equal(bar.textContent, 'Rest');
});

test('a list names every movement with its reps first', () => {
  const wod = show('AMRAP');
  const rows = [...document.querySelectorAll('#timerFocusMovementsArea li')];
  assert.equal(rows.length, wod.items.length);
  for (const row of rows) assert.ok(row.textContent.trim());
  assert.ok(rows.some((row) => /^\d/.test(row.querySelector('b')?.textContent)));
});

test('Stop pauses and asks, and then the page is let go of', async () => {
  for (const isWide of [false, true]) {
    wide = isWide;
    show('AMRAP');
    tap('[data-timer-action="stop"]');
    assert.equal(WorkoutTimer.getStatus(), 'paused');
    await nextTask();
    assert.ok(UI._isTimerFocusOpen);
    document.getElementById('timerResetConfirmBtn').click();
    await nextTask();
    assert.equal(WorkoutTimer.getStatus(), 'idle');
    assert.ok(!UI._isTimerOpen && !UI._isTimerFocusOpen);
    assert.equal(document.activeElement.id, isWide ? 'wodStartBtn' : 'wodTimeCapBadge');
  }
});

test('going back gives the focus to the timer that shows then', () => {
  show('AMRAP');
  wide = true; // turned meanwhile
  tap('#closeTimerFocusBtn');
  assert.ok(document.activeElement.matches('#wodTimerDesktopCard [data-timer-action]'));
  assert.equal(WorkoutTimer.getStatus(), 'running');
});
