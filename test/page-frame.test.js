// The page frame: Setup is one element that moves between the column of a wide
// screen and the phone's sheet. The layout itself is checked in e2e/layout.spec.js.
import './setup-globals.js';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

const window = loadIndexHtml();
globalThis.HTMLDialogElement = window.HTMLDialogElement;
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.showModal = () => dialog.setAttribute('open', '');
  dialog.close = () => dialog.removeAttribute('open');
}

let wide = false;
window.matchMedia = (query) => ({
  matches: query === '(min-width: 1024px)' ? wide : false,
  addEventListener() {}
});

const { AppState } = await import('../src/core/index.js');
const { getActiveModalCount, isModalShown } = await import('../src/ui/modals/modal-base.js');
const { renderSetupPanel } = await import('../src/ui/settings/setup-panel.js');
const frame = await import('../src/ui/shell/page-frame.js');

const byId = (id) => document.getElementById(id);
const sheet = byId('setupSheet');
const panel = byId('setupPanel');
const rootScroll = () => panel.querySelector('[data-setup-page="root"] .setup-scroll');

/** Turn the phone or resize the window. */
const turn = (isWide) => {
  wide = isWide;
  frame.placeSetupPanel(isWide);
};

beforeEach(() => {
  renderSetupPanel(AppState, { outdated: false });
  turn(true);
  turn(false);
});

test('Setup is in the column on a wide screen and in the sheet on a phone', () => {
  assert.equal(panel.parentElement.id, 'setupSheetCard');
  turn(true);
  assert.equal(panel.parentElement.id, 'setupColumn');
  assert.equal(document.querySelectorAll('#setupPanel').length, 1);
});

test('going wide closes the open sheet at once and keeps your place', () => {
  frame.openSetup();
  assert.ok(isModalShown(sheet));
  assert.equal(getActiveModalCount(), 1);
  const row = panel.querySelector('[data-setup-row="format"]');
  row.focus();
  rootScroll().scrollTop = 40;

  turn(true);
  assert.ok(sheet.classList.contains('hidden'));
  assert.equal(sheet.open, false);
  assert.equal(sheet.inert, false);
  assert.equal(getActiveModalCount(), 0);
  assert.equal(document.body.style.position, '');
  assert.equal(rootScroll().scrollTop, 40);
  assert.equal(document.activeElement, row);
});

test('going wide while the sheet moves out leaves nothing of it', () => {
  frame.openSetup();
  frame.closeSetup();
  turn(true);
  assert.ok(sheet.classList.contains('hidden'));
  assert.equal(sheet.inert, false);
  assert.equal(getActiveModalCount(), 0);
});

test('Movements takes the place of the sheet and gives it back at the same place', () => {
  frame.openSetup();
  rootScroll().scrollTop = 40;
  frame.leaveForMovements();
  assert.equal(isModalShown(sheet), false);
  rootScroll().scrollTop = 0; // as when it is not drawn
  frame.returnFromMovements();
  assert.ok(isModalShown(sheet));
  assert.equal(rootScroll().scrollTop, 40);
  assert.equal(document.activeElement.dataset.setupRow, 'movements');
  assert.equal(getActiveModalCount(), 1);
  frame.closeSetup();
});

test('Movements opened from elsewhere, or closed on a wide screen, opens no sheet', () => {
  frame.leaveForMovements();
  frame.returnFromMovements();
  assert.equal(isModalShown(sheet), false);

  frame.openSetup();
  frame.leaveForMovements();
  turn(true);
  frame.returnFromMovements();
  assert.equal(isModalShown(sheet), false);
  assert.equal(document.activeElement.dataset.setupRow, 'movements');
});
