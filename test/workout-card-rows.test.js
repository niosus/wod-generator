// Movement rows: the questions "Too hard?" and "No gear?", which open the row for its
// options, and the swap that an option makes.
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

const core = await import('../src/core/index.js');
const { BiomechanicalStickAnimator, CLASSICAL_BENCHMARKS, MOVEMENTS_DB, WorkoutGenerator } = core;
const card = await import('../src/ui/workout-card.js');
const { prescriptionLine, repsAndSides, titleCase } = await import('../src/ui/labels.js');

// happy-dom has no canvas to draw on.
mock.method(BiomechanicalStickAnimator, 'registerCanvas', () => {});
mock.method(BiomechanicalStickAnimator, 'unregisterCanvasesIn', () => {});

document.body.innerHTML = `
  <button><span data-roll-icon></span></button>
  <div id="wodCardContainer">
    <div id="wodTitleSection">
      <h1 id="wodTitle"></h1>
      <p id="wodPrescriptionHeader"></p>
    </div>
    <div id="wodMovementsList"></div>
    <p id="wodStimulusText"></p>
    <p id="wodLogicText"></p>
  </div>`;
const listEl = document.getElementById('wodMovementsList');

let wod;
card.bindWorkoutCard({
  getWod: () => wod,
  ui: { updateWodRow: (idx) => card.updateWodRow(wod, idx) }
});

const show = () => card.renderWorkoutCard(wod, { animate: false, playPreview: false });
const benchmark = (id) =>
  WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === id));
/** Cindy with a pull-up bar that may be missing: easier versions and a swap. */
const cindy = () => benchmark('cindy');

const row = (idx) => listEl.querySelector(`[data-wod-row-index="${idx}"]`);
const ask = (idx, question) =>
  listEl.querySelector(`[data-ask="${question}"][data-ask-index="${idx}"]`);
const shownName = (idx) =>
  row(idx).querySelector('[data-wod-prescription-text]').textContent.trim();
const expanded = () =>
  [...listEl.querySelectorAll('[data-ask][aria-expanded="true"]')].map(
    (el) => `${el.dataset.askIndex}:${el.dataset.ask}`
  );
/** The options that can be used. Those of a row that closes stay a moment, but inert. */
const openOptions = () =>
  [...listEl.querySelectorAll('[data-scale-item-index], [data-swap-item-index]')].filter(
    (el) => !el.closest('[inert]')
  );
const swap = (idx) => {
  ask(idx, 'scale').click();
  openOptions()[0].click();
};
const press = (el, key) =>
  el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

beforeEach(() => {
  wod = cindy();
  wod.items[0].isOptionalGear = true;
  wod.items[0].isMissingGear = false;
  show();
});

test('rows start closed, and one row is open at a time', () => {
  assert.equal(openOptions().length, 0);
  ask(0, 'scale').click();
  assert.deepEqual(expanded(), ['0:scale']);
  ask(0, 'gear').click();
  assert.deepEqual(expanded(), ['0:gear']);
  ask(1, 'scale').click();
  assert.deepEqual(expanded(), ['1:scale']);
  ask(1, 'scale').click();
  assert.deepEqual(expanded(), []);
  assert.equal(openOptions().length, 0);
});

test('a question controls the options that answer it', () => {
  ask(0, 'gear').click();
  const panel = document.getElementById(ask(0, 'gear').getAttribute('aria-controls'));
  assert.ok(row(0).contains(panel));
  assert.deepEqual(
    [...panel.querySelectorAll('[data-swap-mov-id]')].map((el) => el.dataset.swapMovId),
    wod.items[0].alternativeOptions.map((o) => o.movement.id)
  );
  assert.equal(panel.querySelector('[data-scale-item-index]'), null);
  assert.equal(panel.getAttribute('aria-label'), 'No gear?');

  ask(0, 'scale').click();
  assert.equal(panel.querySelectorAll('button').length, 1);
  assert.match(panel.textContent, new RegExp(wod.items[0].scaleDown.text));
});

test('openRowQuestion opens a row, and null closes it', () => {
  card.openRowQuestion(wod, 1, 'scale');
  assert.deepEqual(expanded(), ['1:scale']);
  card.openRowQuestion(wod, null);
  assert.deepEqual(expanded(), []);
  card.openRowQuestion(wod, 2, 'gear'); // air squats need no gear
  assert.deepEqual(expanded(), []);
});

