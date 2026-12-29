// The panel beside Setup: a dialog with data-wide="panel" on a wide screen. It is not modal,
// so what lies behind it is made inert here. modal-base.js opens and closes it,
// reshape-modals.js turns it into a sheet and back.
import { isWide } from '../wide-screen.js';

/** What the panel lies over. */
const BEHIND_PANEL = '.page-content, #appHeader';

/** The open panel. It lies under all modal dialogs. */
let openPanel = null;

export const getOpenPanel = () => openPanel;

/** What is shown over the panel without being hoisted (modal-base.js). */
export const overPanel = new Set();

/** Whether `modal` is shown as a panel beside Setup here. */
export const isPanel = (modal) => modal.dataset.wide === 'panel' && isWide();

/** Call when `modal` opens as the panel, or with null when the panel is gone. */
export function setPanel(modal) {
  openPanel = modal;
  overPanel.clear();
  for (const el of document.querySelectorAll(BEHIND_PANEL)) el.inert = Boolean(modal);
}
