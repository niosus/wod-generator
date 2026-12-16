// Modal templates and wiring in a real DOM (happy-dom): benchmark cards and the
// demo modal's connection rows render as text, survive lucide.createIcons()
// between renders, and Escape closes only the top-most modal.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const { CLASSICAL_BENCHMARKS, MOVEMENTS_DB, ProgressionEngine } = await import(
  '../src/core/index.js'
);
const benchmarks = await import('../src/ui/modals/benchmarks-modal.js');
const demo = await import('../src/ui/modals/movement-demo-modal.js');
const { ESCAPE_PRIORITY, registerEscapeClose } = await import('../src/ui/modals/modal-base.js');
const { renderLucideIcons } = await import('../src/ui/lucide-icons.js');

const setBody = (markup) => {
  document.body.innerHTML = markup;
};

test('benchmark cards render their text as text and survive createIcons()', () => {
  setBody('<div id="benchmarksListContainer"></div>');
  const list = document.getElementById('benchmarksListContainer');
  const everyone = () => true;

  benchmarks.renderBenchmarksModal('all', '', everyone);
  assert.equal(list.querySelectorAll('[data-load-benchmark]').length, CLASSICAL_BENCHMARKS.length);
  renderLucideIcons();

  // "&" in a label stays a plain character, not markup.
  const withAmp = CLASSICAL_BENCHMARKS.find((b) => b.items.some((it) => it.label.includes('&')));
  assert.ok(withAmp, 'catalog has a label with "&"');
  benchmarks.renderBenchmarksModal('all', withAmp.title, everyone);
  const card = list.querySelector(`[data-load-benchmark="${withAmp.id}"]`);
  assert.ok(card);
  const ampLabel = withAmp.items.find((it) => it.label.includes('&')).label;
  assert.ok([...card.querySelectorAll('li')].some((li) => li.textContent === `• ${ampLabel}`));
  assert.equal(card.querySelectorAll('svg.lucide-clock').length, 1);
  assert.equal(card.querySelectorAll('svg.lucide-arrow-right').length, 1);
  renderLucideIcons();

  benchmarks.renderBenchmarksModal('all', 'no benchmark has this text', everyone);
  assert.equal(list.querySelectorAll('[data-load-benchmark]').length, 0);
  assert.match(list.textContent, /No classical benchmarks match your current filter\./);

  benchmarks.renderBenchmarksModal('girls', '', everyone);
  const girls = CLASSICAL_BENCHMARKS.filter((b) => b.category.toLowerCase().includes('girl'));
  assert.equal(list.querySelectorAll('[data-load-benchmark]').length, girls.length);
});

test('demo connection rows re-render after createIcons() and switch Use/Inspect', () => {
  setBody(`
    <div id="demoModalProgressionTitle"></div>
    <div id="demoModalProgressionSubtitle"></div>
    <button id="demoToAllProgressionsBtn"></button>
    <div id="demoModalProgressionSteps"><!-- Populated dynamically by JS --></div>
  `);
  const steps = document.getElementById('demoModalProgressionSteps');
  const withLinks = MOVEMENTS_DB.find(
    (m) =>
      ProgressionEngine.getVerticalParents(m.id).length > 0 &&
      ProgressionEngine.getScaleDownChain(m.id).length > 0
  );
  assert.ok(withLinks, 'some movement has both harder and scale-down links');
  const data = {
    currentWod: null,
    equipmentStates: {},
    getBadgeMeta: () => ({ label: 'NORMAL', cls: 'x' })
  };

  demo.renderMovementProgressionInDemo(withLinks, null, data);
  const rows = steps.querySelectorAll('[data-preview-ladder-mov]').length;
  assert.ok(rows > 0);
  assert.equal(steps.querySelectorAll('[data-apply-ladder-mov]').length, 0);
  assert.equal(steps.querySelectorAll('svg.lucide-chevron-right').length, rows);
  renderLucideIcons();

  const wod = { items: [{}] };
  demo.renderMovementProgressionInDemo(withLinks, 0, { ...data, currentWod: wod });
  assert.equal(steps.querySelectorAll('[data-apply-ladder-mov]').length, rows);
  assert.equal(steps.querySelectorAll('svg.lucide-chevron-right').length, 0);

  const standalone = MOVEMENTS_DB.find(
    (m) =>
      ProgressionEngine.getVerticalParents(m.id).length === 0 &&
      ProgressionEngine.getLateralPeers(m.id).length === 0 &&
      ProgressionEngine.getScaleDownChain(m.id).length === 0
  );
  if (standalone) {
    demo.renderMovementProgressionInDemo(standalone, null, data);
    assert.equal(steps.querySelectorAll('[data-preview-ladder-mov]').length, 0);
    assert.match(steps.textContent, /No direct vertical scale-downs/);
  }
});

test('Escape closes only the top-most shown modal', () => {
  setBody(`
    <div id="escTestLow" class="flex"></div>
    <div id="escTestHigh" class="flex"></div>
  `);
  const closed = [];
  registerEscapeClose('escTestLow', ESCAPE_PRIORITY.advanced + 1, () => closed.push('low'));
  registerEscapeClose('escTestHigh', ESCAPE_PRIORITY.timerFocus - 1, () => closed.push('high'));

  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.deepEqual(closed, ['high']);

  document.getElementById('escTestHigh').classList.add('hidden');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
  assert.deepEqual(closed, ['high', 'low']);
});