test('the options are gone once the row has closed', async () => {
  ask(0, 'scale').click();
  ask(0, 'scale').click();
  await wait(0);
  assert.equal(listEl.querySelector('[data-scale-item-index]'), null);
});

test('a movement can be scaled down until nothing easier is left', () => {
  const seen = [wod.items[0].movement.id];
  while (ask(0, 'scale')) {
    ask(0, 'scale').click();
    listEl.querySelector('[data-scale-item-index="0"]').click();
    seen.push(wod.items[0].movement.id);
    assert.deepEqual(expanded(), []); // the swap closes the row
    assert.ok(seen.length < 10);
  }
  assert.ok(seen.length >= 3, seen.join(' > '));
  assert.equal(wod.items[0].scaleDown, null);
});

test('missing gear says so, optional gear only asks', () => {
  wod.items[0].isMissingGear = true;
  wod.items[0].isOptionalGear = false;
  show();
  assert.match(row(0).textContent, /Not in your gear/);
  assert.equal(ask(0, 'gear').dataset.tone, 'rose');
  wod.items[0].isMissingGear = false;
  wod.items[0].isOptionalGear = true;
  show();
  assert.doesNotMatch(row(0).textContent, /Not in your gear/);
  assert.equal(ask(0, 'gear').dataset.tone, 'orange');
});

test('missing gear without a swap still says so', () => {
  Object.assign(wod.items[0], {
    isOptionalGear: false,
    isMissingGear: true,
    alternative: null,
    alternativeOptions: []
  });
  show();
  assert.match(row(0).textContent, /Not in your gear/);
  assert.equal(ask(0, 'gear'), null);
});

test('the gear question names the gear in plain words, to a screen reader', () => {
  const asks = (id) => {
    const movement = MOVEMENTS_DB.find((m) => m.equipment === id && !m.needs);
    wod.items[0].movement = movement;
    show();
    assert.equal(ask(0, 'gear').textContent.trim(), 'No gear?');
    return ask(0, 'gear').getAttribute('aria-label');
  };
  assert.equal(asks('kettlebell'), 'No gear? Swap kettlebell');
  assert.equal(asks('parallel_bars'), 'No gear? Swap dip bars');
  assert.equal(asks('bike_erg'), 'No gear? Swap BikeErg');
  assert.equal(asks('gym_rings'), 'No gear? Swap gymnastic rings');
});

test('a row says what gear it needs when the name does not', () => {
  wod.items[0].movement = MOVEMENTS_DB.find((m) => m.name === 'Passive Bar Hang');
  show();
  assert.match(row(0).querySelector('[data-wod-row-meta]').textContent, /Pull-Up Bar/);
});

test('a second swap during the first one counts', () => {
  // Animations that never end.
  const animate = mock.method(window.Element.prototype, 'animate', () => ({
    finished: new Promise(() => {}),
    cancel: () => {}
  }));
  swap(0);
  swap(1); // no waiting in between
  assert.ok(animate.mock.callCount() > 0);
  animate.mock.restore();
  assert.equal(shownName(0), wod.items[0].movement.name);
  assert.equal(shownName(1), wod.items[1].movement.name);
  assert.notEqual(shownName(0), 'Pull-Ups');
  assert.notEqual(shownName(1), 'Push-Ups');
});

test('onUpdated runs once the row is drawn, before anything moves', () => {
  const calls = [];
  const animate = mock.method(window.Element.prototype, 'animate', () => {
    calls.push('animate');
    return { finished: Promise.resolve(), cancel: () => {} };
  });
  wod.items[1].movement = MOVEMENTS_DB.find((m) => m.id === 'knee_pushups');
  card.updateWodRow(wod, 1, {
    onUpdated: () => calls.push(row(1).querySelector('button').dataset.demoMov)
  });
  assert.ok(animate.mock.callCount() > 0);
  animate.mock.restore();
  assert.equal(calls[0], 'knee_pushups');
  assert.equal(calls.filter((call) => call !== 'animate').length, 1);
});

test('Escape closes the row and goes back to its question', () => {
  ask(0, 'gear').click();
  openOptions()[0].focus();
  press(document.activeElement, 'Escape');
  assert.deepEqual(expanded(), []);
  assert.equal(document.activeElement, ask(0, 'gear'));
});

