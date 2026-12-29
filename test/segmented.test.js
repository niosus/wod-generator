// The sliding segmented control: where its thumb sits, what it tells screen
// readers, and how a finger or mouse drags it.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();

const { render } = await import('lit-html');
const { segmented, bindSegmented } = await import('../src/ui/segmented.js');

const OPTIONS = [
  { value: 'a', label: 'A', attrs: { class: 'choice', 'data-choice': 'a' } },
  { value: 'optional', label: 'Opt', fullLabel: 'Optional', tone: 'optional' },
  { value: 'c', label: 'C', tone: 'off' }
];

bindSegmented(document.body);

let host;
let root;
let clicks;

/** Draw the control; with `fresh`, in a new place on the page. */
function draw(props = {}, { fresh = false } = {}) {
  if (fresh || !host?.isConnected) {
    host = document.body.appendChild(document.createElement('div'));
    clicks = [];
    host.addEventListener('click', (e) => {
      const hit = e.target.closest('button');
      if (hit) clicks.push(hit.dataset.value);
    });
  }
  render(segmented({ name: 'test', label: 'Test', value: 'a', options: OPTIONS, ...props }), host);
  root = host.querySelector('[data-segmented="test"]');
  // happy-dom lays nothing out: three columns, 100px each.
  root.querySelectorAll('button').forEach((b, i) => {
    b.getBoundingClientRect = () => ({ left: i * 100, width: 100, right: i * 100 + 100, top: 0 });
  });
}
const button = (value) => root.querySelector(`[data-value="${value}"]`);
const thumb = () => root.querySelector('.segmented-thumb');
const index = () => root.style.getPropertyValue('--index');
const centerOf = (el) => {
  const box = el.getBoundingClientRect();
  return box.left + box.width / 2;
};

/** A pointer event over the middle of `el`, or at `x`; `init` changes the rest. */
function pointer(type, el, { x = centerOf(el), y = 10, ...init } = {}) {
  el.dispatchEvent(
    new window.PointerEvent(`pointer${type}`, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      clientX: x,
      clientY: y,
      ...init
    })
  );
}

/** The click the browser itself sends after a mouse or finger lifts. */
const browserClick = (el) =>
  el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

test('the thumb sits under the chosen option, and is hidden when none is', () => {
  draw({ value: 'optional' }, { fresh: true });
  assert.equal(index(), '1');
  assert.equal(root.style.getPropertyValue('--count'), '3');
  assert.equal(thumb().hidden, false);
  draw({ value: 'custom' });
  assert.equal(thumb().hidden, true);
  assert.equal(root.querySelectorAll('[aria-checked="true"]').length, 0);
});

test('a new choice moves the same thumb, so it slides instead of jumping', () => {
  draw({ value: 'a' }, { fresh: true });
  const before = thumb();
  draw({ value: 'c' });
  assert.ok(thumb() === before, 'not a new element');
  assert.equal(index(), '2');
  assert.equal(root.dataset.tone, 'off');
  draw({ value: 'a' });
  assert.equal(root.hasAttribute('data-tone'), false);
});

test('it is a radio group with one checked radio', () => {
  draw({}, { fresh: true });
  assert.equal(root.getAttribute('role'), 'radiogroup');
  assert.equal(root.getAttribute('aria-label'), 'Test');
  assert.equal(button('a').getAttribute('role'), 'radio');
  assert.equal(button('a').getAttribute('aria-checked'), 'true');
  assert.equal(button('c').getAttribute('aria-checked'), 'false');
  assert.equal(button('a').type, 'button');
});

const inTabOrder = () =>
  [...root.querySelectorAll('button')].filter((b) => b.tabIndex === 0).map((b) => b.dataset.value);

test('Tab stops once: at the choice, or at the first option without one', () => {
  draw({ value: 'optional' }, { fresh: true });
  assert.deepEqual(inTabOrder(), ['optional']);
  draw({ value: 'c' });
  assert.deepEqual(inTabOrder(), ['c']);
  draw({ value: 'custom' });
  assert.deepEqual(inTabOrder(), ['a']);
});

/** Press `key` on what has the focus. Returns whether the browser's own answer is left to it. */
const press = (key, init = {}) =>
  document.activeElement.dispatchEvent(
    new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  );

test('arrow keys move the choice and the focus, and go round', () => {
  draw({}, { fresh: true });
  host.addEventListener('click', (e) => draw({ value: e.target.closest('button').dataset.value }));
  button('a').focus();
  for (const [key, value] of [
    ['ArrowRight', 'optional'],
    ['ArrowDown', 'c'],
    ['ArrowRight', 'a'],
    ['ArrowLeft', 'c'],
    ['ArrowUp', 'optional']
  ]) {
    assert.equal(press(key), false, 'the page does not scroll');
    assert.equal(document.activeElement.dataset.value, value);
    assert.equal(button(value).getAttribute('aria-checked'), 'true');
  }
  assert.deepEqual(clicks, ['optional', 'c', 'a', 'c', 'optional']);
});

test('other keys, and arrows of a shortcut, are left to the browser', () => {
  draw({}, { fresh: true });
  button('a').focus();
  assert.equal(press('Tab'), true);
  assert.equal(press('a'), true);
  assert.equal(press('ArrowLeft', { altKey: true }), true);
  assert.equal(press('ArrowRight', { metaKey: true }), true);
  assert.deepEqual(clicks, []);
});

