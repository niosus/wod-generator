// Settings templates in a real DOM (happy-dom): the equipment list, the movement
// matrix and the pool summary keep re-rendering after lucide.createIcons() and
// render data as text. Setup itself is in setup-panel.test.js.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const { AppState, BiomechanicalStickAnimator, EQUIPMENT_CATALOG, MOVEMENTS_DB, REP_ADJUSTMENTS } =
  await import('../src/core/index.js');
const { render } = await import('lit-html');
const { equipmentList } = await import('../src/ui/settings/equipment-grid.js');
const matrix = await import('../src/ui/settings/movement-matrix.js');
const { renderSelectionPoolSummary } = await import('../src/ui/settings/pool-summary.js');
const { renderLucideIcons } = await import('../src/ui/lucide-icons.js');
const { renderWodIntensityControl } = await import('../src/ui/workout-card.js');

// The animator draws on real canvases; here we only count what the matrix registers.
const registered = [];
BiomechanicalStickAnimator.registerCanvas = (_canvas, pose) => {
  registered.push(pose);
};
BiomechanicalStickAnimator.unregisterCanvasesIn = () => {
  registered.length = 0;
};

const setBody = (markup) => {
  document.body.innerHTML = markup;
};

test('equipment switches say Have, Opt and Off, and their thumb slides between renders', () => {
  setBody('<div id="equipmentGrid"></div>');
  const grid = document.getElementById('equipmentGrid');
  const [first] = EQUIPMENT_CATALOG;
  const states = { [first.id]: 'available' };
  const draw = () => render(equipmentList(states), grid);
  draw();
  assert.equal(grid.querySelectorAll('.eq-state-btn').length, EQUIPMENT_CATALOG.length * 3);
  const control = () => grid.querySelector(`[data-segmented="equipment-${first.id}"]`);
  const buttons = () => [...control().querySelectorAll('.eq-state-btn')];
  const thumb = control().querySelector('.segmented-thumb');
  const pressed = () =>
    buttons()
      .filter((b) => b.getAttribute('aria-checked') === 'true')
      .map((b) => b.dataset.eqState);
  assert.deepEqual(
    buttons().map((b) => b.textContent.trim()),
    ['Have', 'Optional', 'Off'] // CSS hides the end of it on a phone
  );
  assert.equal(buttons()[1].querySelector('.segmented-rest').textContent, 'ional');
  assert.equal(buttons()[1].getAttribute('aria-label'), 'Optional');
  assert.equal(control().getAttribute('aria-label'), first.name);
  assert.deepEqual(pressed(), ['available']);
  assert.equal(control().style.getPropertyValue('--index'), '0');

  renderLucideIcons();
  states[first.id] = 'off';
  draw();
  assert.ok(control().querySelector('.segmented-thumb') === thumb, 'the same thumb, so it slides');
  assert.deepEqual(pressed(), ['off']);
  assert.equal(control().style.getPropertyValue('--index'), '2');
  assert.equal(control().dataset.tone, 'off');
});

test('gear names are short in the list, and full for screen readers', () => {
  setBody('<div id="equipmentGrid"></div>');
  const grid = document.getElementById('equipmentGrid');
  render(equipmentList({}), grid);
  const names = [...grid.querySelectorAll('.gear-name')].map((el) => el.textContent);
  assert.equal(names.length, EQUIPMENT_CATALOG.length);
  assert.equal(new Set(names).size, names.length, 'no two are the same');
  assert.ok(names.includes('Dip Bars') && names.includes('BikeErg'));
  assert.ok(grid.querySelector('[aria-label="BikeErg / AirBike"]'));
});

test('the intensity control follows the workout and is disabled without one', () => {
  setBody(`
    <div id="wodIntensityPanel"><div id="wodIntensityChoiceGrid"><p>placeholder</p></div></div>`);
  const host = document.getElementById('wodIntensityChoiceGrid');
  const buttons = () => [...host.querySelectorAll('.wod-intensity-choice-btn')];
  const checked = () =>
    buttons()
      .filter((b) => b.getAttribute('aria-checked') === 'true')
      .map((b) => b.dataset.wodIntensity);

  renderWodIntensityControl({ intensity: 'high', items: [{}] });
  assert.ok(!host.querySelector('p'), 'placeholder removed');
  const control = host.querySelector('[data-segmented="intensity"]');
  assert.equal(control.getAttribute('role'), 'radiogroup');
  assert.equal(control.getAttribute('aria-label'), 'Workout intensity');
  assert.deepEqual(checked(), ['high']);
  assert.ok(buttons().every((b) => !b.disabled));

  renderWodIntensityControl({ isBenchmark: true, items: [{}] });
  assert.ok(buttons().every((b) => b.disabled));
  assert.deepEqual(checked(), ['high'], 'the thumb stays put while the panel closes');

  renderWodIntensityControl({ intensity: 'moderate', items: [{}] });
  assert.deepEqual(checked(), ['moderate']);
});

