// Starting, stopping and restarting the timer: what the start buttons say, and what the UI
// does with the real timer.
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

const { AppState, CLASSICAL_BENCHMARKS, WorkoutGenerator, WorkoutTimer } = await import(
  '../src/core/index.js'
);
const { UI } = await import('../src/ui/ui.js');
const { renderStartButtons, startButtonText } = await import('../src/ui/timer/timer-start.js');

const byId = (id) => document.getElementById(id);
const nextTask = () => new Promise((resolve) => setTimeout(resolve));
const isOpen = () => document.documentElement.classList.contains('timer-open');
const label = () => byId('wodTimeCapBadge').getAttribute('aria-label');

const wod16 = { minutes: 16, format: 'AMRAP', items: [{}] };
const plan = { totalSeconds: 960 };

test('the start button shows the length', () => {
  assert.deepEqual(startButtonText(wod16, plan), {
    text: '16:00',
    label: 'Start timer, 16:00'
  });
});

test('the start button has no leading zero, and says when the length is a cap', () => {
  const forTime = { ...wod16, format: 'FOR_TIME' };
  assert.equal(startButtonText(forTime, plan).label, 'Start timer, 16:00 cap');
  assert.equal(startButtonText(wod16, { totalSeconds: 480 }).text, '8:00');
});

test('both start buttons say the same, and go when there is no workout', () => {
  const shown = (...args) => {
    renderStartButtons(...args);
    assert.equal(byId('wodStartBtn').getAttribute('aria-label'), label());
    return ['wodTimeCapBadge', 'wodStartBtn'].map((id) => byId(id).textContent.trim());
  };
  assert.deepEqual(shown(wod16, plan), ['16:00', '16:00']);
  assert.deepEqual(shown(wod16, { totalSeconds: 900 }), ['15:00', '15:00']);
  renderStartButtons({ minutes: 16, items: [] }, plan);
  for (const id of ['wodTimeCapBadge', 'wodStartBtn']) {
    assert.ok(byId(id).classList.contains('hidden'));
  }
});

test('the start buttons are written only when they change', () => {
  const button = byId('wodTimeCapBadge');
  const seen = new window.MutationObserver(() => {});
  const at = (totalSeconds) => renderStartButtons(wod16, { totalSeconds });
  at(960);
  seen.observe(button, {
    attributeFilter: ['aria-label'],
    childList: true,
    characterData: true,
    subtree: true
  });
  at(960);
  assert.equal(seen.takeRecords().length, 0);
  at(900);
  assert.notEqual(seen.takeRecords().length, 0);
  seen.disconnect();
});

await UI.init();
after(() => WorkoutTimer.stopLoop()); // the engine is real

beforeEach(() => {
  wide = false;
  AppState.format = 'AMRAP';
  UI.closeWorkoutTimer();
  WorkoutTimer.reset();
  UI.displayWod(WorkoutGenerator.generate());
});

for (const [name, isWide, start, toggle] of [
  ['phone', false, 'wodTimeCapBadge', '#wodTimerCompactCard [data-timer-action="toggle"]'],
  ['wide', true, 'wodStartBtn', '#wodTimerDesktopCard [data-timer-action="toggle"]']
]) {
  test(`${name}: one tap on start opens the timer, begins the countdown and moves the focus`, async () => {
    wide = isWide;
    byId(start).click();
    assert.equal(WorkoutTimer.getStatus(), 'countdown');
    assert.ok(UI._isTimerOpen && isOpen());
    assert.equal(document.activeElement, document.querySelector(toggle));

    // Nothing was done yet, so nothing is asked.
    document.querySelector(toggle.replace('toggle', 'stop')).click();
    await nextTask();
    assert.ok(!byId('timerResetDialog').open);
    assert.equal(WorkoutTimer.getStatus(), 'idle');
    assert.ok(!UI._isTimerOpen && !isOpen());
    assert.match(label(), /^Start timer, \d+:00$/);
    assert.equal(document.activeElement, byId(start));

    byId(start).click();
    assert.equal(WorkoutTimer.getStatus(), 'countdown');
  });
}

test('opening the timer does not start it, as after a reload', () => {
  WorkoutTimer.restoreState({ elapsedMs: 60_000, countdownMs: 0, rounds: 2 });
  UI.openWorkoutTimer();
  assert.equal(WorkoutTimer.getStatus(), 'paused');
  assert.ok(isOpen());
});

test('start does nothing while the workout is out of date or empty', () => {
  UI.markWodOutdated(true);
  UI.startWorkoutTimer();
  assert.equal(WorkoutTimer.getStatus(), 'idle');
  assert.ok(!isOpen());

  UI.displayWod({ ...WorkoutGenerator.generate(), items: [] });
  UI.startWorkoutTimer();
  assert.equal(WorkoutTimer.getStatus(), 'idle');
  assert.ok(!isOpen());
});

test('closing a finished timer resets it', () => {
  UI.startWorkoutTimer();
  WorkoutTimer.restoreState({ elapsedMs: 60_000, countdownMs: 0, rounds: 2 });
  WorkoutTimer.finishNow();
  UI.closeWorkoutTimer();
  assert.equal(WorkoutTimer.getStatus(), 'idle');
  assert.match(label(), /^Start timer/);
});

/** The timer of the shown AMRAP, paused after a minute. */
function pausedTimer() {
  WorkoutTimer.restoreState({ elapsedMs: 60_000, countdownMs: 0, rounds: 2 });
  UI.openWorkoutTimer();
}
const inBar = (action) =>
  document.querySelector(`#wodTimerCompactCard [data-timer-action="${action}"]`);
