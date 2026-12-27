// The progression graph rendered into a real DOM (happy-dom): it survives
// re-renders and remounts, its movement nodes are keyboard buttons with names,
// and Enter or Space opens a movement like a tap does.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;
globalThis.requestAnimationFrame ??= (cb) => setTimeout(cb, 0);

const { nothing } = await import('lit-html');
const { MOVEMENTS_DB } = await import('../src/data/index.js');
const { ProgressionGraphView } = await import('../src/ui/progression-graph/graph-view.js');
const { STACK_TREES } = await import('../src/ui/progression-graph/trees.js');
const { renderOwned } = await import('../src/ui/render-owned.js');
const { renderLucideIcons } = await import('../src/ui/lucide-icons.js');

const movName = (id) => MOVEMENTS_DB.find((m) => m.id === id)?.name;

function mountGraph(options = {}) {
  document.body.innerHTML = '<div id="scaleLaddersContainer"><p>placeholder</p></div>';
  const container = document.getElementById('scaleLaddersContainer');
  const inspected = [];
  const view = new ProgressionGraphView();
  view.mount(container, {
    onInspectMovement: (id) => inspected.push(id),
    getEquipmentStates: () => ({}),
    ...options
  });
  return { view, container, inspected };
}

const nodes = (container) => [...container.querySelectorAll('[data-graph-node]')];

function assertAccessibleNodes(container) {
  const all = nodes(container);
  assert.ok(all.length > 0, 'graph draws movement nodes');
  for (const el of all) {
    assert.equal(el.getAttribute('role'), 'button');
    assert.equal(el.getAttribute('tabindex'), '0');
    // The visible text must be part of the name, so the name comes from the content.
    assert.equal(el.getAttribute('aria-label'), null);
    assert.ok(
      el.textContent.includes(movName(el.dataset.graphNode)),
      `"${el.textContent}" includes the movement name`
    );
  }
}

test('graph nodes are named keyboard buttons and the viewport has a name', () => {
  const { view, container } = mountGraph();
  assert.equal(container.querySelector('p'), null, 'index.html placeholder is cleared');
  assert.match(
    container.querySelector('#graphViewport').getAttribute('aria-label'),
    /progression graph/i
  );
  assertAccessibleNodes(container);
  const labels = [];
  for (const tree of STACK_TREES) {
    view.switchTree(tree.id);
    labels.push(...nodes(container).map((el) => el.textContent));
  }
  assert.ok(labels.some((l) => l.includes('scale-down (regression)')));
  assert.ok(labels.some((l) => l.includes('hard progression')));
  view.destroy();
});

test('graph re-renders, switches trees and remounts without losing its DOM', () => {
  const { view, container } = mountGraph();
  renderLucideIcons();
  const pills = container.querySelectorAll('[data-stack-jump]');
  assert.equal(pills.length, STACK_TREES.length);

  view.updateFilter({ patternFilter: 'ALL', searchQuery: '' });
  renderLucideIcons();
  assertAccessibleNodes(container);

  const other = STACK_TREES[1].id;
  view.switchTree(other);
  const firstNode = nodes(container)[0].dataset.graphNode;
  view.selectNode(firstNode, false);
  const selected = container.querySelector(`[data-graph-node="${firstNode}"]`);
  assert.equal(selected.getAttribute('aria-current'), 'true');
  assert.equal(container.querySelectorAll('[aria-current]').length, 1);

  // Search narrows the pills and still renders the tree.
  view.updateFilter({ searchQuery: movName(firstNode) });
  assert.ok(container.querySelectorAll('[data-stack-jump]').length >= 1);
  assertAccessibleNodes(container);

  // Close (as the scale modal does) and mount again: one fresh shell.
  view.destroy();
  renderOwned(nothing, container);
  assert.equal(container.querySelector('#graphViewport'), null);
  view.mount(container, { getEquipmentStates: () => ({}) });
  assert.equal(container.querySelectorAll('#graphViewport').length, 1);
  assertAccessibleNodes(container);
  view.destroy();
});

test('Enter and Space on a node open it like a tap; other keys do nothing', () => {
  const { view, container, inspected } = mountGraph();
  const [first, second] = nodes(container);
  const press = (el, key) => {
    const ev = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    return ev;
  };

  const enter = press(first, 'Enter');
  assert.equal(enter.defaultPrevented, true);
  assert.deepEqual(inspected, [first.dataset.graphNode]);
  assert.equal(first.getAttribute('aria-current'), 'true');

  press(second, ' ');
  press(second, 'a');
  assert.deepEqual(inspected, [first.dataset.graphNode, second.dataset.graphNode]);
  view.destroy();
});