const matrixMarkup = `
  <button id="toggleShowAllMovementsBtn"></button>
  <button id="enableAllMovementsBtn"></button>
  <button id="disableAllMovementsBtn"></button>
  <div id="matrixViewGrid"></div>
  <div id="matrixCategoryTabs"></div>
  <div id="movementIntensityChart"></div>
  <div id="movementAnimatedGrid"><!-- Populated by JS --></div>`;

test('movement matrix draws fresh cards per render and clears when hidden', () => {
  setBody(matrixMarkup);
  AppState.equipmentStates = Object.fromEntries(EQUIPMENT_CATALOG.map((e) => [e.id, 'available']));
  AppState.excludedMovements = new Set();
  AppState.activeMatrixCategory = 'ALL';
  AppState.activeDiffFilter = 'ALL';
  matrix.setShowAllEquipment(true);
  const grid = document.getElementById('movementAnimatedGrid');

  matrix.renderMovementMatrix(AppState, { gridVisible: true });
  const cards = grid.querySelectorAll('[data-mov-card]');
  assert.equal(cards.length, MOVEMENTS_DB.length);
  assert.equal(registered.length, MOVEMENTS_DB.length);
  assert.equal(matrix.isMovementGridDirty(), false);
  const mov = MOVEMENTS_DB[0];
  const card = grid.querySelector(`[data-mov-card="${mov.id}"]`);
  assert.equal(card.querySelector('[title]').getAttribute('title'), mov.name);
  assert.equal(card.querySelector('[data-mov-toggle]').checked, true);
  assert.equal(
    document.getElementById('matrixCategoryTabs').querySelectorAll('.mcat-btn').length > 1,
    true
  );
  renderLucideIcons();

  AppState.excludedMovements.add(mov.id);
  matrix.renderMovementMatrix(AppState, { gridVisible: true });
  const redrawn = grid.querySelector(`[data-mov-card="${mov.id}"]`);
  assert.notEqual(redrawn, card, 'each render draws new cards, so canvases are new');
  assert.equal(redrawn.querySelector('[data-mov-toggle]').checked, false);
  assert.ok(
    redrawn.querySelector('.opacity-60 canvas'),
    'only the picture fades, so the text stays readable'
  );
  assert.equal(redrawn.querySelectorAll('svg.lucide-chevron-right').length, 1);

  matrix.renderMovementMatrix(AppState, { gridVisible: false });
  assert.equal(grid.querySelectorAll('[data-mov-card]').length, 0);
  assert.equal(matrix.isMovementGridDirty(), true);

  AppState.activeDiffFilter = 'no-such-difficulty';
  matrix.renderMovementMatrix(AppState, { gridVisible: true });
  assert.match(grid.textContent, /No movements match this filter\./);
  AppState.activeDiffFilter = 'ALL';
  matrix.setShowAllEquipment(false);
});

test('the pool summary says how many workouts match, or warns that none do', () => {
  setBody('<p id="setupPoolText"></p><p data-pool-warning></p><p data-pool-warning></p>');
  const el = document.getElementById('setupPoolText');
  // On the pages where the warning is caused.
  const elsewhere = () =>
    [...document.querySelectorAll('[data-pool-warning]')].map((p) => p.textContent);
  const isWarning = () => el.classList.contains('text-rose');
  const stats = {
    activeMovementCount: 12,
    effectiveMovementCount: 10,
    algoCount: 12345,
    benchmarkCount: 1,
    mode: 'smart',
    format: 'FOR_TIME'
  };

  renderSelectionPoolSummary(stats);
  assert.equal(el.textContent, `${(12345).toLocaleString()} generated workouts and 1 benchmark`);
  assert.equal(isWarning(), false);
  assert.deepEqual(elsewhere(), ['', '']);

  renderSelectionPoolSummary({ ...stats, activeMovementCount: 0 });
  assert.match(el.textContent, /No movements are turned on/);
  assert.equal(isWarning(), true);
  assert.deepEqual(elsewhere(), [el.textContent, el.textContent]);

  renderSelectionPoolSummary({ ...stats, mode: 'benchmark', benchmarkCount: 0 });
  assert.match(el.textContent, /that may need other equipment/);
  assert.equal(isWarning(), true);

  renderSelectionPoolSummary({ ...stats, mode: 'benchmark' });
  assert.equal(el.textContent, '1 benchmark');
  assert.equal(isWarning(), false);
  assert.deepEqual(elsewhere(), ['', '']);
});

