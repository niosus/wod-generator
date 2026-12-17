// Progressions graph modal ("scale" modal): a shell around the progression
// graph view, plus the back button that returns to the movement demo.
import { nothing } from 'lit-html';
import { BiomechanicalStickAnimator } from '../../core/index.js';
import { graphViewInstance } from '../progression-graph/graph-view.js';
import { renderOwned } from '../render-owned.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';

// The demo the back button returns to ({movementId, wodRowIndex}), or null.
let returnToDemo = null;
let searchQuery = '';

export const getReturnToDemo = () => returnToDemo;
export const setReturnToDemo = (state) => {
  returnToDemo = state;
};
export const getLibrarySearchQuery = () => searchQuery;
export const setLibrarySearchQuery = (query) => {
  searchQuery = query;
};

/**
 * Mount the graph in the modal, or update its filter if it is already mounted.
 * @param {string} patternFilter
 * @param {string} query
 * @param {string|null} selectedMovementId
 * @param {(movId: string) => void} onInspectMovement
 * @param {() => Record<string, string>} getEquipmentStates equipment id → off/optional/available
 */
export function renderScaleModal(
  patternFilter,
  query,
  selectedMovementId,
  onInspectMovement,
  getEquipmentStates
) {
  const container = document.getElementById('scaleLaddersContainer');
  if (!container) return;

  BiomechanicalStickAnimator.unregisterCanvasesIn(container);
  container.className = 'flex-1 min-h-0 px-4 sm:px-6 py-3 flex flex-col';

  if (graphViewInstance._viewportEl && container.querySelector('#graphViewport')) {
    graphViewInstance.updateFilter({ patternFilter, searchQuery: query });
    if (selectedMovementId) {
      graphViewInstance.selectNode(selectedMovementId, false);
    }
    return;
  }

  graphViewInstance.mount(container, {
    patternFilter,
    searchQuery: query,
    selectedId: selectedMovementId,
    onInspectMovement,
    getEquipmentStates
  });
}

/**
 * @param {object} options
 * @param {boolean} [options.showBackButton]
 * @param {boolean} [options.resetSearch]
 * @param {() => void} render draws the graph (after the search is reset)
 * @returns {boolean} false when the modal is missing
 */
export function openScaleModal(options, render) {
  const modal = document.getElementById('scaleModal');
  const card = document.getElementById('scaleModalCard');
  if (!modal) return false;

  const backBtn = document.getElementById('scaleModalBackBtn');
  if (backBtn) {
    const showBack = Boolean(options.showBackButton && returnToDemo);
    backBtn.classList.toggle('hidden', !showBack);
    backBtn.classList.toggle('inline-flex', showBack);
  }

  if (options.resetSearch) {
    searchQuery = '';
    const searchInput = document.getElementById('movementLibrarySearchInput');
    if (searchInput) searchInput.value = '';
  }

  render();
  openModalEl(modal, card);
  return true;
}

export function closeScaleModal(preserveReturnState = false) {
  const modal = document.getElementById('scaleModal');
  const card = document.getElementById('scaleModalCard');
  if (!preserveReturnState) {
    returnToDemo = null;
  }
  closeModalEl(modal, card, () => {
    graphViewInstance.destroy();
    const container = document.getElementById('scaleLaddersContainer');
    if (container) {
      BiomechanicalStickAnimator.unregisterCanvasesIn(container);
      // The graph renders this container with lit, so clear it through lit too.
      renderOwned(nothing, container);
    }
  });
}

/**
 * Wire the open/close/back buttons, search, backdrop, movement clicks and Escape.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {(id: string) => object|undefined} deps.findMovement
 */
export function bindScaleModal({ ui, findMovement }) {
  const scaleBtn = document.getElementById('openScaleModalBtn');
  if (scaleBtn) {
    scaleBtn.addEventListener('click', () => {
      returnToDemo = null;
      ui.openScaleModal('ALL', { showBackButton: false, resetSearch: true });
    });
  }

  const libSearchInput = document.getElementById('movementLibrarySearchInput');
  if (libSearchInput) {
    libSearchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      ui.renderScaleModal('ALL', searchQuery);
    });
  }

  const scaleBackBtn = document.getElementById('scaleModalBackBtn');
  if (scaleBackBtn) {
    scaleBackBtn.addEventListener('click', () => {
      const ret = returnToDemo;
      ui.closeScaleModal(true);
      if (ret && ret.movementId) {
        returnToDemo = null;
        ui.openMovementDemoModal(ret.movementId, {
          wodRowIndex: ret.wodRowIndex ?? null,
          focusProgression: true
        });
      }
    });
  }

  const closeScaleBtn = document.getElementById('closeScaleModalBtn');
  if (closeScaleBtn) {
    closeScaleBtn.addEventListener('click', () => ui.closeScaleModal());
  }
  bindBackdropClose('scaleModal', () => ui.closeScaleModal());

  const scaleContainer = document.getElementById('scaleLaddersContainer');
  if (scaleContainer) {
    scaleContainer.addEventListener('click', (e) => {
      const item = e.target.closest('[data-demo-mov]');
      if (!item) return;
      const mov = findMovement(item.dataset.demoMov);
      if (mov) {
        ui.openMovementDemoModal(mov.id);
      }
    });
  }

  registerEscapeClose('scaleModal', ESCAPE_PRIORITY.scale, () => ui.closeScaleModal());
}
