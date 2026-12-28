// Movements (#advancedModal): a sheet over Setup on a phone, a panel beside it on a wide
// screen. This opens and closes it. What is in it is drawn by settings/movement-matrix.js,
// passed in by the facade.
import { isWide, wideScreen } from '../wide-screen.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';
import { bindSheetDrag } from './sheet-drag.js';

let isOpen = false;

export const isAdvancedModalOpen = () => isOpen;

/** Whether it is on the screen, also while it moves out. */
export const isAdvancedModalSeen = () =>
  document.getElementById('advancedModal')?.classList.contains('hidden') === false;

/** On a wide screen its row in Setup stays in view, and says whether it is open. */
function markRow() {
  const row = document.getElementById('openAdvancedModalBtn');
  if (isWide()) row?.setAttribute('aria-expanded', String(isOpen));
  else row?.removeAttribute('aria-expanded');
}

/** @param {() => void} renderMovementMatrix draws the movements; needs the dialog open */
export function openAdvancedModal(renderMovementMatrix) {
  isOpen = true;
  openModalEl(
    document.getElementById('advancedModal'),
    document.getElementById('advancedModalCard')
  );
  markRow();
  renderMovementMatrix();
  document.getElementById('advancedModalBody').scrollTop = 0;
}

/** @param {() => void} clearMovementGrid drops the cards and their canvases */
export function closeAdvancedModal(clearMovementGrid) {
  isOpen = false;
  markRow();
  closeModalEl(
    document.getElementById('advancedModal'),
    document.getElementById('advancedModalCard'),
    clearMovementGrid
  );
}

/**
 * Wire the close button, backdrop, dragging and Escape.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {() => void} deps.onDismissed runs after the user has closed it, not after code has
 */
export function bindAdvancedModal({ ui, onDismissed }) {
  const close = () => {
    ui.closeAdvancedModal();
    onDismissed();
  };
  document.getElementById('closeAdvancedModalBtn').addEventListener('click', close);
  bindBackdropClose('advancedModal', close);
  bindSheetDrag({
    modal: document.getElementById('advancedModal'),
    card: document.getElementById('advancedModalCard'),
    handle: document.querySelector('#advancedModal .surface-handle'),
    close
  });
  registerEscapeClose('advancedModal', ESCAPE_PRIORITY.advanced, close);
  markRow();
  wideScreen().addEventListener('change', markRow);
}