test('the Movements dialog switches between cards and the intensity chart', () => {
  setBody(matrixMarkup);
  AppState.equipmentStates = Object.fromEntries(EQUIPMENT_CATALOG.map((e) => [e.id, 'available']));
  AppState.excludedMovements = new Set(['pushups']);
  AppState.activeMatrixCategory = 'ALL';
  AppState.activeDiffFilter = 'ALL';
  matrix.setShowAllEquipment(true);
  globalThis.ResizeObserver = class {
    observe() {}
  };
  const opened = [];
  const ui = {
    renderMovementMatrix: () => matrix.renderMovementMatrix(AppState, { gridVisible: true }),
    openMovementDemoModal: (id) => opened.push(id)
  };
  matrix.bindMovementMatrix({ ui, getState: () => AppState });
  ui.renderMovementMatrix();
  const chart = document.getElementById('movementIntensityChart');
  const grid = document.getElementById('movementAnimatedGrid');
  const selectAll = document.getElementById('enableAllMovementsBtn');
  const switchTo = (name) =>
    document.querySelector(`#matrixViewGrid [data-value="${name}"]`).click();
  assert.ok(chart.classList.contains('hidden'));

  switchTo('intensity');
  assert.ok(!chart.classList.contains('hidden'));
  assert.ok(grid.classList.contains('hidden') && selectAll.classList.contains('hidden'));
  assert.equal(grid.querySelectorAll('[data-mov-card]').length, 0);
  const inReps = MOVEMENTS_DB.filter((m) => (m.unit ?? 'reps') === 'reps');
  assert.equal(chart.querySelectorAll('[data-dot]').length, inReps.length);
  const classOf = (id) => chart.querySelector(`[data-dot="${id}"]`).getAttribute('class');
  assert.notEqual(classOf('pushups'), classOf('pullups'), 'a movement left out looks different');

  // happy-dom lays nothing out, so the chart's corner is at 0, 0.
  const dot = chart.querySelector('[data-dot="burpees"]');
  const at = { clientX: +dot.getAttribute('cx') + 2, clientY: +dot.getAttribute('cy') };
  dot.dispatchEvent(new window.MouseEvent('click', { bubbles: true, ...at }));
  assert.match(chart.textContent, /Burpees\s+Intensity 3.2, 9 reps/);
  assert.ok(chart.querySelector('[data-rep-line]') && chart.querySelector('[data-picked-level]'));
  assert.doesNotMatch(chart.textContent, /by hand/);
  const level = () => Number(chart.querySelector('[data-picked-level]').getAttribute('cy'));
  const onLine = level();
  REP_ADJUSTMENTS.burpees = 7;
  ui.renderMovementMatrix();
  assert.ok(level() > onLine, 'fewer reps are lower');
  assert.match(chart.textContent, /7 reps \(9 on the line\)/);
  assert.match(chart.textContent, /Movements off the line were set by hand/);
  delete REP_ADJUSTMENTS.burpees;
  ui.renderMovementMatrix();
  chart.querySelector('[data-demo-mov]').click();
  assert.deepEqual(opened, ['burpees']);

  AppState.activeMatrixCategory = 'PUSH';
  ui.renderMovementMatrix();
  assert.equal(chart.querySelector('[data-picked]'), null, 'burpees are filtered out');
  AppState.activeDiffFilter = 'no-such-difficulty';
  ui.renderMovementMatrix();
  assert.match(chart.textContent, /No movements match this filter/);

  AppState.activeDiffFilter = 'ALL';
  AppState.activeMatrixCategory = 'ALL';
  switchTo('cards');
  assert.ok(chart.classList.contains('hidden') && !grid.classList.contains('hidden'));
  assert.ok(grid.querySelectorAll('[data-mov-card]').length > 100);
  matrix.setShowAllEquipment(false);
});
