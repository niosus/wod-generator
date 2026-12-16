// Timer focus modal: open/close and its click/Escape wiring. Its timer display
// and movement cards are drawn by the timer code in ui.js.
import { BiomechanicalStickAnimator } from '../../core/index.js';
import { ESCAPE_PRIORITY, closeModalEl, openModalEl, registerEscapeClose } from './modal-base.js';

let isOpen = false;

export const isTimerFocusOpen = () => isOpen;

/**
 * @param {string|null} title workout title for the header; null leaves it as is
 */
export function openTimerFocusModal(title) {
  const modal = document.getElementById('timerFocusModal');
  const card = document.getElementById('timerFocusCard');
  const titleEl = document.getElementById('timerFocusWodTitle');
  if (titleEl && title !== null) {
    titleEl.textContent = title;
  }
  isOpen = true;
  if (modal) modal._lastSnapKey = null;
  openModalEl(modal, card);
}

/** @param {() => void} [onAfterClose] runs once the close animation is done */
export function closeTimerFocusModal(onAfterClose) {
  const modal = document.getElementById('timerFocusModal');
  const card = document.getElementById('timerFocusCard');
  isOpen = false;
  closeModalEl(modal, card, () => {
    const area = document.getElementById('timerFocusMovementsArea');
    if (area) {
      BiomechanicalStickAnimator.unregisterCanvasesIn(area);
      // The timer code draws this area with innerHTML (not lit).
      area.innerHTML = '';
    }
    if (onAfterClose) onAfterClose();
    if (modal) modal._lastSnapKey = null;
  });
}

/**
 * Wire the backdrop, close button, timer controls inside the modal and Escape.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {(e: Event) => void} deps.onTimerClick handles clicks on timer controls
 */
export function bindTimerFocusModal({ ui, onTimerClick }) {
  const timerFocusModal = document.getElementById('timerFocusModal');
  if (timerFocusModal) {
    timerFocusModal.addEventListener('click', (e) => {
      if (e.target.id === 'timerFocusModal' || e.target.closest('#closeTimerFocusBtn')) {
        ui.closeTimerFocusModal();
        return;
      }
      onTimerClick(e);
    });
  }
  registerEscapeClose('timerFocusModal', ESCAPE_PRIORITY.timerFocus, () =>
    ui.closeTimerFocusModal()
  );
}