const words = () =>
  ['Title', 'Desc'].map((part) => byId(`timerResetDialog${part}`).textContent.trim());

test('Stop asks first, and the timer is as it was when the user keeps going', async () => {
  pausedTimer();
  inBar('stop').click();
  await nextTask();
  assert.ok(byId('timerResetDialog').open);
  assert.deepEqual(words(), [
    'Stop the workout?',
    'You are at 1:00 and 2 rounds. Stopping clears the timer.'
  ]);
  byId('timerResetKeepBtn').click();
  await nextTask();
  assert.equal(WorkoutTimer.getStatus(), 'paused');
  assert.equal(WorkoutTimer.getSnapshot().rounds, 2);
  assert.ok(isOpen());

  inBar('stop').click();
  await nextTask();
  byId('timerResetConfirmBtn').click();
  await nextTask();
  assert.equal(WorkoutTimer.getStatus(), 'idle');
  assert.ok(!isOpen());
  assert.equal(document.activeElement.id, 'wodTimeCapBadge');
});

test('the clock is paused while Stop asks', async () => {
  pausedTimer();
  WorkoutTimer.startOrPause();
  assert.equal(WorkoutTimer.getStatus(), 'running');
  inBar('stop').click();
  assert.equal(WorkoutTimer.getStatus(), 'paused');
  await nextTask();
  byId('timerResetKeepBtn').click();
  await nextTask();
});

test('Restart asks, and then the timer waits for Start', async () => {
  pausedTimer();
  inBar('restart').click();
  await nextTask();
  assert.deepEqual(words(), [
    'Start over?',
    'You are at 1:00 and 2 rounds. The timer goes back to the start.'
  ]);
  byId('timerResetConfirmBtn').click();
  await nextTask();
  assert.equal(WorkoutTimer.getStatus(), 'idle');
  assert.ok(isOpen());
  assert.equal(inBar('toggle').textContent.trim(), 'Start');
  assert.ok(document.activeElement === inBar('toggle'));
});

test('pausing the countdown takes it back, and what is over goes back to the start', async () => {
  UI.startWorkoutTimer();
  UI.handleTimerAction('toggle');
  assert.equal(WorkoutTimer.getStatus(), 'idle');

  WorkoutTimer.restoreState({ elapsedMs: 60_000, countdownMs: 0, rounds: 2 });
  WorkoutTimer.finishNow();
  UI.handleTimerAction('toggle');
  await nextTask();
  assert.equal(WorkoutTimer.getStatus(), 'idle');
  assert.equal(WorkoutTimer.getSnapshot().rounds, 0);
});

test('rounds do not count while paused', () => {
  pausedTimer();
  UI.handleTimerAction('round-plus');
  assert.equal(WorkoutTimer.getSnapshot().rounds, 2);
});

test('the timer is cleared when a setting changes, so Roll has nothing to ask', () => {
  pausedTimer();
  assert.equal(UI._hasTimerInProgress(), true);
  UI._runWithTimerResetAllowed(() => UI.markWodOutdated(true)); // "Reset timer"
  assert.equal(UI._hasTimerInProgress(), false);
  assert.match(label(), /^Start timer/);
});

test('a new workout closes the timer', () => {
  UI.startWorkoutTimer();
  UI.displayWod(WorkoutGenerator.generate());
  assert.ok(!isOpen());
  assert.equal(WorkoutTimer.getStatus(), 'idle');
});

/** Show a "Death By" with its timer paused half a minute into the third minute. */
function deathByInThirdMinute() {
  const wod = WorkoutGenerator.formatBenchmarkWod(
    CLASSICAL_BENCHMARKS.find((b) => b.id === 'death_by_calories')
  );
  UI.displayWod({ ...wod, isBenchmark: false }); // a benchmark's intensity is fixed
  WorkoutTimer.restoreState({ elapsedMs: 150_000, countdownMs: 0, rounds: 0 });
}

/** What the timer asks for now and next, and where its clock is. */
function deathByTimer() {
  const snap = WorkoutTimer.getSnapshot();
  const { status, elapsedSec, subPhaseLabel, ascendingTarget, liveTargetText, nextTargetText } =
    snap;
  assert.deepEqual([status, elapsedSec], ['paused', 150]);
  assert.equal(subPhaseLabel, `Target ${ascendingTarget}`);
  return [liveTargetText, nextTargetText];
}

test('a new intensity gives a "Death By" timer its new targets and keeps the clock', () => {
  deathByInThirdMinute();
  const name = AppState.currentWod.items[0].movement.name;
  assert.deepEqual(deathByTimer(), [`7 Cal ${name}`, `8 Cal ${name}`]);
  UI.applyWodIntensity('high');
  assert.equal(AppState.currentWod.items[0].customScheme, '7, 8, 9, ...');
  assert.deepEqual(deathByTimer(), [`9 Cal ${name}`, `10 Cal ${name}`]);
});

test('a swap gives a "Death By" timer its new targets and unit and keeps the clock', () => {
  deathByInThirdMinute();
  byId('wodMovementsList').querySelector('[data-ask="gear"]').click();
  byId('wodMovementsList').querySelector('[data-swap-mov-id="run"]').click();
  const { name } = AppState.currentWod.items[0].movement;
  assert.deepEqual(deathByTimer(), [`120 m ${name}`, `140 m ${name}`]);
});
