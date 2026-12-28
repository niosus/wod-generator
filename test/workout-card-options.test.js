// "Hide options" closes every "Too hard?" and "No kettlebell?" block of the card at once.
import './setup-globals.js';
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { Window } from 'happy-dom';
import { rollMany } from './helpers/structure.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);

const core = await import('../src/core/index.js');
const { BiomechanicalStickAnimator, CLASSICAL_BENCHMARKS, WorkoutGenerator } = core;
const card = await import('../src/ui/workout-card.js');

// happy-dom has no canvas to draw on.
mock.method(BiomechanicalStickAnimator, 'registerCanvas', () => {});
mock.method(BiomechanicalStickAnimator, 'unregisterCanvasesIn', () => {});

document.body.innerHTML = `
  <div id="wodCardContainer">
    <span id="wodBadgeType"></span>
    <h2 id="wodTitle"></h2>
    <p id="wodStimulusText"></p>
    <p id="wodLogicText"></p>
    <p id="wodPrescriptionHeader"></p>
    <div id="wodOptionsBar"></div>
    <div id="wodMovementsList"></div>
  </div>`;
const listEl = document.getElementById('wodMovementsList');
const bar = document.getElementById('wodOptionsBar');
const button = () => bar.querySelector('button');
const blocks = () =>
  listEl.querySelectorAll('[data-wod-scale-section], [data-wod-alt-section]').length;
const links = () =>
  listEl.querySelectorAll('[data-restore-scale-index], [data-restore-alt-index]').length;

let wod;
card.bindWorkoutCard({
  getWod: () => wod,
  ui: {
    updateWodRow: (idx) => card.updateWodRow(wod, idx),
    toggleWodAltBar: (idx, dismissed) => card.toggleWodAltBar(wod, idx, dismissed),
    toggleWodScaleBar: (idx, dismissed) => card.toggleWodScaleBar(wod, idx, dismissed),
    toggleWodOptions: (hidden) => card.toggleWodOptions(wod, hidden)
  }
});

/** Cindy with a pull-up bar that may be missing: three easier versions and one swap. */
const show = () => card.renderWorkoutCard(wod, { animate: false, playPreview: false });
const cindy = () =>
  WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === 'cindy'));
beforeEach(() => {
  wod = cindy();
  wod.items[0].isOptionalGear = true;
  show();
});

test('one click hides every block, and another brings them all back', () => {
  const all = blocks();
  assert.ok(all >= 3, `only ${all} blocks to hide`);
  assert.equal(button().textContent.trim(), 'Hide options');

  button().click();
  assert.equal(blocks(), 0);
  assert.equal(links(), all, 'each row keeps its own links');
  assert.equal(button().textContent.trim(), 'Show options');

  button().click();
  assert.equal(blocks(), all);
  assert.equal(links(), 0);
  assert.equal(button().textContent.trim(), 'Hide options');
});

test('closing the blocks one by one also changes the button', () => {
  const close = () => listEl.querySelector('[data-dismiss-scale-index], [data-dismiss-alt-index]');
  while (close()) {
    assert.equal(button().textContent.trim(), 'Hide options');
    close().click();
  }
  assert.equal(button().textContent.trim(), 'Show options');

  listEl.querySelector('[data-restore-scale-index]').click();
  assert.equal(blocks(), 1);
  assert.equal(button().textContent.trim(), 'Hide options');
});

test('options stay hidden when a movement changes', async () => {
  button().click();
  listEl.querySelector('[data-restore-scale-index]').click();
  listEl.querySelector('[data-scale-item-index]').click();
  await wait(150);
  assert.equal(blocks(), 0);
  assert.equal(button().textContent.trim(), 'Show options');
});

test('after showing them again, a changed movement starts with its options open', async () => {
  button().click();
  while (listEl.querySelector('[data-restore-scale-index], [data-restore-alt-index]')) {
    listEl.querySelector('[data-restore-scale-index], [data-restore-alt-index]').click();
  }
  listEl.querySelector('[data-scale-item-index]').click();
  await wait(150);
  assert.ok(listEl.querySelector('[data-wod-row-index="0"] [data-wod-scale-section]'));
});

test('options stay hidden at another intensity, and a new workout shows them', () => {
  [wod] = rollMany(core, 'full', 1, 21, { format: 'FOR_TIME' });
  show();
  button().click();
  card.applyWodIntensity(wod, 'high');
  assert.equal(blocks(), 0);

  wod = cindy();
  show();
  assert.ok(blocks() > 0);
  assert.equal(button().textContent.trim(), 'Hide options');
});

test('no button when no movement has options', () => {
  for (const item of wod.items) {
    delete item.scaleDown;
    delete item.isOptionalGear;
    delete item.isMissingGear;
  }
  show();
  assert.equal(button(), null);
});

test('missing gear without a swap still says so after hiding', () => {
  Object.assign(wod.items[0], {
    isOptionalGear: false,
    isMissingGear: true,
    alternative: null,
    alternativeOptions: []
  });
  show();
  button().click();
  const row = listEl.querySelector('[data-wod-row-index="0"]');
  assert.match(row.textContent, /Not in your gear/);
  assert.equal(row.querySelector('[data-restore-alt-index]'), null);
});

test('the card says what kind of workout it is', () => {
  const kind = document.getElementById('wodBadgeType');
  const kindOf = (next) => {
    wod = next;
    show();
    return kind.classList.contains('hidden') ? null : kind.textContent;
  };
  const benchmark = (id) =>
    WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === id));
  assert.equal(kindOf(benchmark('cindy')), 'Girls benchmark');
  assert.equal(kindOf(benchmark('murph')), 'Hero benchmark');
  for (const format of ['AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS']) {
    assert.equal(kindOf(rollMany(core, 'full', 1, 21, { format })[0]), 'Generated workout');
  }
  assert.equal(kindOf({ ...wod, items: [] }), null, 'nothing was generated');
});
