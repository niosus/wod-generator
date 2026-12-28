// Settings panel templates in a real DOM (happy-dom): the equipment grid, the
// movement matrix and the pool summary replace index.html's placeholders, keep
// re-rendering after lucide.createIcons() and render data as text.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const { AppState, BiomechanicalStickAnimator, EQUIPMENT_CATALOG, MOVEMENTS_DB } = await import(
  '../src/core/index.js'
);
const { renderEquipmentGrid } = await import('../src/ui/settings/equipment-grid.js');
const matrix = await import('../src/ui/settings/movement-matrix.js');
const { renderSelectionPoolSummary } = await import('../src/ui/settings/pool-summary.js');
const { renderLucideIcons } = await import('../src/ui/lucide-icons.js');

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

test('equipment grid replaces the placeholder and its switches follow state after createIcons()', () => {
  setBody('<div id="equipmentGrid"><!-- Populated by JS --><p>placeholder</p></div>');
  const grid = document.getElementById('equipmentGrid');
  const [first] = EQUIPMENT_CATALOG;
  const states = { [first.id]: 'off' };

  renderEquipmentGrid(states);
  assert.equal(grid.querySelector('p'), null, 'placeholder removed');
  assert.equal(grid.querySelectorAll('.eq-state-btn').length, EQUIPMENT_CATALOG.length * 3);
  assert.equal(grid.querySelectorAll('svg[data-lucide]').length, EQUIPMENT_CATALOG.length);
  const iconOf = () => grid.querySelector(`svg.lucide-${first.icon}`);
  const pressed = () =>
    [...grid.querySelectorAll(`[data-eq-id="${first.id}"][aria-pressed="true"]`)].map(
      (b) => b.dataset.eqState
    );
  assert.ok(iconOf());
  assert.deepEqual(pressed(), ['off']);

  renderLucideIcons();
  states[first.id] = 'available';
  renderEquipmentGrid(states);
  assert.ok(iconOf());
  assert.deepEqual(pressed(), ['available']);
  assert.equal(grid.querySelectorAll('svg[data-lucide]').length, EQUIPMENT_CATALOG.length);

  renderLucideIcons();
  states[first.id] = 'optional';
  renderEquipmentGrid(states);
  assert.deepEqual(pressed(), ['optional']);
});

const matrixMarkup = `
  <button id="toggleShowAllMovementsBtn"></button>
  <div id="matrixCategoryTabs"></div>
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
  assert.match(redrawn.className, /opacity-60/);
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

test('pool summary shows a count and warns only when nothing matches', () => {
  setBody(`
    <p id="selectionPoolWarning" class="hidden"></p>
    <p id="modalSelectionPoolText">placeholder</p>`);
  const count = () => document.getElementById('modalSelectionPoolText').textContent;
  const warning = document.getElementById('selectionPoolWarning');
  const stats = {
    activeMovementCount: 12,
    effectiveMovementCount: 10,
    algoCount: 12345,
    benchmarkCount: 1,
    mode: 'smart',
    format: 'FOR_TIME'
  };

  renderSelectionPoolSummary(stats);
  assert.equal(count(), `${(12345).toLocaleString()} generated workouts and 1 benchmark`);
  assert.equal(warning.textContent, '');
  assert.ok(warning.classList.contains('hidden'));

  renderSelectionPoolSummary({ ...stats, activeMovementCount: 0 });
  assert.equal(count(), 'No workouts');
  assert.match(warning.textContent, /No movements are turned on/);
  assert.ok(!warning.classList.contains('hidden'));

  renderSelectionPoolSummary({ ...stats, mode: 'benchmark', benchmarkCount: 0 });
  assert.equal(count(), 'No matching benchmarks');
  assert.match(warning.textContent, /that may need other equipment/);

  renderSelectionPoolSummary({ ...stats, mode: 'benchmark' });
  assert.equal(count(), '1 benchmark');
  assert.ok(warning.classList.contains('hidden'));
});

test('equipment grid: every piece of gear has its own icon', async () => {
  const { icon } = await import('../src/ui/icon.js');
  const shared = EQUIPMENT_CATALOG.filter(
    (e) => EQUIPMENT_CATALOG.filter((other) => other.icon === e.icon).length > 1
  );
  assert.deepEqual(
    shared.map((e) => e.id),
    []
  );
  for (const e of EQUIPMENT_CATALOG) assert.doesNotThrow(() => icon(e.icon), e.icon);
});
