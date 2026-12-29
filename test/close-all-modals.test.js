// Closing everything that covers the page, for a workout that did not come from the page itself.
import './setup-globals.js';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();
globalThis.HTMLDialogElement = window.HTMLDialogElement;
globalThis.ResizeObserver = window.ResizeObserver;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
window.matchMedia = () => ({ matches: false, addEventListener() {} });
window.scrollTo = () => {};

const { AppState, WorkoutTimer } = await import('../src/core/index.js');
const { UI } = await import('../src/ui/ui.js');
const { openEquipment } = await import('../src/ui/modals/equipment-panel.js');
const { isModalShown } = await import('../src/ui/modals/modal-base.js');

const byId = (id) => document.getElementById(id);
const until = async (isTrue) => {
  for (let i = 0; i < 200 && !isTrue(); i++) await new Promise((done) => setTimeout(done, 10));
};

await UI.init();
after(() => WorkoutTimer.stopLoop()); // the engine is real

const openers = {
  setupSheet: () => UI.openSetup(),
  advancedModal: () => UI.openAdvancedModal('movements'),
  equipmentModal: openEquipment,
  movementDemoModal: () => UI.openMovementDemoModal(AppState.currentWod.items[0].movement.id),
  benchmarksModal: () => UI.openBenchmarksModal(),
  shareModal: () => UI.openShareModal(),
  scaleModal: () => UI.openScaleModal(),
  timerFocusModal: () => {
    UI.openWorkoutTimer();
    UI.openTimerFocusModal();
  }
};

test('every sheet of the page is closed', async () => {
  // The question about a running timer waits for its answer.
  const sheets = [...document.querySelectorAll('dialog')].filter(
    (d) => d.id !== 'timerResetDialog'
  );
  assert.deepEqual(sheets.map((d) => d.id).sort(), Object.keys(openers).sort());
  for (const [id, open] of Object.entries(openers)) {
    open();
    await until(() => isModalShown(byId(id))); // the graph of All progressions loads first
    assert.ok(isModalShown(byId(id)), `${id} opens`);
    UI.closeAllModals();
    assert.ok(!isModalShown(byId(id)), `${id} closes`);
  }
  assert.ok(!UI._isTimerFocusOpen);
});

test('sheets that lie over each other are all closed', () => {
  openers.setupSheet();
  openers.advancedModal();
  openers.movementDemoModal();
  UI.closeAllModals();
  for (const id of ['setupSheet', 'advancedModal', 'movementDemoModal']) {
    assert.ok(!isModalShown(byId(id)), id);
  }
});

// On a wide screen Setup is a panel of the page, so no sheet takes its menu along.
test('an open menu is closed, also without a sheet around it', () => {
  byId('setupSheet').querySelector('[aria-haspopup="menu"]').click();
  assert.ok(document.querySelector('[role="menu"]'));
  UI.closeAllModals();
  const menu = document.querySelector('[role="menu"]');
  assert.ok(!menu || menu.inert);
});

test('Setup beside the workout covers nothing, so it stays open and the focus stays put', () => {
  const root = document.documentElement;
  root.classList.add('setup-open');
  const opener = byId('openBenchmarksModalBtn');
  opener.focus();
  UI.closeAllModals();
  assert.ok(root.classList.contains('setup-open'));
  assert.equal(document.activeElement, opener);
  root.classList.remove('setup-open');
});
