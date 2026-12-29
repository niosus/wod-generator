// The page frame: where Setup is, the phone's Setup sheet, and the bottom bar.
// Setup is one element (#setupPanel) that moves between the sidebar of a wide screen
// (setup-sidebar.js) and the sheet, so every id in it exists once and it keeps its state.
import { watchBarHeights } from './bar-heights.js';
import { closeMenu } from '../menu.js';
import { timerToggle } from '../timer/timer-start.js';
import { giveFocus } from '../focus.js';
import { isAdvancedModalOpen } from '../modals/advanced-modal.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalAtOnce,
  closeModalEl,
  isModalShown,
  openModalEl,
  registerEscapeClose
} from '../modals/modal-base.js';
import { reshapeModals } from '../modals/reshape-modals.js';
import { bindSheetDrag } from '../modals/sheet-drag.js';
import { showSetupPage } from '../settings/setup-panel.js';
import { isWide, wideScreen } from '../wide-screen.js';
import { isSidebarOpen, setSidebarOpen } from './setup-sidebar.js';

const byId = (id) => document.getElementById(id);
const sheetParts = () => [byId('setupSheet'), byId('setupSheetCard')];
const scrollers = () => [...byId('setupPanel').querySelectorAll('.setup-scroll')];
/** The first button of the page that Setup shows. */
const firstButton = () => byId('setupPanel').querySelector('.setup-page:not([inert]) button');

/**
 * Put Setup into the sidebar (wide) or the sheet (phone). An open sheet goes at once, and
 * the sidebar is open in its place. Movements needs it as well, to be beside it.
 * @param {boolean} wide
 */
export function placeSetupPanel(wide) {
  if (wide && (isModalShown(byId('setupSheet')) || isAdvancedModalOpen())) {
    setSidebarOpen(true, { still: true });
  }
  const panel = byId('setupPanel');
  const place = byId(wide ? 'setupColumn' : 'setupSheetCard');
  if (panel.parentElement === place) return;

  closeMenu(); // gives the focus back to its row
  const focused = panel.contains(document.activeElement) ? document.activeElement : null;
  const offsets = scrollers().map((el) => el.scrollTop);
  closeModalAtOnce(...sheetParts());
  place.append(panel);
  // An element that is moved loses both.
  scrollers().forEach((el, i) => {
    el.scrollTop = offsets[i];
  });
  if (focused) giveFocus(wide ? focused : byId('openSetupBtn'));
}

/**
 * Show Setup: open the sheet on a phone, or the sidebar on a wide screen.
 * @param {'root' | 'equipment'} [page]
 */
export function openSetup(page = 'root') {
  showSetupPage(page);
  if (isWide()) {
    setSidebarOpen(true);
  } else {
    openModalEl(...sheetParts());
    for (const el of scrollers()) el.scrollTop = 0;
    if (page === 'root') return; // the focus is on the sheet, as in every dialog
  }
  giveFocus(page === 'root' ? byId('hideSetupBtn') : firstButton());
}

/** On a wide screen Movements slides out from under Setup, so that has to be open. */
export function makeRoomForMovements() {
  if (isWide()) setSidebarOpen(true);
}

/** Close the sheet, as a new workout does. On a wide screen Setup stays as it is. */
export function closeSetup() {
  closeMenu();
  closeModalEl(...sheetParts(), () => showSetupPage('root'));
}

/**
 * Call after the user has closed Movements. The focus goes to its row. When Setup shows its
 * other page, or is not open on a phone, the row is out of reach: then to the way there. On a
 * phone the timer's bar hides that as well.
 */
export function focusMovementsRow() {
  const ways = [byId('openAdvancedModalBtn'), firstButton(), byId('openSetupBtn'), timerToggle()];
  for (const button of ways) {
    giveFocus(button);
    if (document.activeElement === button) return;
  }
}

/**
 * Place Setup, now and whenever the window changes, and wire the sheet and the bar.
 * Roll and start are wired in actions/workout-actions.js and timer/timer-dock.js.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindPageFrame({ ui }) {
  placeSetupPanel(isWide());
  wideScreen().addEventListener('change', (e) => {
    placeSetupPanel(e.matches); // first: it closes the sheet below Movements
    reshapeModals();
  });
  watchBarHeights();

  const close = () => ui.closeSetup();
  const [modal, card] = sheetParts();
  byId('openSetupBtn').addEventListener('click', () => ui.openSetup());
  byId('closeSetupSheetBtn').addEventListener('click', close);
  bindBackdropClose('setupSheet', close);
  bindSheetDrag({ modal, card, handle: modal.querySelector('.surface-handle'), close });
  registerEscapeClose('setupSheet', ESCAPE_PRIORITY.setup, close);

  const hideSidebar = () => {
    closeMenu();
    ui.closeAdvancedModal();
    setSidebarOpen(false);
    giveFocus(byId('showSetupBtn'));
  };
  byId('showSetupBtn').addEventListener('click', () => ui.openSetup());
  byId('hideSetupBtn').addEventListener('click', hideSidebar);
  registerEscapeClose(
    'setupColumn',
    ESCAPE_PRIORITY.sidebar,
    hideSidebar,
    () => isWide() && isSidebarOpen()
  );
}
