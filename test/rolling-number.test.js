// Rolling numbers, with a fake Element.prototype.animate that records calls.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

let reduced = false;
window.matchMedia = (query) => ({ matches: reduced && query.includes('reduced-motion') });

let calls = [];
window.Element.prototype.animate = function (keyframes, options) {
  const call = { el: this, keyframes, options };
  const finished = new Promise((resolve) => {
    call.finish = resolve;
  });
  call.cancel = call.finish;
  calls.push(call);
  return { finished, cancel: call.cancel };
};
const finishAnimations = async () => {
  for (const call of calls) call.finish();
  await new Promise((resolve) => setImmediate(resolve));
};

const { html, render } = await import('lit-html');
const { MS } = await import('../src/ui/motion.js');
const { digitCells, setRollingText, rolling } = await import('../src/ui/rolling-number.js');

let el;
beforeEach(() => {
  calls = [];
  reduced = false;
  el = document.createElement('b');
  document.body.replaceChildren(el);
});

// The new digit is real text; the old one is drawn over it, only for the eyes.
const arriving = () => calls.filter((c) => c.el.className === 'roll-new');
const leaving = () => calls.filter((c) => c.el.className === 'roll-old');
const widths = () => calls.filter((c) => 'width' in c.keyframes[0]);
const cells = () => [...el.querySelectorAll('.roll-cell')];
// happy-dom does not run animations: inline styles stand for where one is now.
const at = (node, y, opacity) => {
  Object.assign(node.style, { transform: `translateY(${y}px)`, opacity });
  return { transform: `translateY(${y}px)`, opacity };
};

test('only the digits that change move', () => {
  assert.deepEqual(digitCells('12 per side', '13 per side'), [
    { text: '1' },
    { from: '2', to: '3', dir: 1 },
    { text: ' per side' }
  ]);
  assert.deepEqual(digitCells('9', '10'), [
    { from: '', to: '1', dir: 1 },
    { from: '9', to: '0', dir: 1 }
  ]);
  assert.deepEqual(digitCells('10', '8'), [
    { from: '1', to: '', dir: -1 },
    { from: '0', to: '8', dir: -1 }
  ]);
  assert.deepEqual(digitCells('21-15-9', '15-12-9'), [
    { from: '2', to: '1', dir: -1 },
    { from: '1', to: '5', dir: -1 },
    { text: '-1' },
    { from: '5', to: '2', dir: -1 },
    { text: '-9' }
  ]);
  assert.equal(digitCells('10 cal', '10 m'), null);
});

test('the element says the new number at once and ends as plain text', async () => {
  setRollingText(el, '12 per side', { animate: false });
  setRollingText(el, '13 per side');
  assert.equal(el.textContent, '13 per side');
  assert.equal(arriving().length, 1);
  assert.equal(leaving().length, 1);
  assert.equal(arriving()[0].options.duration, MS.move);
  const [{ dataset }] = el.querySelectorAll('[data-from]');
  assert.equal(dataset.from, '2');
  await finishAnimations();
  assert.equal(el.childNodes.length, 1);
  assert.equal(el.textContent, '13 per side');
});

test('a higher number rolls up and a lower one down, the digits cross-fading', async () => {
  setRollingText(el, '12', { animate: false });
  setRollingText(el, '13');
  assert.deepEqual(leaving()[0].keyframes, [
    { transform: 'none', opacity: '1' },
    { transform: 'translateY(-90%)', opacity: '0' }
  ]);
  assert.deepEqual(arriving()[0].keyframes, [
    { transform: 'translateY(90%)', opacity: '0' },
    { transform: 'none', opacity: '1' }
  ]);
  // The old digit is not part of the text, also not for screen readers.
  assert.equal(leaving()[0].el.textContent, '');
  assert.equal(leaving()[0].el.getAttribute('aria-hidden'), 'true');
  await finishAnimations();
  calls = [];
  setRollingText(el, '11');
  assert.equal(leaving()[0].keyframes[1].transform, 'translateY(90%)');
  assert.equal(arriving()[0].keyframes[0].transform, 'translateY(-90%)');
});

test('a digit that changes again continues from where it is', () => {
  setRollingText(el, '12', { animate: false });
  setRollingText(el, '13');
  at(leaving()[0].el, -7, '0.2');
  const here = at(arriving()[0].el, 3, '0.8');
  calls = [];
  setRollingText(el, '14');
  assert.equal(leaving()[0].el.dataset.from, '3');
  assert.deepEqual(leaving()[0].keyframes[0], here);
  assert.equal(arriving()[0].el.textContent, '4');
});

test('a roll turned back brings both digits back from where they are', () => {
  setRollingText(el, '12', { animate: false });
  setRollingText(el, '13');
  const two = at(leaving()[0].el, -7, '0.2');
  const three = at(arriving()[0].el, 3, '0.8');
  calls = [];
  setRollingText(el, '12');
  assert.deepEqual(arriving()[0].keyframes[0], two);
  assert.deepEqual(leaving()[0].keyframes[0], three);
});

