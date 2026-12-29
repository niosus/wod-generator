// A swap can change the reps of the other rows too (their share of the workout
// changes). The card must show what the timer and the shared link will say.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { rollMany } from './helpers/structure.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const core = await import('../src/core/index.js');
const { BiomechanicalStickAnimator } = await import('../src/animator/index.js');
const card = await import('../src/ui/workout-card.js');
const { prescriptionLine, repsAndSides, withoutInterval } = await import('../src/ui/labels.js');

document.body.innerHTML = `
  <div id="wodCardContainer">
    <h2 id="wodTitle"></h2>
    <p id="wodStimulusText"></p>
    <p id="wodLogicText"></p>
    <p id="wodPrescriptionHeader"></p>
    <div id="wodMovementsList"></div>
  </div>`;
const listEl = document.getElementById('wodMovementsList');

/** Open the first question of the workout, or the given one of a row, and pick `selector`. */
function pick(question, selector) {
  const ask = listEl.querySelector(question);
  if (!ask) return null;
  ask.click();
  listEl.querySelector(selector).click();
  return Number(ask.dataset.askIndex);
}

let wod;
card.bindWorkoutCard({
  getWod: () => wod,
  ui: { updateWodRow: (idx) => card.updateWodRow(wod, idx) }
});

test('after a swap every row shows its new reps', (t) => {
  // happy-dom has no canvas to draw on.
  t.mock.method(BiomechanicalStickAnimator, 'registerCanvas', () => {});
  t.mock.method(BiomechanicalStickAnimator, 'unregisterCanvasesIn', () => {});
  let swaps = 0;
  let othersChanged = 0;
  for (wod of rollMany(core, 'full', 60, 21, { format: 'FOR_TIME' })) {
    card.renderWorkoutCard(wod, { animate: false, playPreview: false });
    const reps = () => wod.items.map((it) => it.repsDisplay);
    const before = reps();
    const swapped = pick('[data-ask]', '[data-swap-item-index], [data-scale-item-index]');
    if (swapped === null) continue;
    swaps++;
    if (reps().some((text, i) => i !== swapped && text !== before[i])) othersChanged++;

    const rows = [...listEl.querySelectorAll('[data-wod-row-index]')];
    assert.deepEqual(
      rows.map((row) => row.querySelector('[data-wod-reps-badge]')?.textContent ?? ''),
      wod.items.map((it) => repsAndSides(it.repsDisplay).total),
      wod.items.map((it) => it.movement.id).join()
    );
    rows.forEach((row, i) => {
      const { scaleDown } = wod.items[i];
      const ask = row.querySelector('[data-ask="scale"]');
      assert.equal(Boolean(ask), Boolean(scaleDown), `row ${i}`);
      if (!ask) return;
      ask.click();
      const [option] = row.querySelectorAll('[data-wod-option-text]');
      assert.equal(option.textContent, withoutInterval(scaleDown.text));
    });
    assert.equal(
      document.getElementById('wodPrescriptionHeader').textContent,
      prescriptionLine(wod)
    );
  }
  assert.ok(swaps > 20 && othersChanged > 5, `${swaps} swaps, ${othersChanged} changed others`);
});

test('after a Death By swap the heading gives the new ladder', (t) => {
  t.mock.method(BiomechanicalStickAnimator, 'registerCanvas', () => {});
  t.mock.method(BiomechanicalStickAnimator, 'unregisterCanvasesIn', () => {});
  const { WorkoutGenerator, CLASSICAL_BENCHMARKS } = core;
  wod = WorkoutGenerator.formatBenchmarkWod(
    CLASSICAL_BENCHMARKS.find((b) => b.id === 'death_by_calories')
  );
  card.renderWorkoutCard(wod, { animate: false, playPreview: false });
  const header = document.getElementById('wodPrescriptionHeader');
  assert.match(header.textContent, /Min 1 = 5 Cal/);
  pick('[data-ask="gear"]', '[data-swap-mov-id="run"]');
  assert.match(header.textContent, /^Ascending EMOM, Min 1 = 80, \+20 m\/Min Until Failure, /);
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
        const { total, perSide } = repsAndSides(wod.items[i].repsDisplay);
        assert.equal(row.querySelector('[data-wod-reps-badge]')?.textContent ?? '', total);
        assert.equal(row.querySelector('[data-wod-per-side]')?.textContent ?? '', perSide);
        if (/\d per side/.test(perSide)) sides++;
        rolls += row.querySelectorAll('[data-wod-reps-badge] [data-from]').length;
      });
    }
  }
  assert.ok(sides > 0 && rolls > 0, `${sides} per side, ${rolls} rolling digits`);
});
