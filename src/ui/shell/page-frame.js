// The page frame: where Setup is, the phone's Setup sheet, and the bottom bar.
// Setup is one element (#setupPanel) that moves between the column of a wide screen
// and the sheet, so every id in it exists once and it keeps its state.
import { closeMenu } from '../menu.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalAtOnce,
  closeModalEl,
  openModalEl,
  registerEscapeClose,
  reshapeModals
} from '../modals/modal-base.js';
import { bindSheetDrag } from '../modals/sheet-drag.js';
import { showSetupPage } from '../settings/setup-panel.js';
import { isWide, wideScreen } from '../wide-screen.js';

const byId = (id) => document.getElementById(id);
const sheetParts = () => [byId('setupSheet'), byId('setupSheetCard')];
const scrollers = () => [...byId('setupPanel').querySelectorAll('.setup-scroll')];
/** The first button of the page that Setup shows. */
const firstButton = () => byId('setupPanel').querySelector('.setup-page:not([inert]) button');

/**
 * Put Setup into the column (wide) or the sheet (phone). An open sheet goes at once.
 * @param {boolean} wide
 */
export function placeSetupPanel(wide) {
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
  if (focused) (wide ? focused : byId('openSetupBtn')).focus({ preventScroll: true });
}

/**
 * Show Setup: open the sheet on a phone, or go to the column on a wide screen.
 * @param {'root' | 'equipment'} [page]
 */
export function openSetup(page = 'root') {
  showSetupPage(page);
  if (!isWide()) {
    openModalEl(...sheetParts());
    for (const el of scrollers()) el.scrollTop = 0;
    if (page === 'root') return; // the focus is on the sheet, as in every dialog
  }
  firstButton().focus({ preventScroll: true });
}

/** Close the sheet. On a wide screen Setup stays as it is. */
export function closeSetup() {
  closeMenu();
  closeModalEl(...sheetParts(), () => showSetupPage('root'));
}

/**
 * Call after the user has closed Movements. The focus goes to its row. When Setup shows its
 * other page, or is not open on a phone, the row is out of reach: then to the way there.
 */
export function focusMovementsRow() {
  const ways = [byId('openAdvancedModalBtn'), firstButton(), byId('openSetupBtn')];
  for (const button of ways) {
    button.focus({ preventScroll: true });
    if (document.activeElement === button) return;
  }
}

/** Keep --bar-height equal to the bottom bar's height: with large text it has two rows. */
function watchBarHeight() {
  if (typeof ResizeObserver === 'undefined') return;
  new ResizeObserver(([{ contentRect }]) => {
    // 0 on a wide screen, where the bar is not drawn.
    if (contentRect.height > 0) {
      document.documentElement.style.setProperty('--bar-height', `${contentRect.height}px`);
    }
  }).observe(byId('bottomBar'));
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
  watchBarHeight();

  const close = () => ui.closeSetup();
  const [modal, card] = sheetParts();
  byId('openSetupBtn').addEventListener('click', () => ui.openSetup());
  byId('closeSetupSheetBtn').addEventListener('click', close);
  bindBackdropClose('setupSheet', close);
  bindSheetDrag({ modal, card, handle: modal.querySelector('.surface-handle'), close });
  registerEscapeClose('setupSheet', ESCAPE_PRIORITY.setup, close);
}