test('a digit still rolling carries on when another one changes', () => {
  setRollingText(el, '12', { animate: false });
  setRollingText(el, '13');
  const two = at(leaving()[0].el, -7, '0.2');
  const three = at(arriving()[0].el, 3, '0.8');
  calls = [];
  setRollingText(el, '23');
  assert.equal(cells().length, 2);
  const units = cells()[1];
  const of = (list) => list.find((c) => units.contains(c.el));
  assert.deepEqual(of(leaving()).keyframes[0], two);
  assert.deepEqual(of(arriving()).keyframes[0], three);
});

test('a cell that is opening or closing carries on from its width', () => {
  setRollingText(el, '9', { animate: false });
  setRollingText(el, '10');
  cells()[0].style.width = '4px';
  calls = [];
  setRollingText(el, '11');
  assert.equal(widths()[0].el, cells()[0]);
  assert.equal(widths()[0].keyframes[0].width, '4px');

  setRollingText(el, '9', { animate: false });
  setRollingText(el, '10', { animate: false });
  setRollingText(el, '9');
  cells()[0].style.width = '3px';
  calls = [];
  // The tens place is in neither number, but it is still closing.
  setRollingText(el, '8');
  assert.equal(el.textContent, '8');
  assert.equal(cells().length, 2);
  assert.deepEqual(
    widths()[0].keyframes.map((k) => k.width),
    ['3px', '0px']
  );
});

test('an added or removed digit also opens or closes its cell', () => {
  setRollingText(el, '9 reps', { animate: false });
  setRollingText(el, '10 reps');
  assert.equal(widths().length, 1);
  assert.equal(widths()[0].keyframes[0].width, '0px');
  calls = [];
  setRollingText(el, '8 reps');
  assert.equal(el.textContent, '8 reps');
  assert.equal(widths().length, 1);
  assert.equal(widths()[0].keyframes[1].width, '0px');
});

test('a change during a roll ends on the last value', async () => {
  setRollingText(el, '12', { animate: false });
  setRollingText(el, '13');
  const first = calls.length;
  setRollingText(el, '20');
  // The first roll ending late must not touch the second one.
  for (const call of calls.slice(0, first)) call.finish();
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(el.querySelector('[data-from]'));
  await finishAnimations();
  assert.equal(el.textContent, '20');
  assert.equal(el.childNodes.length, 1);
});

test('the words next to a rolling digit stay one string', () => {
  setRollingText(el, '12 per side', { animate: false });
  setRollingText(el, '13 per side');
  // WebKit sets several text nodes side by side up to a pixel off from one.
  assert.equal(el.childNodes.length, 2);
  assert.equal(el.lastChild.textContent, ' per side');
});

test('the same text again neither restarts nor cuts off a roll', () => {
  setRollingText(el, '12', { animate: false });
  setRollingText(el, '13');
  const nodes = [...el.childNodes];
  const count = calls.length;
  setRollingText(el, '13');
  setRollingText(el, '13', { animate: false });
  assert.equal(calls.length, count);
  assert.deepEqual([...el.childNodes], nodes);
});

test('other words change at once, with a fade', () => {
  setRollingText(el, '10 cal', { animate: false });
  setRollingText(el, '10 m');
  assert.equal(el.textContent, '10 m');
  assert.equal(el.childNodes.length, 1);
  assert.deepEqual(
    calls.map((c) => Object.keys(c.keyframes[0])),
    [['opacity']]
  );
});

test('with reduced motion the text just changes', () => {
  setRollingText(el, '12', { animate: false });
  reduced = true;
  setRollingText(el, '13');
  assert.equal(el.textContent, '13');
  assert.equal(el.childNodes.length, 1);
  assert.equal(calls.length, 0);
});

test('digits have equal widths at all times', () => {
  setRollingText(el, '12', { animate: false });
  assert.ok(el.classList.contains('rolling-number'));
});

test('a word with a moving digit cannot wrap in the middle', () => {
  setRollingText(el, '21-15-9 reps', { animate: false });
  setRollingText(el, '15-12-9 reps');
  const word = el.querySelector('.roll-word');
  assert.equal(word.textContent, '15-12-9');
  assert.equal(el.textContent, '15-12-9 reps');
});

test('the directive is instant at first and rolls on later renders', async () => {
  const container = document.createElement('div');
  document.body.replaceChildren(container);
  const draw = (reps, note) => render(html`<i>${note}</i><b ${rolling(reps)}></b>`, container);
  draw('12 reps', 'a');
  const b = container.querySelector('b');
  assert.equal(b.textContent, '12 reps');
  assert.equal(calls.length, 0);
  draw('13 reps', 'a');
  assert.equal(b.textContent, '13 reps');
  const count = calls.length;
  assert.ok(count > 0);
  draw('13 reps', 'b');
  assert.equal(calls.length, count);
  await finishAnimations();
  draw('14 reps', 'b');
  assert.equal(container.querySelector('b'), b);
  assert.equal(b.textContent, '14 reps');
});
