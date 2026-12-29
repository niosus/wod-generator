// Modal templates and wiring in a real DOM (happy-dom): benchmark cards and the
// demo modal's connection rows render as text, survive lucide.createIcons()
// between renders, Escape closes only the top-most modal, and a sheet gives the
// page back as soon as it starts to close.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;
globalThis.HTMLDialogElement = window.HTMLDialogElement;
let wide = false;
window.matchMedia = (query) => ({ matches: wide && query.includes('min-width') });

const { CLASSICAL_BENCHMARKS, MOVEMENTS_DB, ProgressionEngine } = await import(
  '../src/core/index.js'
);
const benchmarks = await import('../src/ui/modals/benchmarks-modal.js');
const demo = await import('../src/ui/modals/movement-demo-modal.js');
const {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  getActiveModalCount,
  isModalShown,
  openModalEl,
  registerEscapeClose
} = await import('../src/ui/modals/modal-base.js');
const { BiomechanicalStickAnimator } = await import('../src/animator/animator.js');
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
  assert.ok([...card.querySelectorAll('li')].some((li) => li.textContent === ampLabel));
  assert.equal(card.querySelectorAll('svg.lucide-chevron-right').length, 1);
  renderLucideIcons();

  benchmarks.renderBenchmarksModal('all', 'no benchmark has this text', everyone);
  assert.equal(list.querySelectorAll('[data-load-benchmark]').length, 0);
  assert.match(list.textContent, /No benchmarks match\./);

  benchmarks.renderBenchmarksModal('girls', '', everyone);
  const girls = CLASSICAL_BENCHMARKS.filter((b) => b.category.toLowerCase().includes('girl'));
  assert.equal(list.querySelectorAll('[data-load-benchmark]').length, girls.length);
});