test('after a swap the focus is on the row, on the button that opens the details', () => {
  ask(0, 'gear').click();
  openOptions()[0].focus();
  openOptions()[0].click();
  assert.equal(document.activeElement, row(0).querySelector('[data-demo-mov]'));
  assert.equal(document.activeElement.dataset.demoMov, wod.items[0].movement.id);
});

test('an open row stays open at another intensity, with the new reps', () => {
  [wod] = rollMany(core, 'full', 1, 21, { format: 'FOR_TIME' });
  show();
  const idx = wod.items.findIndex((item) => item.scaleDown);
  ask(idx, 'scale').click();
  const before = openOptions()[0].textContent;
  card.applyWodIntensity(wod, 'high');
  assert.deepEqual(expanded(), [`${idx}:scale`]);
  assert.notEqual(openOptions()[0].textContent, before);
  assert.ok(openOptions()[0].textContent.includes(wod.items[idx].scaleDown.text));
});

test('a new workout starts with every row closed', () => {
  ask(0, 'scale').click();
  wod = cindy();
  show();
  assert.deepEqual(expanded(), []);
  assert.equal(openOptions().length, 0);
});

test('the line under the title says format, rules and kind', () => {
  const [tabata] = rollMany(core, 'full', 1, 3, { format: 'INTERVALS' });
  assert.equal(prescriptionLine(tabata), 'Tabata, 20s work / 10s rest');
  assert.equal(prescriptionLine(cindy()), 'AMRAP, Max Rounds & Reps, Girls benchmark');
  // Only the interval: here "Rest" begins a sentence of its own.
  assert.match(prescriptionLine(benchmark('barbara')), /\(Rest Exactly 3 Minutes/);
});

test('reps stand before the name, and the reps per side apart', () => {
  assert.deepEqual(repsAndSides('12 reps (6 L/R)'), { total: '12', perSide: '6 per side' });
  assert.deepEqual(repsAndSides('40s (20s L/R)'), { total: '40s', perSide: '20s per side' });
  assert.deepEqual(repsAndSides('20 - 16 - 12 reps (10-8-6 L/R)'), {
    total: '20 - 16 - 12',
    perSide: '10-8-6 per side'
  });
  assert.deepEqual(repsAndSides('21 reps (Alt L/R)'), { total: '21', perSide: 'Alternate sides' });
  assert.deepEqual(repsAndSides('8x 20s:10s (Alt L/R)'), { total: '', perSide: 'Alternate sides' });
  assert.deepEqual(repsAndSides('8x 20s:10s'), { total: '', perSide: '' });
  assert.deepEqual(repsAndSides('15/12 Cal'), { total: '15/12 Cal', perSide: '' });
  assert.deepEqual(repsAndSides('1, 2, 3, ... reps'), { total: '1, 2, 3, ...', perSide: '' });
});

test('names in capitals are shown in title case, other names as they are', () => {
  assert.equal(titleCase('SAVED BY THE BELL'), 'Saved By The Bell');
  assert.equal(titleCase("DON'T LOOK DOWN"), "Don't Look Down");
  assert.equal(titleCase('KNEE-DEEP'), 'Knee-Deep');
  assert.equal(titleCase('RENÉ'), 'René');
  assert.equal(titleCase('CHAD (1000x STEP-UPS)'), 'Chad (1000x Step-Ups)');
  assert.equal(titleCase('DT'), 'DT');
  assert.equal(titleCase('My iPhone workout'), 'My iPhone workout');
  assert.equal(titleCase(''), '');
});

test('the card shows the name in title case and leaves the workout alone', () => {
  assert.equal(document.getElementById('wodTitle').textContent, 'Cindy');
  assert.equal(wod.title, 'CINDY');
});

const undoButtons = () => [...listEl.querySelectorAll('[data-undo-swap]')];
const undoRows = () => undoButtons().map((el) => Number(el.dataset.undoSwap));
const buttonNames = (idx) =>
  [...row(idx).querySelectorAll('.wod-row-asks > button')].map(
    (el) => el.getAttribute('aria-label') ?? el.textContent.trim()
  );

test('each changed row shows Undo, an icon after its questions', () => {
  assert.deepEqual(undoRows(), []);
  swap(0);
  assert.deepEqual(undoRows(), [0]);
  const button = undoButtons()[0];
  assert.equal(button.textContent.trim(), '');
  assert.equal(buttonNames(0)[0], 'Too hard?');
  assert.equal(buttonNames(0).at(-1), 'Undo swap');
  swap(1);
  assert.deepEqual(undoRows(), [0, 1]);
});

test('a new workout has no Undo', () => {
  swap(0);
  wod = cindy();
  show();
  assert.deepEqual(undoRows(), []);
});

test('undo draws the old movement of its own row again', () => {
  const names = () => wod.items.map((_, i) => shownName(i));
  const start = names();
  swap(0);
  swap(1);
  const [, second, third] = names();
  undoButtons()[0].click();
  assert.deepEqual(names(), [start[0], second, third]);
  assert.deepEqual(undoRows(), [1]);
  undoButtons()[0].click();
  assert.deepEqual(names(), start);
  assert.deepEqual(undoRows(), []);
});

test('after undo the focus is on the first question of the row, else on the row', () => {
  swap(0);
  undoButtons()[0].focus();
  undoButtons()[0].click();
  assert.equal(document.activeElement, row(0).querySelector('[data-ask]'));

  wod.items[2].movement = MOVEMENTS_DB.find((m) => m.id === 'knee_pushups');
  Object.assign(wod.items[2], { scaleDown: null, isMissingGear: false, isOptionalGear: false });
  show();
  card.applyLadderMovementToWod(wod, 2, 'air_squats');
  card.updateWodRow(wod, 2);
  undoButtons()[0].click();
  assert.equal(row(2).querySelector('[data-ask]'), null);
  assert.equal(document.activeElement, row(2).querySelector('[data-demo-mov]'));
});

test('a swap from the details can be undone, also in a row without questions', () => {
  const before = wod.items[2].movement.id;
  assert.ok(card.applyLadderMovementToWod(wod, 2, 'jump_squats'));
  card.updateWodRow(wod, 2);
  assert.deepEqual(undoRows(), [2]);
  Object.assign(wod.items[2], { scaleDown: null });
  card.updateWodRow(wod, 2);
  assert.deepEqual(buttonNames(2), ['Undo swap']);
  undoButtons()[0].click();
  assert.equal(wod.items[2].movement.id, before);
});

test('an open row stays in step with its options after undo', () => {
  swap(0);
  ask(1, 'scale').click();
  undoButtons()[0].click();
  assert.deepEqual(expanded(), ['1:scale']);
  assert.equal(openOptions().length, 1);
  assert.ok(openOptions()[0].textContent.includes(wod.items[1].scaleDown.text));
});

test('a second swap of a row is tinted from the start', () => {
  const tints = [];
  const animate = mock.method(window.Element.prototype, 'animate', function (frames) {
    if (this.matches('.wod-row') && frames[0].backgroundColor !== undefined) {
      tints.push(frames[0].backgroundColor);
    }
    return { finished: new Promise(() => {}), cancel: () => {} };
  });
  swap(0);
  swap(0);
  animate.mock.restore();
  assert.deepEqual(tints, ['var(--row-changed)', 'var(--row-changed)']);
});

test('after a swap the page is not pulled back once the user has moved it', async (t) => {
  const scrolls = t.mock.method(window.HTMLElement.prototype, 'scrollIntoView', () => {});
  // Every row is above the window.
  t.mock.method(window.Element.prototype, 'getBoundingClientRect', () => ({
    top: -100,
    bottom: -50,
    left: 0,
    height: 50
  }));
  const swapAndCount = async (event) => {
    wod = cindy();
    show();
    swap(0);
    const atOnce = scrolls.mock.callCount();
    if (event) window.dispatchEvent(new window.Event(event));
    await wait(0);
    return scrolls.mock.callCount() - atOnce;
  };
  assert.equal(await swapAndCount(), 1);
  for (const event of ['wheel', 'touchmove', 'pointerdown']) {
    assert.equal(await swapAndCount(event), 0, event);
  }
});

test('a Death By row says no minute, an EMOM row does', () => {
  const badge = () => listEl.querySelector('[data-wod-emom-badge]')?.textContent.trim();
  const rolls = rollMany(core, 'full', 300, 5, { format: 'EMOM' });
  wod = rolls.find((w) => WorkoutGenerator.isDeathBy(w));
  show();
  assert.equal(badge(), undefined);
  wod = rolls.find((w) => w.items[0].emomMinuteBadge === 'MIN 1');
  show();
  assert.equal(badge(), 'Min 1');
});

// --- A new workout ---

/** Record what is animated from now on. Nothing ends before `end()`. */
function watchMotion(t) {
  const moves = [];
  t.mock.method(window.Element.prototype, 'animate', function (frames, options) {
    const move = { el: this, frames, options };
    moves.push(move);
    const finished = new Promise((resolve) => {
      move.end = resolve;
    });
    return { finished, cancel: move.end };
  });
  const end = async () => {
    for (const move of moves) move.end();
    await wait(0);
  };
  t.after(end);
  return { moves, end };
}
const roll = (next) => {
  wod = next;
  card.renderWorkoutCard(wod, { playPreview: false });
};
const old = () => [...document.querySelectorAll('.wod-old')];

test('a new workout is there at once, and pictures of the old one fade over it', async (t) => {
  const oldRow = row(0);
  const { moves, end } = watchMotion(t);
  roll(benchmark('helen'));
  assert.equal(document.getElementById('wodTitle').textContent, 'Helen');
  const shownIds = [...listEl.querySelectorAll('[data-demo-mov]')].map((el) => el.dataset.demoMov);
  assert.deepEqual(
    shownIds,
    wod.items.map((item) => item.movement.id)
  );

  const [title, rows] = old();
  assert.match(title.textContent, /Cindy/);
  assert.equal(rows.children.length, 3);
  assert.ok(rows.firstElementChild === oldRow); // with its drawn figure
  for (const el of [title, rows]) {
    assert.ok(el.inert);
    assert.equal(el.getAttribute('aria-hidden'), 'true');
    assert.equal(el.querySelectorAll('[id], [data-demo-mov], [data-ask]').length, 0);
  }
  const fades = moves.filter(({ el }) => el.closest('.wod-old'));
  assert.equal(fades.length, 5);
  for (const { frames, options } of fades) {
    assert.equal(frames.at(-1).opacity, 0);
    assert.equal(options.duration, 120);
  }
  await end();
  assert.equal(old().length, 0);
});

test('the title and the rows come in one after another, from 8px at most', (t) => {
  const { moves } = watchMotion(t);
  roll(benchmark('helen'));
  const delayOf = (el) => moves.find((m) => m.el === el && m.frames[0].transform)?.options.delay;
  const first = delayOf(document.getElementById('wodTitle'));
  assert.equal(delayOf(document.getElementById('wodPrescriptionHeader')), first);
  wod.items.forEach((_, i) => {
    assert.equal(delayOf(row(i)), first + 30 * (i + 1));
  });
  assert.ok(first <= 120);
  for (const { frames } of moves.filter((m) => m.frames[0].transform)) {
    assert.deepEqual(frames, [
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none' }
    ]);
  }
});

test('the icon of Roll makes a half turn', (t) => {
  const { moves } = watchMotion(t);
  roll(benchmark('helen'));
  const [turn, ...more] = moves.filter(({ el }) => el.matches('[data-roll-icon]'));
  assert.equal(more.length, 0);
  assert.deepEqual(turn.frames, [{ rotate: '0deg' }, { rotate: '180deg' }]);
  assert.equal(turn.options.duration, 400);
});

test('nothing of the old workout is kept when nothing moves', (t) => {
  const { moves } = watchMotion(t);
  const { matchMedia } = window;
  window.matchMedia = () => ({ matches: true });
  roll(cindy());
  window.matchMedia = matchMedia;
  assert.deepEqual([old().length, moves.length], [0, 0]);
  show(); // `animate: false`
  assert.deepEqual([old().length, moves.length], [0, 0]);
});

test('a roll during a roll and during a swap shows the last workout', async (t) => {
  const { end } = watchMotion(t);
  swap(0);
  roll(benchmark('helen'));
  roll(benchmark('fran'));
  assert.equal(document.getElementById('wodTitle').textContent, 'Fran');
  assert.equal(listEl.querySelectorAll('[data-wod-row-index]').length, wod.items.length);
  assert.deepEqual(undoRows(), []);
  await end();
  assert.equal(old().length, 0);
  assert.equal(listEl.children.length, wod.items.length);
});
