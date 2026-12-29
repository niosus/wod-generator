// The page frame: where Setup is, the phone's Setup sheet, and the bottom bar.
// Setup is one element (#setupPanel) that moves between the sidebar of a wide screen
// (setup-sidebar.js) and the sheet, so every id in it exists once and it keeps its state.
import { watchBarHeights } from './bar-heights.js';
import { closeMenu } from '../menu.js';
import { timerToggle } from '../timer/timer-start.js';
import { giveFocus } from '../focus.js';
import { isAdvancedModalOpen } from '../modals/advanced-modal.js';
import {
  bindEquipmentPanel,
  closeEquipmentAtOnce,
  openEquipment
} from '../modals/equipment-panel.js';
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

/** The equipment list is in the panel beside Setup, or on a page of Setup on a phone. */
function placeEquipment(wide) {
  const place = wide
    ? byId('equipmentModalBody')
    : byId('setupPanel').querySelector('[data-equipment-place]');
  if (byId('equipmentGrid').parentElement !== place) place.append(byId('equipmentGrid'));
}

/**
 * Put Setup into the sidebar (wide) or the sheet (phone). An open sheet goes at once, and
 * the sidebar is open in its place, with Equipment beside it if the sheet showed that page.
 * Movements needs the sidebar as well, to be beside it.
 * @param {boolean} wide
 */
export function placeSetupPanel(wide) {
  if (wide && (isModalShown(byId('setupSheet')) || isAdvancedModalOpen())) {
    setSidebarOpen(true, { still: true });
  }
  const panel = byId('setupPanel');
  const place = byId(wide ? 'setupColumn' : 'setupSheetCard');
  if (panel.parentElement === place) {
    placeEquipment(wide);
    return;
  }

  const showsEquipment =
    isModalShown(byId('setupSheet')) &&
    Boolean(panel.querySelector('[data-setup-page="equipment"]:not([inert])'));
  closeMenu(); // gives the focus back to its row
  const { activeElement } = document;
  const hasFocus = [panel, byId('equipmentModal')].some((el) => el.contains(activeElement));
  const focused = hasFocus ? activeElement : null;
  const offsets = scrollers().map((el) => el.scrollTop);
  closeModalAtOnce(...sheetParts());
  if (!wide) closeEquipmentAtOnce();
  place.append(panel);
  placeEquipment(wide);
  // An element that is moved loses both.
  scrollers().forEach((el, i) => {
    el.scrollTop = offsets[i];
  });
  if (wide) {
    showSetupPage('root');
    if (showsEquipment) {
      openEquipment();
      byId('equipmentModalBody').scrollTop = offsets[1];
    }
  }
  if (focused) giveFocus(wide ? focused : byId('openSetupBtn'));
}

/**
 * Show Setup: open the sheet on a phone, or the sidebar on a wide screen, where the equipment
 * is in a panel beside it.
 * @param {'root' | 'equipment'} [page]
 */
export function openSetup(page = 'root') {
  if (isWide()) {
    setSidebarOpen(true);
    // Equipment takes the focus itself.
    if (page === 'equipment') openEquipment();
    else giveFocus(byId('hideSetupBtn'));
    return;
  }
  showSetupPage(page);
  openModalEl(...sheetParts());
  for (const el of scrollers()) el.scrollTop = 0;
  if (page === 'equipment') giveFocus(firstButton()); // else it is on the sheet, as in every dialog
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

  bindEquipmentPanel({
    onDismissed: () => giveFocus(document.querySelector('[data-setup-row="equipment"]'))
  });

  const hideSidebar = () => {
    closeMenu();
    ui.closeAdvancedModal();
    ui.closeEquipment();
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
