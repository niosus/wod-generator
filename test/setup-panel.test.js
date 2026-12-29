// The Setup panel in index.html's markup: every setting is there and shows its
// value, changes run in the right order, and its two pages hand over the focus.
import './setup-globals.js';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();
window.matchMedia = () => ({ matches: false, addEventListener() {} }); // a phone

const { AppState, DEFAULT_EQUIPMENT_STATES, EQUIPMENT_CATALOG, MOVEMENTS_DB } = await import(
  '../src/core/index.js'
);
const setup = await import('../src/ui/settings/setup-panel.js');
const { bindEquipmentGrid } = await import('../src/ui/settings/equipment-grid.js');
const { renderLucideIcons } = await import('../src/ui/lucide-icons.js');
const { equipmentSummary, isWodOutdated, markWodOutdated, renderSetupPanel, showSetupPage } = setup;

const panel = document.getElementById('setupPanel');
const state = Object.create(AppState);
const log = [];
const draw = () => renderSetupPanel(state, { outdated: isWodOutdated() });
state.saveToStorage = () => log.push('save');
const ui = {
  renderEquipmentGrid: draw,
  renderMovementMatrix: () => {
    log.push('draw');
    draw();
  },
  renderParameterControls: () => {
    log.push('draw');
    draw();
  },
  markWodOutdated: (isOutdated) => log.push(`outdated ${isOutdated}`),
  openAdvancedModal: (tab) => log.push(`open ${tab}`),
  setTheme: (theme) => {
    log.push(`theme ${theme}`);
    state.theme = theme;
    draw();
  }
};

function resetState() {
  Object.assign(state, {
    equipmentStates: { ...DEFAULT_EQUIPMENT_STATES },
    includeHardMovements: false,
    excludedMovements: new Set(),
    theme: 'system',
    mode: 'smart',
    format: 'ANY',
    duration: 'medium'
  });
  state.initDefaultExclusions();
}
resetState();
draw();
setup.bindSetupPanel({ ui, getState: () => state });
bindEquipmentGrid({ ui, getState: () => state });

beforeEach(() => {
  resetState();
  markWodOutdated(false);
  showSetupPage('root');
  draw();
  log.length = 0;
});

const control = (name) => panel.querySelector(`[data-segmented="${name}"]`);
const labels = (name) => [...control(name).querySelectorAll('button')].map((b) => b.textContent);
const chosen = (name) => control(name).querySelector('[aria-checked="true"]')?.dataset.value;
const row = (name) => panel.querySelector(`[data-setup-row="${name}"]`);
const rowValue = (name) => row(name).querySelector('.setup-value').textContent.trim();
const hardSwitch = () => panel.querySelector('[role="switch"]');
const page = (name) => panel.querySelector(`[data-setup-page="${name}"]`);
const pick = (name, value) => {
  row(name).click();
  document.querySelector(`[role="menu"] [data-value="${value}"]`).click();
};

test('the panel shows every setting', () => {
  assert.deepEqual(labels('gear'), ['Bodyweight', 'Minimal', 'Full gym']);
  assert.deepEqual(labels('duration'), ['10 min', '15 min', '25+ min']);
  assert.equal(chosen('gear'), 'minimal');
  assert.equal(chosen('duration'), 'medium');
  assert.equal(rowValue('format'), 'Any');
  assert.equal(rowValue('mode'), 'Mixed');
  assert.equal(hardSwitch().getAttribute('aria-checked'), 'false');
  assert.equal(rowValue('equipment'), '7 optional');
  assert.equal(rowValue('movements'), '');
  assert.equal(rowValue('theme'), 'Automatic');
  assert.ok(row('theme').classList.contains('app-only'));
  for (const id of ['setupPoolText', 'copyConfigModalBtn', 'resetPrefsBtn', 'generateWodBtn']) {
    assert.ok(panel.querySelector(`#${id}`), id);
  }
  assert.equal(
    document.querySelectorAll('#equipmentGrid [data-segmented]').length,
    EQUIPMENT_CATALOG.length
  );
});

test('the panel follows the state, also after createIcons()', () => {
  renderLucideIcons();
  Object.assign(state, { mode: 'benchmark', format: 'INTERVALS', duration: 'long', theme: 'dark' });
  state.includeHardMovements = true;
  state.initDefaultExclusions();
  state.applyEquipmentPreset('full');
  draw();
  assert.equal(chosen('gear'), 'full');
  assert.equal(chosen('duration'), 'long');
  assert.equal(rowValue('format'), 'Tabata');
  assert.equal(rowValue('mode'), 'Benchmarks');
  assert.equal(rowValue('theme'), 'Dark');
  assert.equal(rowValue('equipment'), '14 on');
  assert.equal(hardSwitch().getAttribute('aria-checked'), 'true');
});

test('equipment summary', () => {
  assert.equal(equipmentSummary({ a: 'optional', b: 'optional', c: 'off' }), '2 optional');
  assert.equal(equipmentSummary({ a: 'available', b: 'optional' }), '1 on, 1 optional');
  assert.equal(equipmentSummary({ a: 'off' }), 'None');
  // Everybody has a floor, so it is not counted.
  assert.equal(equipmentSummary({ bodyweight: 'available', a: 'off' }), 'None');
});

test('gear that matches no preset selects no segment', () => {
  state.equipmentStates.barbell = 'available';
  draw();
  assert.equal(chosen('gear'), undefined);
  assert.equal(control('gear').querySelector('.segmented-thumb').hidden, true);
  assert.equal(rowValue('equipment'), '1 on, 7 optional');
});

