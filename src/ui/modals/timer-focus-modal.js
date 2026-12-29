// The full-screen timer: a sheet that fills the screen. It opens, closes, and follows the
// finger here. What is in it is drawn by timer/timer-dock.js and timer/timer-full.js.
import { nothing } from 'lit-html';
import { BiomechanicalStickAnimator } from '../../core/index.js';
import { renderOwned } from '../render-owned.js';
import { ESCAPE_PRIORITY, closeModalEl, openModalEl, registerEscapeClose } from './modal-base.js';
import { bindSheetDrag, bindSheetPull } from './sheet-drag.js';

let isOpen = false;

export const isTimerFocusOpen = () => isOpen;

const byId = (id) => document.getElementById(id);
const parts = () => [byId('timerFocusModal'), byId('timerFocusCard')];

/**
 * @param {string|null} title workout title for the header; null leaves it as is
 */
export function openTimerFocusModal(title) {
  const [modal, card] = parts();
  if (title !== null) byId('timerFocusWodTitle').textContent = title;
  isOpen = true;
  modal._lastSnapKey = null;
  openModalEl(modal, card);
}

/** @param {() => void} [onAfterClose] runs once the close animation is done */
export function closeTimerFocusModal(onAfterClose) {
  isOpen = false;
  closeModalEl(...parts(), () => {
    const area = byId('timerFocusMovementsArea');
    BiomechanicalStickAnimator.unregisterCanvasesIn(area);
    // timer-full.js draws this area with lit, so clear it through lit too.
    renderOwned(nothing, area);
    onAfterClose?.();
  });
}

/**
 * Wire the arrow button, dragging, the timer controls in the sheet and Escape.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {HTMLElement} deps.bar the phone's timer bar, which it is pulled out of
 * @param {(e: Event) => void} deps.onTimerClick handles clicks on timer controls
 */
export function bindTimerFocusModal({ ui, bar, onTimerClick }) {
  const [modal, card] = parts();
  const open = () => ui.openTimerFocusModal();
  const close = () => ui.closeTimerFocusModal();
  byId('closeTimerFocusBtn').addEventListener('click', close);
  modal.addEventListener('click', onTimerClick);
  for (const handle of card.querySelectorAll('.surface-handle, [data-timer-focus-clock]')) {
    bindSheetDrag({ modal, card, handle, close });
  }
  bindSheetPull({ modal, card, handle: bar, open, close });
  registerEscapeClose('timerFocusModal', ESCAPE_PRIORITY.timerFocus, close);
}