test('options carry their extra attributes, and Opt is read out as Optional', () => {
  draw({}, { fresh: true });
  assert.ok(button('a').classList.contains('choice'));
  assert.ok(button('a').classList.contains('segmented-option'));
  assert.equal(button('a').dataset.choice, 'a');
  assert.equal(button('optional').textContent.trim(), 'Opt');
  assert.equal(button('optional').getAttribute('aria-label'), 'Optional');
  assert.equal(button('c').hasAttribute('aria-label'), false);
});

test('a disabled control has disabled buttons and cannot be dragged', () => {
  draw({ disabled: true }, { fresh: true });
  assert.ok([...root.querySelectorAll('button')].every((b) => b.disabled));
  pointer('down', button('a'));
  pointer('move', button('c'));
  assert.equal(root.hasAttribute('data-dragging'), false);
  pointer('up', button('c'));
  assert.deepEqual(clicks, []);
});

test('dragging from one option to another clicks the last one once', () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('optional'));
  pointer('move', button('c'));
  pointer('up', button('c'));
  assert.deepEqual(clicks, ['c']);
});

test('the thumb follows the finger, also across a re-render', () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('a'), { x: 100 });
  assert.equal(root.style.getPropertyValue('--drag'), '0.5');
  draw({ value: 'optional' });
  pointer('move', button('a'), { x: 900 });
  assert.equal(root.style.getPropertyValue('--drag'), '2', 'it stops at the last option');
  assert.ok(button('c').hasAttribute('data-over'));
  assert.equal(root.dataset.dragTone, 'off');
  assert.equal(root.querySelectorAll('[data-over]').length, 1);
  pointer('up', button('a'), { x: 900 });
  assert.equal(root.style.getPropertyValue('--drag'), '');
  assert.equal(root.hasAttribute('data-dragging'), false);
  assert.equal(root.hasAttribute('data-drag-tone'), false);
  assert.equal(root.querySelectorAll('[data-over]').length, 0);
  assert.deepEqual(clicks, ['c']);
});

test('a drag that ends on the chosen option clicks nothing', () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('c'));
  pointer('up', button('a'));
  browserClick(button('a'));
  assert.deepEqual(clicks, []);
});

test('a cancelled drag, such as a page scroll, clicks nothing', () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('optional'));
  pointer('cancel', button('optional'));
  assert.deepEqual(clicks, []);
  assert.equal(root.hasAttribute('data-dragging'), false);
  assert.equal(root.style.getPropertyValue('--drag'), '');
  pointer('move', button('c'));
  assert.equal(root.hasAttribute('data-dragging'), false, 'the gesture is over');
});

test('less than 6px, or more down than sideways, is not a drag', () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('a'), { x: 55 });
  assert.equal(root.hasAttribute('data-dragging'), false);
  pointer('move', button('a'), { x: 60, y: 80 });
  assert.equal(root.hasAttribute('data-dragging'), false);
  pointer('up', button('a'));
  browserClick(button('a'));
  assert.deepEqual(clicks, ['a'], 'a tap is left to the browser');
});

test("the browser's own click after a drag is dropped, later clicks are not", () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('c'));
  pointer('up', button('c'));
  browserClick(button('a'));
  assert.deepEqual(clicks, ['c']);
  browserClick(button('optional'));
  assert.deepEqual(clicks, ['c', 'optional']);
});

test('after a drag, a keyboard or script click still counts', () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('c'));
  pointer('up', button('c'));
  button('optional').click();
  assert.deepEqual(clicks, ['c', 'optional']);
});

test('a second finger on the page leaves the drag alone', () => {
  draw({}, { fresh: true });
  pointer('down', button('a'));
  pointer('move', button('optional'));
  pointer('down', document.body, { x: 0, pointerId: 2, isPrimary: false });
  pointer('move', button('c'));
  pointer('up', button('c'));
  assert.deepEqual(clicks, ['c']);
});

test('a mouse moving with no button held ends the drag without a click', () => {
  const mouse = { pointerType: 'mouse', buttons: 1 };
  draw({}, { fresh: true });
  pointer('down', button('a'), mouse);
  pointer('move', button('optional'), mouse);
  assert.equal(root.hasAttribute('data-dragging'), true);
  // The release never arrived: a context menu or another app took it.
  pointer('move', button('c'), { ...mouse, buttons: 0 });
  assert.equal(root.hasAttribute('data-dragging'), false);
  assert.equal(root.style.getPropertyValue('--drag'), '');
  pointer('up', button('c'), mouse);
  assert.deepEqual(clicks, []);
});

test('with long words the control can put its options below each other', () => {
  const words = (...labels) => labels.map((label) => ({ value: label, label }));
  const long = (options) => {
    draw({ options, value: options[0].value }, { fresh: true });
    return root.dataset.long;
  };
  assert.equal(long(words('Bodyweight', 'Minimal', 'Full gym')), '3');
  assert.equal(long(words('Cards', 'Intensity')), '2');
  assert.equal(long(words('10 min', '15 min', '25+ min')), undefined);
  assert.equal(long(words('Have', 'Opt', 'Off')), undefined);
});

test('options below each other are tapped, not dragged', () => {
  draw({}, { fresh: true });
  root.querySelectorAll('button').forEach((b, i) => {
    b.getBoundingClientRect = () => ({ left: 0, width: 300, right: 300, top: i * 50, height: 50 });
  });
  pointer('down', button('a'), { x: 150 });
  pointer('move', document.body, { x: 20 });
  assert.equal(root.hasAttribute('data-dragging'), false);
  pointer('up', document.body, { x: 20 });
  assert.deepEqual(clicks, []);
});
