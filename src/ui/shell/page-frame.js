// The page frame: where Setup is, the phone's Setup sheet, and the bottom bar.
// Setup is one element (#setupPanel) that moves between the column of a wide screen
// and the sheet, so every id in it exists once and it keeps its state.
import { closeMenu } from '../menu.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalAtOnce,
  closeModalEl,
  isModalShown,
  openModalEl,
  registerEscapeClose
} from '../modals/modal-base.js';
import { bindSheetDrag } from '../modals/sheet-drag.js';
import { showSetupPage } from '../settings/setup-panel.js';

const WIDE = '(min-width: 1024px)';

const byId = (id) => document.getElementById(id);
const sheetParts = () => [byId('setupSheet'), byId('setupSheetCard')];
const scrollers = () => [...byId('setupPanel').querySelectorAll('.setup-scroll')];
const rootScroller = () => scrollers()[0];

/** Whether Setup has a column of its own next to the workout. */
export const isWide = () => window.matchMedia(WIDE).matches;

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
  byId('setupPanel')
    .querySelector('.setup-page:not([inert]) button')
    .focus({ preventScroll: true });
}

/** Close the sheet. On a wide screen Setup stays as it is. */
export function closeSetup() {
  closeMenu();
  closeModalEl(...sheetParts(), () => showSetupPage('root'));
}

// ---------------------------------------------------------------------------
// Movements takes the place of the sheet, so there is only one sheet at a time
// ---------------------------------------------------------------------------

/** How far Setup was scrolled when Movements was opened from the sheet, or null. */
let leftAt = null;

/** Call before Movements opens: the sheet, if it is open, makes room. */
export function leaveForMovements() {
  const isOpen = isModalShown(byId('setupSheet'));
  leftAt = isOpen ? rootScroller().scrollTop : null;
  if (isOpen) closeSetup();
}

/** Call after the user has closed Movements: back to the sheet, if it came from there. */
export function returnFromMovements() {
  if (leftAt === null) return;
  const scrollTop = leftAt;
  leftAt = null;
  if (!isWide()) {
    openSetup();
    rootScroller().scrollTop = scrollTop;
  }
  byId('openAdvancedModalBtn').focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------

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
  window.matchMedia(WIDE).addEventListener('change', (e) => placeSetupPanel(e.matches));
  watchBarHeight();

  const close = () => ui.closeSetup();
  const [modal, card] = sheetParts();
  byId('openSetupBtn').addEventListener('click', () => ui.openSetup());
  byId('closeSetupSheetBtn').addEventListener('click', close);
  bindBackdropClose('setupSheet', close);
  bindSheetDrag({ modal, card, handle: modal.querySelector('.surface-handle'), close });
  registerEscapeClose('setupSheet', ESCAPE_PRIORITY.setup, close);
}
