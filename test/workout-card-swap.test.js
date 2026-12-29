// A swap can change the reps of the other rows too (their share of the workout
// changes). The card must show what the timer and the shared link will say.
import './setup-globals.js';
import { test } from 'node:test';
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
const { BiomechanicalStickAnimator } = await import('../src/animator/index.js');
const card = await import('../src/ui/workout-card.js');
const { plainPrescription, rowReps } = await import('../src/ui/labels.js');

document.body.innerHTML = `
  <div id="wodCardContainer">
    <span id="wodBadgeType"></span>
    <h2 id="wodTitle"></h2>
    <p id="wodStimulusText"></p>
    <p id="wodLogicText"></p>
    <p id="wodPrescriptionHeader"></p>
    <div id="wodMovementsList"></div>
  </div>`;
const listEl = document.getElementById('wodMovementsList');

let wod;
card.bindWorkoutCard({
  getWod: () => wod,
  ui: { updateWodRow: (idx) => card.updateWodRow(wod, idx) }
});

test('after a swap every row shows its new reps', async (t) => {
  // happy-dom has no canvas to draw on.
  t.mock.method(BiomechanicalStickAnimator, 'registerCanvas', () => {});
  t.mock.method(BiomechanicalStickAnimator, 'unregisterCanvasesIn', () => {});
  let swaps = 0;
  let othersChanged = 0;
  for (wod of rollMany(core, 'full', 60, 21, { format: 'FOR_TIME' })) {
    card.renderWorkoutCard(wod, { animate: false, playPreview: false });
    const button = listEl.querySelector('[data-swap-item-index], [data-scale-item-index]');
    if (!button) continue;
    const swapped = Number(button.dataset.swapItemIndex ?? button.dataset.scaleItemIndex);
    const others = () => wod.items.filter((_, i) => i !== swapped).map((it) => it.repsDisplay);
    const before = others();
    button.click();
    await wait(150);
    swaps++;
    if (others().join() !== before.join()) othersChanged++;

    const rows = [...listEl.querySelectorAll('[data-wod-row-index]')];
    assert.deepEqual(
      rows.map((row) => row.querySelector('[data-wod-reps-badge]')?.textContent ?? ''),
      wod.items.map((it) => rowReps(it.repsDisplay) || ''),
      wod.items.map((it) => it.movement.id).join()
    );
    const choices = (row) =>
      [...row.querySelectorAll('[data-swap-mov-id]')].map((el) => el.dataset.swapMovId);
    rows.forEach((row, i) => {
      const offered = (wod.items[i].alternativeOptions ?? []).map((o) => o.movement.id);
      for (const id of choices(row)) assert.ok(offered.includes(id), `row ${i} offers ${id}`);
    });
    assert.equal(
      document.getElementById('wodPrescriptionHeader').textContent,
      plainPrescription(wod)
    );
  }
  assert.ok(swaps > 20 && othersChanged > 5, `${swaps} swaps, ${othersChanged} changed others`);
});

test('after a Death By swap the heading gives the new ladder', async (t) => {
  t.mock.method(BiomechanicalStickAnimator, 'registerCanvas', () => {});
  t.mock.method(BiomechanicalStickAnimator, 'unregisterCanvasesIn', () => {});
  const { WorkoutGenerator, CLASSICAL_BENCHMARKS } = core;
  wod = WorkoutGenerator.formatBenchmarkWod(
    CLASSICAL_BENCHMARKS.find((b) => b.id === 'death_by_calories')
  );
  card.renderWorkoutCard(wod, { animate: false, playPreview: false });
  const header = document.getElementById('wodPrescriptionHeader');
  assert.match(header.textContent, /Min 1 = 5 Cal/);
  listEl.querySelector('[data-swap-mov-id="run"]').click();
  await wait(150);
  assert.equal(header.textContent, 'Ascending EMOM, Min 1 = 80, +20 m/Min Until Failure');
});

test('a new intensity shows the new reps at once, per side in its own element', (t) => {
  t.mock.method(BiomechanicalStickAnimator, 'registerCanvas', () => {});
  t.mock.method(BiomechanicalStickAnimator, 'unregisterCanvasesIn', () => {});
  // A roll that never ends: the text must be right while it runs.
  t.mock.method(window.Element.prototype, 'animate', () => ({
    finished: new Promise(() => {}),
    cancel: () => {}
  }));
  let sides = 0;
  let rolls = 0;
  for (wod of rollMany(core, 'full', 40, 7, { format: 'FOR_TIME' })) {
    card.renderWorkoutCard(wod, { animate: false, playPreview: false });
    for (const tier of ['moderate', 'high']) {
      card.applyWodIntensity(wod, tier);
      const rows = [...listEl.querySelectorAll('[data-wod-row-index]')];
      rows.forEach((row, i) => {
        const reps = rowReps(wod.items[i].repsDisplay);
        assert.equal(row.querySelector('[data-wod-reps-badge]')?.textContent ?? '', reps);
        const side = reps.match(/\([^()]*L\/R\)$/)?.[0] ?? '';
        assert.equal(row.querySelector('[data-wod-per-side]')?.textContent ?? '', side);
        if (side) sides++;
        rolls += row.querySelectorAll('[data-wod-reps-badge] [data-from]').length;
      });
    }
  }
  assert.ok(sides > 0 && rolls > 0, `${sides} per side, ${rolls} rolling digits`);
});