test('demo connection rows re-render after createIcons() and switch between Use and a chevron', () => {
  setBody(`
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
    equipmentStates: {}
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
    assert.match(steps.textContent, /No other versions/);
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

test('of open dialogs Escape closes the one on top, in whatever order they came', () => {
  setBody(`
    <dialog id="escDialogA" class="hidden" data-surface="full"><div class="surface"></div></dialog>
    <dialog id="escDialogB" class="hidden" data-surface="sheet"><div class="surface"></div></dialog>
  `);
  const [a, b] = document.querySelectorAll('dialog');
  const closed = [];
  for (const [modal, priority] of [
    [a, ESCAPE_PRIORITY.timerFocus],
    [b, ESCAPE_PRIORITY.setup]
  ]) {
    registerEscapeClose(modal.id, priority, () => {
      closed.push(modal.id);
      closeModalEl(modal, modal.firstElementChild);
    });
  }
  const pressEscape = () =>
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  for (const order of [
    [a, b],
    [b, a]
  ]) {
    closed.length = 0;
    for (const modal of order) openModalEl(modal, modal.firstElementChild);
    pressEscape();
    pressEscape();
    assert.deepEqual(closed, [order[1].id, order[0].id]);
  }
});

// ---------------------------------------------------------------------------
// Sheets and dialogs (data-surface), with a fake Element.prototype.animate
// ---------------------------------------------------------------------------

/** Record animations; `finishAll()` ends the running ones. */
function fakeAnimations(t) {
  const calls = [];
  window.Element.prototype.animate = function animate(keyframes, options) {
    let settle;
    const finished = new Promise((resolve, reject) => {
      settle = { resolve, reject };
    });
    calls.push({ el: this, keyframes, options, finish: settle.resolve });
    return { finished, cancel: () => settle.reject(new Error('AbortError')) };
  };
  t.after(() => delete window.Element.prototype.animate);
  const settled = () => new Promise((resolve) => setImmediate(resolve));
  return {
    of: (el) => calls.filter((c) => c.el === el),
    async finishAll() {
      for (const call of calls) call.finish();
      await settled();
    },
    settled
  };
}

function setUpSurface(surface = 'sheet') {
  setBody(`
    <dialog id="surface" class="hidden" data-surface="${surface}" tabindex="-1">
      <div id="surfaceCard"></div>
    </dialog>`);
  const modal = document.getElementById('surface');
  const card = document.getElementById('surfaceCard');
  Object.defineProperty(modal, 'clientHeight', { value: 800 });
  Object.defineProperty(card, 'offsetTop', { value: 200 });
  return { modal, card };
}

test('a sheet slides up over its whole height, a dialog barely moves', async (t) => {
  const animations = fakeAnimations(t);
  for (const [surface, isWide, start, ms, onWide] of [
    ['sheet', false, 'translateY(600px)', 400],
    ['full', false, 'translateY(600px)', 400],
    ['sheet', true, 'translateY(6px) scale(0.985)', 300],
    ['full', true, 'translateY(6px) scale(0.985)', 300],
    ['dialog', false, 'translateY(6px) scale(0.985)', 300],
    ['full', true, 'translateY(600px)', 400, 'full']
  ]) {
    wide = isWide;
    const { modal, card } = setUpSurface(surface);
    if (onWide) modal.dataset.wide = onWide;
    openModalEl(modal, card);
    const [{ keyframes, options }] = animations.of(card);
    assert.equal(keyframes[0].transform, start, `${surface}, wide: ${isWide}`);
    assert.equal(keyframes[1].transform, 'none');
    assert.equal(options.duration, ms);
    closeModalEl(modal, card);
    await animations.finishAll();
  }
  wide = false;
});

test('the figures of the page move again as soon as a sheet closes', async (t) => {
  const animations = fakeAnimations(t);
  const { modal, card } = setUpSurface();
  openModalEl(modal, card);
  assert.equal(BiomechanicalStickAnimator._getTopActiveRoot() === modal, true);
  closeModalEl(modal, card);
  assert.equal(BiomechanicalStickAnimator._getTopActiveRoot() === null, true);
  await animations.finishAll();
});

test('a card is marked while it moves, and not when it is there', async (t) => {
  const animations = fakeAnimations(t);
  const { modal, card } = setUpSurface('full');
  openModalEl(modal, card);
  assert.equal(card.dataset.moving, '');
  closeModalEl(modal, card);
  openModalEl(modal, card);
  await animations.settled();
  assert.equal(card.dataset.moving, '', 'the first way in has ended, the last has not');
  await animations.finishAll();
  assert.equal(card.dataset.moving, undefined);
  closeModalEl(modal, card);
  await animations.finishAll();
});

test('a closing sheet gives the page back at once and is hidden when it is out', async (t) => {
  const animations = fakeAnimations(t);
  const { modal, card } = setUpSurface();
  let afterClose = 0;
  openModalEl(modal, card);
  assert.equal(modal.open, true);
  assert.equal(getActiveModalCount(), 1);

  closeModalEl(modal, card, () => (afterClose += 1));
  assert.equal(isModalShown(modal), false);
  assert.equal(modal.open, false, 'the page is no longer inert');
  assert.equal(getActiveModalCount(), 0, 'and scrolls');
  assert.equal(modal.classList.contains('hidden'), false, 'but it is still sliding out');
  assert.equal(modal.inert, true);
  assert.equal(afterClose, 0);

  await animations.finishAll();
  assert.equal(modal.classList.contains('hidden'), true);
  assert.equal(modal.inert, false);
  assert.equal(afterClose, 1);
});

test('a sheet reopened while it closes stays open', async (t) => {
  const animations = fakeAnimations(t);
  const { modal, card } = setUpSurface();
  let afterClose = 0;
  openModalEl(modal, card);
  closeModalEl(modal, card, () => (afterClose += 1));
  card.style.transform = 'translateY(240px)'; // stands for how far it got
  openModalEl(modal, card);
  assert.equal(animations.of(card).at(-1).keyframes[0].transform, 'translateY(240px)');
  assert.equal(card.style.transform, '');

  await animations.finishAll();
  assert.equal(isModalShown(modal), true);
  assert.equal(modal.open, true);
  assert.equal(modal.inert, false);
  assert.equal(afterClose, 0);
  assert.equal(getActiveModalCount(), 1);
  closeModalEl(modal, card);
  await animations.finishAll();
  assert.equal(getActiveModalCount(), 0);
});

test('closing after a drag goes on from where the finger let go', async (t) => {
  const animations = fakeAnimations(t);
  const { modal, card } = setUpSurface();
  openModalEl(modal, card);
  await animations.finishAll();
  card.style.transform = 'translateY(120px)';
  closeModalEl(modal, card);
  const { keyframes } = animations.of(card).at(-1);
  assert.equal(keyframes[0].transform, 'translateY(120px)');
  assert.equal(keyframes[1].transform, 'translateY(600px)');
  assert.equal(card.style.transform, '');
  await animations.finishAll();
});

test("the iPhone app's own modals keep their classes and timing", async (t) => {
  const animations = fakeAnimations(t);
  setBody('<div id="wrLogModal" class="hidden"><div id="wrLogModalCard"></div></div>');
  const modal = document.getElementById('wrLogModal');
  const card = document.getElementById('wrLogModalCard');
  let afterClose = 0;
  openModalEl(modal, card);
  assert.deepEqual([...modal.classList], ['flex', 'backdrop-fade-in']);
  assert.deepEqual([...card.classList], ['modal-open-anim']);
  closeModalEl(modal, card, () => (afterClose += 1));
  assert.deepEqual([...modal.classList], ['flex', 'backdrop-fade-out']);
  assert.deepEqual([...card.classList], ['modal-fade-out']);
  assert.equal(getActiveModalCount(), 1);
  await new Promise((resolve) => setTimeout(resolve, 260));
  assert.deepEqual([...modal.classList], ['hidden']);
  assert.deepEqual([...card.classList], []);
  assert.equal(afterClose, 1);
  assert.equal(getActiveModalCount(), 0);
  assert.equal(animations.of(modal).length + animations.of(card).length, 0);

  // Reopened during the close, the page is still released once at the end.
  openModalEl(modal, card);
  closeModalEl(modal, card);
  openModalEl(modal, card);
  assert.equal(getActiveModalCount(), 1);
  closeModalEl(modal, card);
  await new Promise((resolve) => setTimeout(resolve, 260));
  assert.equal(getActiveModalCount(), 0);
});

test('only a press that begins on the backdrop closes', () => {
  const { modal, card } = setUpSurface();
  let closed = 0;
  bindBackdropClose('surface', () => (closed += 1));
  const send = (type, el) => el.dispatchEvent(new window.MouseEvent(type, { bubbles: true }));
  // Pressed on the sheet and let go outside: the click goes to the backdrop.
  send('pointerdown', card);
  send('click', modal);
  assert.equal(closed, 0);
  send('pointerdown', modal);
  send('click', modal);
  assert.equal(closed, 1);
  send('pointerdown', card);
  send('click', card);
  assert.equal(closed, 1);
});
