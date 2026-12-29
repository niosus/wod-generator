// The menu that grows from its button: keyboard use, what closes it, where it
// goes, and that focus comes back to the button.
import './setup-globals.js';
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();

const { closeMenu, openMenu } = await import('../src/ui/menu.js');

const OPTIONS = [
  { value: 'ANY', label: 'Any' },
  { value: 'AMRAP', label: 'AMRAP' },
  { value: 'EMOM', label: 'EMOM' }
];

let anchor;
let picked;
let menuOptions;
let escapeReachedWindow;

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') escapeReachedWindow = true;
});

beforeEach(() => {
  picked = [];
  escapeReachedWindow = false;
  menuOptions = {
    label: 'Format',
    value: 'ANY',
    options: OPTIONS,
    onPick: (value) => picked.push(value)
  };
  anchor = document.body.appendChild(document.createElement('button'));
});

afterEach(() => {
  closeMenu();
  anchor.remove();
});

const menu = () => document.querySelector('[role="menu"]');
const focused = () => document.activeElement.dataset.value;

/** Press a key where the focus is; returns the event. */
function key(name, init = {}) {
  const event = new window.KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init
  });
  document.activeElement.dispatchEvent(event);
  return event;
}

const pressAt = (el) =>
  el.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true }));

test('menu: arrows move, Enter picks, Escape closes only the menu', () => {
  openMenu(anchor, menuOptions);
  assert.equal(focused(), 'ANY'); // the current value
  key('ArrowDown');
  key('Enter');
  assert.deepEqual(picked, ['AMRAP']);
  assert.equal(document.activeElement, anchor);
  openMenu(anchor, menuOptions);
  key('Escape');
  assert.equal(menu(), null);
  assert.equal(escapeReachedWindow, false);
  assert.equal(document.activeElement, anchor);
  assert.deepEqual(picked, ['AMRAP']);
});

test('menu: the arrows wrap, Home and End jump, Space picks', () => {
  openMenu(anchor, { ...menuOptions, value: 'EMOM' });
  assert.equal(focused(), 'EMOM');
  key('ArrowDown');
  assert.equal(focused(), 'ANY');
  key('ArrowUp');
  assert.equal(focused(), 'EMOM');
  key('Home');
  assert.equal(focused(), 'ANY');
  key('End');
  assert.equal(focused(), 'EMOM');
  key(' ');
  assert.deepEqual(picked, ['EMOM']);
});

test('menu: the key that opened it does not pick when it is held down', () => {
  openMenu(anchor, menuOptions);
  key('Enter', { repeat: true });
  assert.deepEqual(picked, []);
  assert.ok(menu());
});

test('menu: Tab closes it and goes on from the button', () => {
  openMenu(anchor, menuOptions);
  const event = key('Tab');
  assert.equal(menu(), null);
  assert.equal(document.activeElement, anchor);
  assert.equal(event.defaultPrevented, false);
});

test('menu: screen readers get its name, its items and the chosen one', () => {
  openMenu(anchor, menuOptions);
  assert.equal(menu().getAttribute('aria-label'), 'Format');
  assert.equal(anchor.getAttribute('aria-expanded'), 'true');
  const items = [...menu().querySelectorAll('[role="menuitemradio"]')];
  assert.deepEqual(
    items.map((item) => [item.textContent.trim(), item.getAttribute('aria-checked')]),
    [
      ['Any', 'true'],
      ['AMRAP', 'false'],
      ['EMOM', 'false']
    ]
  );
  closeMenu();
  assert.equal(anchor.getAttribute('aria-expanded'), 'false');
});

test('menu: the focus is back on the button before the choice is handed over', () => {
  let at;
  openMenu(anchor, {
    ...menuOptions,
    onPick: () => {
      at = document.activeElement;
    }
  });
  menu().querySelector('[data-value="EMOM"]').click();
  assert.equal(at, anchor);
  assert.equal(menu(), null);
});

test('menu: a tap outside, scrolling, a resize and its own button close it', () => {
  const outside = document.body.appendChild(document.createElement('p'));
  const closers = {
    'a tap outside': () => pressAt(outside),
    scrolling: () => {
      anchor.getBoundingClientRect = () => new window.DOMRect(0, 40, 300, 52);
      outside.dispatchEvent(new window.Event('scroll'));
    },
    'a resize': () => window.dispatchEvent(new window.Event('resize')),
    'its own button': () => {
      pressAt(anchor);
      openMenu(anchor, menuOptions);
    }
  };
  for (const [name, close] of Object.entries(closers)) {
    openMenu(anchor, menuOptions);
    pressAt(menu().querySelector('[data-value="EMOM"]'));
    menu().dispatchEvent(new window.Event('scroll'));
    assert.ok(menu(), 'a press or a scroll inside leaves it open');
    close();
    assert.equal(menu(), null, name);
  }
  assert.deepEqual(picked, []);
  outside.remove();
});

test('menu: a scroll that ended as it opened leaves it open', () => {
  openMenu(anchor, menuOptions);
  document.dispatchEvent(new window.Event('scroll'));
  assert.ok(menu(), 'the button is still where it was');
});

test('menu: another button takes over, and only one menu is open', () => {
  const other = document.body.appendChild(document.createElement('button'));
  openMenu(anchor, menuOptions);
  openMenu(other, { ...menuOptions, label: 'Workouts' });
  assert.equal(document.querySelectorAll('[role="menu"]').length, 1);
  assert.equal(menu().getAttribute('aria-label'), 'Workouts');
  assert.equal(anchor.getAttribute('aria-expanded'), 'false');
  closeMenu();
  other.remove();
});

test('menu: it goes into the dialog of its button, else into the page', () => {
  openMenu(anchor, menuOptions);
  assert.equal(menu().parentElement, document.body);
  closeMenu();
  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.append(anchor);
  openMenu(anchor, menuOptions);
  assert.equal(menu().parentElement, dialog);
  closeMenu();
  document.body.append(anchor);
  dialog.remove();
});

test('menu: it opens downwards, or upwards without room below, and stays on screen', (t) => {
  window.innerHeight = 600;
  const sizes = { offsetWidth: 200, offsetHeight: 240 };
  for (const [name, value] of Object.entries(sizes)) {
    const original = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, name);
    Object.defineProperty(window.HTMLElement.prototype, name, {
      configurable: true,
      get: () => value
    });
    t.after(() => Object.defineProperty(window.HTMLElement.prototype, name, original));
  }
  const openAt = (top, right = 330) => {
    closeMenu();
    anchor.getBoundingClientRect = () => ({ top, bottom: top + 52, right, left: right - 300 });
    openMenu(anchor, menuOptions);
    return { top: Number.parseFloat(menu().style.top), left: Number.parseFloat(menu().style.left) };
  };
  assert.deepEqual(openAt(100), { top: 148, left: 130 });
  assert.equal(menu().style.transformOrigin, 'right top');
  assert.equal(openAt(500).top, 264, 'its bottom edge is at the button');
  assert.equal(menu().style.transformOrigin, 'right bottom');
  window.innerHeight = 280;
  assert.equal(openAt(130).top, 8, 'no room either way');
  assert.equal(openAt(100, 150).left, 8);
});
