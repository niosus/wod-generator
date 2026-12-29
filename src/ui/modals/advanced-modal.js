// The Movements dialog (#advancedModal): opening and closing it. What is in it is
// drawn by settings/movement-matrix.js, passed in by the facade.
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

/** @param {() => void} renderMovementMatrix draws the movements; needs the dialog open */
export function openAdvancedModal(renderMovementMatrix) {
  isOpen = true;
  openModalEl(
    document.getElementById('advancedModal'),
    document.getElementById('advancedModalCard')
  );
  renderMovementMatrix();
  document.getElementById('advancedModalBody').scrollTop = 0;
}

/** @param {() => void} clearMovementGrid drops the cards and their canvases */
export function closeAdvancedModal(clearMovementGrid) {
  isOpen = false;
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
}
