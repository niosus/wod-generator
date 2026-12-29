// A link that is opened while the page runs, as in the iPhone app.
import './setup-globals.js';
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();
globalThis.HTMLDialogElement = window.HTMLDialogElement;
globalThis.ResizeObserver = window.ResizeObserver;
window.matchMedia = () => ({ matches: false, addEventListener() {} });
window.scrollTo = () => {};

const { AppState, CLASSICAL_BENCHMARKS, WorkoutGenerator, WorkoutSharing, WorkoutTimer } =
  await import('../src/core/index.js');
const { UI } = await import('../src/ui/ui.js');
const { isModalShown } = await import('../src/ui/modals/modal-base.js');

const byId = (id) => document.getElementById(id);
const benchmark = (id) =>
  WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === id));
const linkTo = async (wod) => `https://wodroll.app/?wod=${await WorkoutSharing.encodeWod(wod)}`;
const setupLink = (settings) =>
  `https://wodroll.app/?cfg=${WorkoutSharing.encodeConfig({ ...AppState, ...settings })}`;
const [first, second] = [CLASSICAL_BENCHMARKS[0].id, CLASSICAL_BENCHMARKS[1].id].map(benchmark);
const shown = () => AppState.currentWod.title;
const asks = () => byId('timerResetDialog').open;
const tick = () => new Promise((resolve) => setTimeout(resolve));

/** Open a link while a timer runs, up to the question. */
async function openWhileTimerRuns(...links) {
  UI.startWorkoutTimer();
  const results = links.map((link) => UI.openSharedLink(link));
  await tick();
  assert.ok(asks());
  return Promise.all.bind(Promise, results);
}

await UI.init();
after(() => WorkoutTimer.stopLoop()); // the engine is real

beforeEach(() => {
  UI.closeWorkoutTimer();
  WorkoutTimer.reset();
  UI.displayWod(WorkoutGenerator.generate());
  UI.clearSharedUrl();
});

test('a shared workout is shown with its notice', async () => {
  assert.equal(await UI.openSharedLink(await linkTo(first)), 'opened');
  assert.equal(shown(), first.title);
  assert.ok(!byId('sharedWodNotice').classList.contains('hidden'));
});

test('a running timer is asked about first, and Keep keeps workout and timer', async () => {
  const before = AppState.currentWod;
  const results = await openWhileTimerRuns(await linkTo(first));
  byId('timerResetKeepBtn').click();
  assert.deepEqual(await results(), ['kept']);
  assert.equal(AppState.currentWod, before);
  assert.equal(WorkoutTimer.getStatus(), 'countdown');
});

test('a hidden timer with time left is asked about too', async () => {
  UI.startWorkoutTimer();
  UI.closeWorkoutTimer();
  const result = UI.openSharedLink(await linkTo(first));
  await tick();
  assert.ok(asks());
  byId('timerResetConfirmBtn').click();
  assert.equal(await result, 'opened');
  assert.equal(WorkoutTimer.getStatus(), 'idle');
});

test('Reset timer opens the last link that came in', async () => {
  const results = await openWhileTimerRuns(await linkTo(first), await linkTo(second));
  byId('timerResetConfirmBtn').click();
  assert.deepEqual(await results(), ['superseded', 'opened']);
  assert.equal(shown(), second.title);
});

test('a link that comes in while the question is open wins over the first', async () => {
  const results = await openWhileTimerRuns(await linkTo(first));
  const later = UI.openSharedLink(await linkTo(second));
  await tick();
  byId('timerResetConfirmBtn').click();
  assert.deepEqual(await results(), ['superseded']);
  assert.equal(await later, 'opened');
  assert.equal(shown(), second.title);
});

test('a link wins over a roll that is waiting for the same answer', async () => {
  UI.startWorkoutTimer();
  UI.generateAndDisplayWod();
  const result = UI.openSharedLink(await linkTo(first));
  await tick();
  byId('timerResetConfirmBtn').click();
  assert.equal(await result, 'opened');
  assert.equal(shown(), first.title);
});

test('a link without a workout does not take the place of one that waits', async () => {
  const results = await openWhileTimerRuns(await linkTo(first), 'https://wodroll.app/');
  byId('timerResetConfirmBtn').click();
  assert.deepEqual(await results(), ['opened', 'none']);
  assert.equal(shown(), first.title);
});

test('of two links at once, the last one wins', async () => {
  const links = [await linkTo(first), await linkTo(second)];
  await Promise.all(links.map((link) => UI.openSharedLink(link)));
  assert.equal(shown(), second.title);
});

test('what covers the workout is closed', async () => {
  const [movement] = AppState.currentWod.items;
  for (const [id, open] of [
    ['benchmarksModal', () => UI.openBenchmarksModal()],
    ['movementDemoModal', () => UI.openMovementDemoModal(movement.movement.id)],
    ['shareModal', () => UI.openShareModal()],
    ['advancedModal', () => UI.openAdvancedModal('movements')],
    ['setupSheet', () => UI.openSetup()]
  ]) {
    open();
    assert.ok(isModalShown(byId(id)), id);
    await UI.openSharedLink(await linkTo(first));
    assert.ok(!isModalShown(byId(id)), id);
  }
});

test('the full-screen timer is closed', async () => {
  UI.openWorkoutTimer();
  UI.openTimerFocusModal();
  assert.ok(UI._isTimerFocusOpen);
  await UI.openSharedLink(await linkTo(first));
  assert.ok(!UI._isTimerFocusOpen && !UI._isTimerOpen);
});

test('a setup link applies the setup, rolls, and leaves light and dark alone', async () => {
  AppState.theme = 'dark';
  AppState.duration = 'short';
  const link = setupLink({ duration: 'long', theme: 'light', mode: 'algorithmic' });
  assert.equal(await UI.openSharedLink(link), 'opened');
  assert.deepEqual([AppState.duration, AppState.theme], ['long', 'dark']);
  assert.equal(AppState.currentWod.durationCategory, 'long');
  assert.match(byId('wodRollToast').textContent, /Custom setup loaded from link\./);
});

test('Keep also keeps the settings when a setup link is opened', async () => {
  AppState.duration = 'short';
  const results = await openWhileTimerRuns(setupLink({ duration: 'long' }));
  byId('timerResetKeepBtn').click();
  assert.deepEqual(await results(), ['kept']);
  assert.equal(AppState.duration, 'short');
});

test('a link that cannot be read says so, and other links change nothing', async () => {
  const before = AppState.currentWod;
  assert.equal(await UI.openSharedLink('https://wodroll.app/?wod=z.AAAA'), 'invalid');
  assert.match(byId('wodRollToast').textContent, /This link can't be read\./);
  assert.equal(await UI.openSharedLink('https://wodroll.app/'), 'none');
  assert.equal(await UI.openSharedLink('https://wodroll.app/?wod=BAECAwQ'), 'unknown');
  assert.equal(AppState.currentWod, before);
});