test('changed movements are counted, hard ones follow their switch', () => {
  assert.equal(state.getChangedMovementsCount(), 0);
  assert.equal(state.hasCustomMovementExclusions(), false);
  state.excludedMovements.add('burpees');
  assert.equal(state.getChangedMovementsCount(), 1);
  assert.equal(state.hasCustomMovementExclusions(), true);
  draw();
  assert.equal(rowValue('movements'), '1 changed');
  setup.toggleHardMovements(state);
  assert.equal(state.getChangedMovementsCount(), 1, 'all hard movements are on by the switch');
  const hard = MOVEMENTS_DB.find((m) => m.difficulty === 'hard');
  state.excludedMovements.add(hard.id);
  assert.equal(state.getChangedMovementsCount(), 2);
});

test('a change saves, redraws and then marks the workout as outdated', () => {
  const changes = [
    [() => control('gear').querySelector('[data-value="full"]').click(), () => chosen('gear')],
    [
      () => control('duration').querySelector('[data-value="short"]').click(),
      () => chosen('duration')
    ],
    [() => pick('format', 'EMOM'), () => rowValue('format')],
    [() => pick('mode', 'algorithmic'), () => rowValue('mode')],
    [() => hardSwitch().click(), () => hardSwitch().getAttribute('aria-checked')]
  ];
  const shown = [];
  for (const [change, read] of changes) {
    log.length = 0;
    change();
    assert.deepEqual(log, ['save', 'draw', 'outdated true']);
    shown.push(read());
  }
  assert.deepEqual(shown, ['full', 'short', 'EMOM', 'Generated', 'true']);
  assert.equal(state.getActiveEquipmentPreset(), 'full');
  assert.equal(state.duration, 'short');
});

test('choosing what is already chosen changes nothing', () => {
  control('gear').querySelector('[data-value="minimal"]').click();
  control('duration').querySelector('[data-value="medium"]').click();
  pick('format', 'ANY');
  pick('mode', 'smart');
  assert.deepEqual(log, []);
});

test('the appearance is set for the app, not for the workout', () => {
  pick('theme', 'light');
  assert.deepEqual(log, ['theme light']);
  assert.equal(rowValue('theme'), 'Light');
});

test('every roll button says Update while the workout is outdated', () => {
  const rollLabels = () =>
    [...document.querySelectorAll('[data-roll-label]')].map((el) => el.textContent);
  assert.ok(document.querySelector('#generateWodBtn [data-roll-label]'));
  assert.ok(document.querySelector('#rerollWodBtn [data-roll-label]'));
  assert.deepEqual([...new Set(rollLabels())], ['Roll']);
  const calls = [];
  markWodOutdated(true, { onOutdated: () => calls.push('hook') });
  assert.deepEqual([...new Set(rollLabels())], ['Update']);
  assert.deepEqual(calls, ['hook']);
  assert.ok(document.getElementById('wodCardContainer').classList.contains('wod-outdated'));
  draw();
  assert.deepEqual([...new Set(rollLabels())], ['Update']);
  markWodOutdated(false);
  draw();
  assert.deepEqual([...new Set(rollLabels())], ['Roll']);
});

test('Update fades in on every roll button, once', (t) => {
  const faded = [];
  t.mock.method(window.Element.prototype, 'animate', function () {
    if (this.matches('[data-roll-label]')) faded.push(this.textContent);
    return { finished: Promise.resolve(), cancel() {} };
  });
  markWodOutdated(true);
  markWodOutdated(true);
  assert.deepEqual(faded, ['Update', 'Update']);
});

test('the equipment page: one page can be reached at a time, and the focus goes along', () => {
  assert.equal(page('equipment').inert, true);
  assert.equal(page('root').inert, false);
  row('equipment').focus();
  row('equipment').click();
  assert.equal(page('root').inert, true);
  assert.equal(page('equipment').inert, false);
  const back = page('equipment').querySelector('[data-setup-back]');
  assert.equal(back.textContent.trim(), 'Setup');
  assert.equal(document.activeElement, back);

  // A redraw, as after every change, stays on the page.
  document
    .querySelector('#equipmentGrid [data-eq-id="barbell"][data-eq-state="available"]')
    .click();
  assert.equal(page('root').inert, true);

  back.click();
  assert.equal(page('equipment').inert, true);
  assert.equal(page('root').inert, false);
  assert.equal(document.activeElement, row('equipment'));
});

test('changing the page leaves a focus outside of it alone', () => {
  const roll = document.getElementById('generateWodBtn');
  showSetupPage('equipment');
  roll.focus();
  showSetupPage('root');
  assert.equal(document.activeElement, roll);
});

test('Movements opens its dialog', () => {
  row('movements').click();
  assert.deepEqual(log, ['open movements']);
});

test('a copied link is confirmed in its row and announced', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const copied = panel.querySelector('[data-setup-copied]');
  const status = document.getElementById('setupLinkStatus');
  assert.ok(copied.classList.contains('hidden'));
  setup.confirmLinkCopied();
  assert.ok(!copied.classList.contains('hidden'));
  assert.equal(copied.textContent.trim(), 'Copied');
  assert.equal(status.getAttribute('role'), 'status');
  assert.match(status.textContent, /Setup link copied/);
  draw();
  assert.ok(!copied.classList.contains('hidden'), 'a redraw keeps it');
  t.mock.timers.tick(3200);
  assert.ok(copied.classList.contains('hidden'));
  assert.equal(status.textContent, '');
});
