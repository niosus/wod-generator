// Advanced settings modal: the shell (open, close, tabs). The equipment grid,
// rules and movement matrix inside it are rendered by ui.js (slice 12c).
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';

let isOpen = false;
let activeTab = 'equipment';

export const isAdvancedModalOpen = () => isOpen;
export const getActiveAdvTab = () => activeTab;

const TAB_BASE_CLASS =
  'adv-tab-btn flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5';
const TAB_ACTIVE_CLASS = 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm';
const TAB_IDLE_CLASS = 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white';

/**
 * @typedef {object} AdvancedModalContent
 * @property {() => void} renderMovementMatrix draw the movements tab
 * @property {() => void} clearMovementGrid drop the movements tab's cards and canvases
 */

/**
 * Show the tab `tabId`. The movements tab is drawn only while the modal is open,
 * and its grid is cleared whenever another tab is shown.
 * @param {string} tabId
 * @param {AdvancedModalContent} content
 */
export function switchAdvancedTab(tabId, content) {
  activeTab = tabId;
  document.querySelectorAll('.adv-tab-btn').forEach((btn) => {
    const active = btn.dataset.advTab === tabId;
    btn.className = `${TAB_BASE_CLASS} ${active ? TAB_ACTIVE_CLASS : TAB_IDLE_CLASS}`;
  });

  const eqPanel = document.getElementById('advTabEquipment');
  const rulesPanel = document.getElementById('advTabRules');
  const movPanel = document.getElementById('advTabMovements');

  if (eqPanel) eqPanel.classList.toggle('hidden', tabId !== 'equipment');
  if (rulesPanel) rulesPanel.classList.toggle('hidden', tabId !== 'rules');
  if (movPanel) movPanel.classList.toggle('hidden', tabId !== 'movements');

  if (tabId === 'movements' && isOpen) {
    content.renderMovementMatrix();
  } else {
    content.clearMovementGrid();
  }

  const body = document.getElementById('advancedModalBody');
  if (body) body.scrollTop = 0;
}

/**
 * @param {string} initialTab
 * @param {AdvancedModalContent} content
 */
export function openAdvancedModal(initialTab, content) {
  const modal = document.getElementById('advancedModal');
  const card = document.getElementById('advancedModalCard');
  if (!modal) return false;

  isOpen = true;
  openModalEl(modal, card);
  switchAdvancedTab(initialTab, content);
  return true;
}

/** @param {AdvancedModalContent} content */
export function closeAdvancedModal(content) {
  const modal = document.getElementById('advancedModal');
  const card = document.getElementById('advancedModalCard');
  isOpen = false;
  closeModalEl(modal, card, () => content.clearMovementGrid());
}

/**
 * Wire the open/close buttons, backdrop, tabs and Escape.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindAdvancedModal({ ui }) {
  const openAdvBtn = document.getElementById('openAdvancedModalBtn');
  if (openAdvBtn) {
    openAdvBtn.addEventListener('click', () => ui.openAdvancedModal('equipment'));
  }
  const closeAdvBtn = document.getElementById('closeAdvancedModalBtn');
  if (closeAdvBtn) {
    closeAdvBtn.addEventListener('click', () => ui.closeAdvancedModal());
  }
  bindBackdropClose('advancedModal', () => ui.closeAdvancedModal());
  document.querySelectorAll('.adv-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => ui.switchAdvancedTab(btn.dataset.advTab));
  });
  registerEscapeClose('advancedModal', ESCAPE_PRIORITY.advanced, () => ui.closeAdvancedModal());
}
