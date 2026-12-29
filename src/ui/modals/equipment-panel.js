// Equipment (#equipmentModal) on a wide screen: a panel beside Setup, as Movements. A phone has
// it as a page of Setup instead (settings/setup-panel.js). The list in it is one element,
// #equipmentGrid, which moves between the two (shell/page-frame.js).
import { isWide, wideScreen } from '../wide-screen.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalAtOnce,
  closeModalEl,
  isModalShown,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';

const byId = (id) => document.getElementById(id);
const parts = () => [byId('equipmentModal'), byId('equipmentModalCard')];
const row = () => document.querySelector('[data-setup-row="equipment"]');

export const isEquipmentOpen = () => isModalShown(byId('equipmentModal'));

/** Its row in Setup opens a panel on a wide screen, and says whether that is open. */
function markRow() {
  const attributes = {
    'aria-haspopup': 'dialog',
    'aria-controls': 'equipmentModal',
    'aria-expanded': String(isEquipmentOpen())
  };
  for (const [name, value] of Object.entries(attributes)) {
    if (isWide()) row()?.setAttribute(name, value);
    else row()?.removeAttribute(name);
  }
}

export function openEquipment() {
  if (isEquipmentOpen()) return;
  openModalEl(...parts());
  byId('equipmentModalBody').scrollTop = 0;
  markRow();
}

export function closeEquipment() {
  closeModalEl(...parts());
  markRow();
}

/** For when the window gets narrow, where there is no such panel. */
export function closeEquipmentAtOnce() {
  closeModalAtOnce(...parts());
  markRow();
}

/**
 * Wire the close button, the dimmed page and Escape.
 * @param {object} deps
 * @param {() => void} deps.onDismissed runs after the user has closed it, not after code has
 */
export function bindEquipmentPanel({ onDismissed }) {
  const close = () => {
    closeEquipment();
    onDismissed();
  };
  byId('closeEquipmentModalBtn').addEventListener('click', close);
  bindBackdropClose('equipmentModal', close);
  registerEscapeClose('equipmentModal', ESCAPE_PRIORITY.equipment, close);
  markRow();
  wideScreen().addEventListener('change', markRow);
}
