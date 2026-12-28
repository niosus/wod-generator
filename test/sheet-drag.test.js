// Dragging a sheet down by its header: when it closes, when it goes back, and
// what must not start a drag. happy-dom has no layout, so sizes are given.
import './setup-globals.js';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

const window = loadIndexHtml();
let wide = false;
window.matchMedia = (query) => ({ matches: wide && query.includes('min-width') });

const { bindSheetDrag, shouldDismiss } = await import('../src/ui/modals/sheet-drag.js');
const { arrangeSheets } = await import('../src/ui/modals/sheet-stack.js');

let modal;
let card;
let handle;
let closed;
let now;

beforeEach(() => {
  if (handle) pointer('pointercancel', handle, 0); // a drag the last test left open
  wide = false;
  closed = 0;
  now = 1000;
  document.body.innerHTML = `
    <dialog data-surface="sheet"><div id="card">
      <div id="handle"><h2>Title</h2><button type="button">Close</button></div>
      <div id="body">Long text</div>
    </div></dialog>`;
  modal = document.querySelector('dialog');
  card = document.getElementById('card');
  handle = document.getElementById('handle');
  Object.defineProperty(card, 'offsetHeight', { value: 600 });
  bindSheetDrag({ modal, card, handle, close: () => (closed += 1) });
});

/** A pointer event `after` ms after the last one, at height `y`. */
function pointer(type, el, y, { after = 16, ...init } = {}) {
  now += after;
  const event = new window.PointerEvent(type, {
    bubbles: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientY: y,
    ...init
  });
  Object.defineProperty(event, 'timeStamp', { value: now });
  el.dispatchEvent(event);
}

/** Move from `from` to `to` in `steps` steps of `stepMs`, wait `rest` ms, and end. */
function drag(el, { from = 0, to, steps = 10, stepMs = 16, rest = 0, end = 'pointerup', ...init }) {
  pointer('pointerdown', el, from, init);
  for (let i = 1; i <= steps; i += 1) {
    pointer('pointermove', el, from + ((to - from) * i) / steps, { after: stepMs, ...init });
  }
  if (end) pointer(end, el, to, { after: rest, ...init });
}

test('a long or a fast drag down closes, a short slow one does not', () => {
  assert.equal(shouldDismiss({ dy: 200, height: 600, velocity: 0 }), true);
  assert.equal(shouldDismiss({ dy: 60, height: 600, velocity: 0.8 }), true);
  assert.equal(shouldDismiss({ dy: 60, height: 600, velocity: 0.1 }), false);
  assert.equal(shouldDismiss({ dy: 20, height: 600, velocity: 0.8 }), false);
  assert.equal(shouldDismiss({ dy: -40, height: 600, velocity: -2 }), false);
});

test('the sheet follows the finger down, but not up', () => {
  drag(handle, { from: 100, to: 206, end: null });
  assert.equal(card.style.transform, 'translateY(100px)'); // less the 6px that start a drag
  pointer('pointermove', handle, 20);
  assert.equal(card.style.transform, 'translateY(0px)');
});

test('letting go far down closes, and leaves the sheet there for the close to go on from', () => {
  drag(handle, { to: 300, stepMs: 100, rest: 500 });
  assert.equal(closed, 1);
  assert.equal(card.style.transform, 'translateY(294px)');
});

test('what of the sheet is below the window does not count', () => {
  const rect = () => ({
    bottom: window.innerHeight + 120 + (parseFloat(card.style.transform.slice(11)) || 0)
  });
  card.getBoundingClientRect = rect;
  drag(handle, { to: 156, stepMs: 100, rest: 500 }); // 150px of the 480px that are seen
  assert.equal(closed, 0);
  drag(handle, { to: 176, stepMs: 100, rest: 500 });
  assert.equal(closed, 1);
});

test('a flick closes, the same distance with a rest before letting go does not', () => {
  drag(handle, { to: 80, steps: 5 });
  assert.equal(closed, 1);
  card.style.transform = '';
  drag(handle, { to: 80, steps: 5, rest: 300 });
  assert.equal(closed, 1);
  assert.equal(card.style.transform, '');
});

test('a cancelled drag puts the sheet back and keeps it open', () => {
  drag(handle, { from: 0, to: 300, end: 'pointercancel' });
  assert.equal(closed, 0);
  assert.equal(card.style.transform, '');
});

test('a press that hardly moves, or one on a button, is not a drag', () => {
  drag(handle, { to: 5, end: null });
  assert.equal(card.style.transform, '');
  pointer('pointerup', handle, 5);
  drag(handle.querySelector('button'), { to: 300, end: null });
  assert.equal(card.style.transform, '');
});

test('the content does not drag the sheet, and neither does a second finger', () => {
  drag(document.getElementById('body'), { to: 300 });
  assert.equal(card.style.transform, '');
  drag(handle, { to: 106, end: null });
  pointer('pointermove', handle, 500, { pointerId: 2, isPrimary: false });
  assert.equal(card.style.transform, 'translateY(100px)');
  assert.equal(closed, 0);
});

test('a centered dialog on a wide screen cannot be dragged', () => {
  wide = true;
  drag(handle, { to: 300 });
  assert.equal(card.style.transform, '');
  assert.equal(closed, 0);
});

test('a drag ends when the sheet is closed another way or the mouse was let go elsewhere', () => {
  drag(handle, { to: 106, end: null });
  modal._isClosing = true; // Escape, for example
  pointer('pointermove', handle, 300);
  assert.equal(card.style.transform, 'translateY(100px)');
  modal._isClosing = false;
  card.style.transform = '';

  drag(handle, { to: 106, end: null, pointerType: 'mouse', buttons: 1 });
  pointer('pointermove', handle, 300, { pointerType: 'mouse', buttons: 0 });
  assert.equal(card.style.transform, '');
  assert.equal(closed, 0);
});

test('the sheet below comes forward with the finger, and goes back when it is let go', () => {
  const lower = document.createElement('dialog');
  lower.dataset.surface = 'sheet';
  lower.innerHTML = '<div class="surface"></div>';
  const [lowerCard] = lower.children;
  card.className = 'surface';
  document.body.prepend(lower);
  arrangeSheets([lower, modal]);
  const back = () => Number(lowerCard.style.getPropertyValue('--back'));
  assert.equal(back(), 1);
  // Half of it is seen.
  card.getBoundingClientRect = () => ({
    bottom: window.innerHeight + 300 + (parseFloat(card.style.transform.slice(11)) || 0)
  });

  drag(handle, { to: 156, stepMs: 100, end: null });
  assert.ok(back() > 0.4 && back() < 0.6);
  assert.ok(lowerCard.hasAttribute('data-still'), 'it is there at once');
  pointer('pointercancel', handle, 156);
  assert.equal(back(), 1);
  assert.equal(lowerCard.hasAttribute('data-still'), false, 'and moves back');

  arrangeSheets([]);
  assert.equal(lowerCard.hasAttribute('data-back'), false);
});
