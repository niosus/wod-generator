// Open dialogs when the window crosses 1024px. shell/page-frame.js calls this.
import { giveFocus } from '../focus.js';
import { stop } from '../motion.js';
import {
  dialogStack,
  hoistAboveModals,
  prepareEdges,
  releaseHoisted,
  showDialog,
  steppingAside,
  SURFACE_MOTION
} from './modal-base.js';
import { arrangeSheets } from './sheet-stack.js';
import { getOpenPanel, isPanel, overPanel, setPanel } from './side-panel.js';

/**
 * Give every open dialog the shape it has in this window, without moving there. Call it when
 * the window has become wide or narrow. A panel is not modal and a sheet is, so such a dialog
 * is closed and opened again, and so is what is over it, to stay over it.
 */
export function reshapeModals() {
  const panel = getOpenPanel();
  for (const modal of [...steppingAside, ...dialogStack, panel].filter(Boolean)) {
    stop(modal, SURFACE_MOTION); // one on its way out is done with that
    stop(modal.querySelector('.surface'), SURFACE_MOTION);
  }
  const first = panel ? 0 : dialogStack.findIndex(isPanel);
  if (first !== -1) {
    const focused = document.activeElement;
    const reopened = dialogStack.splice(first);
    if (panel) reopened.unshift(panel);
    const shownOver = [...overPanel];
    setPanel(null);
    // Each gives the focus back to what opened it, and has to find it there again.
    const openers = new Map();
    for (const modal of [...reopened].reverse()) {
      modal.close();
      openers.set(modal, document.activeElement);
    }
    for (const modal of reopened) {
      openers.get(modal)?.focus({ preventScroll: true });
      showDialog(modal);
    }
    if (focused) giveFocus(focused);
    if (getOpenPanel()) releaseHoisted(getOpenPanel());
    else for (const el of shownOver) hoistAboveModals(el);
  }
  for (const modal of dialogStack) {
    if (modal.dataset.surface) prepareEdges(modal, modal.querySelector('.surface'));
  }
  arrangeSheets(dialogStack, { still: true });
}
