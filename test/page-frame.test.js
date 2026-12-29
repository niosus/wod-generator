// The page frame: Setup is one element that moves between the sidebar of a wide
// screen and the phone's sheet. The layout itself is checked in e2e/layout.spec.js.
import './setup-globals.js';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

const window = loadIndexHtml();
globalThis.HTMLDialogElement = window.HTMLDialogElement;
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.show = () => dialog.setAttribute('open', '');
  dialog.showModal = () => dialog.setAttribute('open', 'modal');
  dialog.close = () => dialog.removeAttribute('open');
}

let wide = false;
window.matchMedia = (query) => ({
  matches: query === '(min-width: 1024px)' ? wide : false,
  addEventListener() {}
});

const { AppState } = await import('../src/core/index.js');
const { getActiveModalCount, isModalShown } = await import('../src/ui/modals/modal-base.js');
const { reshapeModals } = await import('../src/ui/modals/reshape-modals.js');
const { closeEquipment, isEquipmentOpen } = await import('../src/ui/modals/equipment-panel.js');
const { closeAdvancedModal, openAdvancedModal } = await import(
  '../src/ui/modals/advanced-modal.js'
);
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
  reshapeModals();
};

beforeEach(() => {
  renderSetupPanel(AppState, { outdated: false });
  turn(true);
  turn(false);
});

test('Setup is in the sidebar on a wide screen and in the sheet on a phone', () => {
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

// ---------------------------------------------------------------------------
// Movements: a sheet over Setup, or a panel beside it
// ---------------------------------------------------------------------------

const movements = byId('advancedModal');
const isInert = () => ['appMain', 'appHeader'].map((id) => Boolean(byId(id).closest('[inert]')));
const row = () => byId('openAdvancedModalBtn');
const nothing = () => {};

test('on a phone Movements opens over the sheet, which stays open and steps back', () => {
  frame.openSetup();
  openAdvancedModal(nothing);
  assert.ok(isModalShown(sheet));
  assert.equal(movements.getAttribute('open'), 'modal');
  assert.ok(movements.hasAttribute('data-stacked'));
  assert.ok(byId('setupSheetCard').hasAttribute('data-back'));
  assert.equal(row().hasAttribute('aria-expanded'), false);
  assert.equal(getActiveModalCount(), 2);

  closeAdvancedModal(nothing);
  frame.focusMovementsRow();
  assert.ok(isModalShown(sheet));
  assert.equal(byId('setupSheetCard').hasAttribute('data-back'), false);
  assert.equal(document.activeElement, row());
  frame.closeSetup();
  assert.equal(getActiveModalCount(), 0);
});

test('on a wide screen Movements is not modal, and only the page behind is inert', () => {
  turn(true);
  openAdvancedModal(nothing);
  assert.equal(movements.getAttribute('open'), '');
  assert.deepEqual(isInert(), [true, true]);
  assert.equal(byId('setupColumn').inert, false);
  assert.equal(row().getAttribute('aria-expanded'), 'true');
  closeAdvancedModal(nothing);
  assert.deepEqual(isInert(), [false, false]);
  assert.equal(row().getAttribute('aria-expanded'), 'false');
  assert.equal(getActiveModalCount(), 0);
});

test('Movements stays open across the two layouts, and the Setup sheet does not', () => {
  frame.openSetup();
  openAdvancedModal(nothing);
  turn(true);
  assert.equal(isModalShown(sheet), false);
  assert.equal(movements.getAttribute('open'), '');
  assert.equal(movements.hasAttribute('data-stacked'), false);
  assert.equal(byId('setupSheetCard').hasAttribute('data-back'), false);
  assert.deepEqual(isInert(), [true, true]);
  assert.equal(getActiveModalCount(), 1);

  turn(false);
  assert.equal(movements.getAttribute('open'), 'modal');
  assert.equal(movements.hasAttribute('data-stacked'), false);
  assert.deepEqual(isInert(), [false, false]);
  assert.equal(getActiveModalCount(), 1);
  closeAdvancedModal(nothing);
  assert.equal(isModalShown(sheet), false);
  assert.equal(getActiveModalCount(), 0);
});

test('a closed sheet keeps no mark of having lain over another one', async () => {
  frame.openSetup();
  openAdvancedModal(nothing);
  closeAdvancedModal(nothing);
  assert.ok(movements.hasAttribute('data-stacked'), 'it keeps its colors on the way out');
  reshapeModals(); // ends the way out
  await new Promise((resolve) => setTimeout(resolve));
  assert.ok(movements.classList.contains('hidden'));
  assert.equal(movements.hasAttribute('data-stacked'), false);
  frame.closeSetup();
});

// ---------------------------------------------------------------------------
// Equipment: a page of Setup, or a panel beside it
// ---------------------------------------------------------------------------

const equipment = byId('equipmentModal');
const list = () => byId('equipmentGrid');
const setupPage = (name) => panel.querySelector(`[data-setup-page="${name}"]`);

test('the equipment list is on a page of Setup on a phone and in a panel on a wide screen', () => {
  assert.ok(setupPage('equipment').contains(list()));
  frame.openSetup('equipment');
  assert.equal(setupPage('equipment').inert, false);
  assert.equal(isEquipmentOpen(), false);
  frame.closeSetup();

  turn(true);
  assert.ok(equipment.contains(list()));
  frame.openSetup('equipment');
  assert.equal(equipment.getAttribute('open'), '');
  assert.equal(setupPage('root').inert, false);
  assert.deepEqual(isInert(), [true, true]);
  assert.equal(list().querySelectorAll('.gear-icon').length, list().children.length);
  closeEquipment();
  assert.deepEqual(isInert(), [false, false]);
  assert.equal(getActiveModalCount(), 0);
});

test('open equipment stays open when the window gets wide, and closes when it gets narrow', () => {
  frame.openSetup('equipment');
  const button = list().querySelector('button');
  button.focus();
  turn(true);
  assert.equal(isModalShown(sheet), false);
  assert.ok(isEquipmentOpen());
  assert.equal(document.activeElement, button);
  assert.equal(getActiveModalCount(), 1);

  turn(false);
  assert.equal(isEquipmentOpen(), false);
  assert.ok(equipment.classList.contains('hidden'));
  assert.ok(setupPage('equipment').contains(list()));
  assert.equal(setupPage('root').inert, false);
  assert.deepEqual(isInert(), [false, false]);
  assert.equal(getActiveModalCount(), 0);
});

test('the focus shows its ring only when the last input came from the keyboard', () => {
  const asked = [];
  frame.openSetup();
  row().focus = (options) => {
    asked.push(options);
    window.HTMLElement.prototype.focus.call(row());
  };
  const input = (type, Kind) => {
    window.dispatchEvent(new Kind(type, { bubbles: true, key: 'Escape' }));
    frame.focusMovementsRow();
  };
  input('pointerdown', window.PointerEvent);
  input('keydown', window.KeyboardEvent);
  input('pointerdown', window.PointerEvent);
  delete row().focus;
  assert.deepEqual(
    asked.map(({ focusVisible }) => focusVisible),
    [false, true, false]
  );
  assert.ok(asked.every(({ preventScroll }) => preventScroll));
  frame.closeSetup();
});
