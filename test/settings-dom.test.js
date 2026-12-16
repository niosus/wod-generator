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

test('equipment grid replaces the placeholder and its icons follow state after createIcons()', () => {
  setBody('<div id="equipmentGrid"><!-- Populated by JS --><p>placeholder</p></div>');
  const grid = document.getElementById('equipmentGrid');
  const [first] = EQUIPMENT_CATALOG;
  const states = { [first.id]: 'off' };

  renderEquipmentGrid(states);
  assert.equal(grid.querySelector('p'), null, 'placeholder removed');
  assert.equal(grid.querySelectorAll('.eq-state-btn').length, EQUIPMENT_CATALOG.length * 3);
  assert.equal(grid.querySelectorAll('svg[data-lucide]').length, EQUIPMENT_CATALOG.length);
  const iconOf = () => grid.querySelector(`svg.lucide-${first.icon}`);
  assert.match(iconOf().getAttribute('class'), /text-zinc-400/);

  renderLucideIcons();
  states[first.id] = 'available';
  renderEquipmentGrid(states);
  assert.match(iconOf().getAttribute('class'), /text-zinc-950 dark:text-volt/);
  const haveBtn = grid.querySelector(`[data-eq-id="${first.id}"][data-eq-state="available"]`);
  assert.match(haveBtn.className, /bg-zinc-950/);
  assert.equal(grid.querySelectorAll('svg[data-lucide]').length, EQUIPMENT_CATALOG.length);

  renderLucideIcons();
  states[first.id] = 'optional';
  renderEquipmentGrid(states);
  assert.match(iconOf().getAttribute('class'), /text-amber-700/);
  assert.match(grid.firstElementChild.className, /border-dashed/);
});

const matrixMarkup = `
  <span id="activePoolSummary"></span>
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

test('pool summary replaces the static headline and renders counts as text', () => {
  setBody(`
    <div id="selectionPoolSummary"><span id="selectionPoolHeadline">
      <strong>0</strong> algorithmic · <strong>0</strong> classics
    </span><span id="selectionPoolBreakdown"></span></div>
    <span id="modalSelectionPoolBadge"><span id="modalSelectionPoolText"><strong>0</strong> algo</span></span>`);
  const stats = {
    activeMovementCount: 12,
    effectiveMovementCount: 10,
    algoCount: 12345,
    benchmarkCount: 1,
    mode: 'smart',
    format: 'FOR_TIME'
  };

  renderSelectionPoolSummary(stats);
  const headline = document.getElementById('selectionPoolHeadline');
  assert.equal(headline.textContent, `${(12345).toLocaleString()} algorithmic·1 classic`);
  assert.equal(headline.querySelectorAll('strong').length, 2);
  assert.equal(
    document.getElementById('selectionPoolBreakdown').textContent,
    'For Time · 12 movements'
  );
  assert.equal(
    document.getElementById('modalSelectionPoolText').textContent,
    `${(12345).toLocaleString()} algo·1 classic`
  );

  renderSelectionPoolSummary({ ...stats, activeMovementCount: 0 });
  assert.equal(headline.textContent, '0 algorithmic·0 classics');
  assert.match(document.getElementById('modalSelectionPoolBadge').className, /border-rose-300/);
});
