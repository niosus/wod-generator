// Advanced modal, rules and movements tabs: the hard-movement switch, the
// category and difficulty filters, the show-all toggle and the grid of movement
// cards with their stick-figure canvases.
import { html, nothing } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import {
  BiomechanicalStickAnimator,
  EQUIPMENT_CATALOG,
  MOVEMENTS_DB,
  PATTERNS
} from '../../core/index.js';
import { chipClass } from '../control-classes.js';
import { icon } from '../icon.js';
import { renderOwned } from '../render-owned.js';
import { toggleHardMovements } from './quick-bar.js';

let showAllEquipment = false;
let gridDirty = true;
// Every visible render draws the grid from scratch (as the old innerHTML did),
// so each card gets a fresh canvas to register with the animator.
let gridGeneration = 0;

export const isShowingAllEquipment = () => showAllEquipment;
export const setShowAllEquipment = (value) => {
  showAllEquipment = Boolean(value);
};
export const isMovementGridDirty = () => gridDirty;

/**
 * The movements the matrix lists: every movement with "show all" on, else those
 * the enabled equipment allows.
 * @param {object} state AppState
 */
export function getMatrixSourceMovements(state) {
  return showAllEquipment ? MOVEMENTS_DB : state.getAvailableMovementsByEquipment();
}

const matchesFilters = (state, m) => {
  const catMatch = state.activeMatrixCategory === 'ALL' || m.pattern === state.activeMatrixCategory;
  const diffMatch = state.activeDiffFilter === 'ALL' || m.difficulty === state.activeDiffFilter;
  return catMatch && diffMatch;
};

const movementCard = (state, mov, availableIdSet) => {
  const isIncluded = !state.excludedMovements.has(mov.id);
  const isAvailableInPool = availableIdSet.has(mov.id);
  const eqName = EQUIPMENT_CATALOG.find((e) => e.id === mov.equipment)?.name || 'Bodyweight';

  return html`
              <div
                data-mov-card=${mov.id}
                class="relative group rounded-xl p-2 flex flex-col gap-2 transition cursor-pointer select-none hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                  isIncluded && isAvailableInPool ? '' : 'opacity-60 grayscale'
                }"
              >
                <div class="w-full aspect-square rounded-lg bg-zinc-100 dark:bg-zinc-950 overflow-hidden relative">
                  <canvas
                    data-matrix-pose=${mov.poseType}
                    width="220"
                    height="220"
                    class="w-full h-full block"
                  ></canvas>
                  <input
                    type="checkbox"
                    data-mov-toggle=${mov.id}
                    ?checked=${isIncluded}
                    aria-label="Include ${mov.name}"
                    class="absolute top-2 right-2 w-5 h-5 rounded accent-zinc-950 dark:accent-sky-400 cursor-pointer pointer-events-none"
                  />
                </div>

                <div class="min-w-0 flex-1">
                  <div class="text-sm font-semibold text-zinc-950 dark:text-zinc-50 break-words leading-snug" title=${mov.name}>
                    ${mov.name}
                  </div>
                  <div class="flex flex-wrap gap-x-2 text-xs text-zinc-600 dark:text-zinc-400 leading-snug">
                    <span>${eqName}</span>
                    ${mov.load ? html`<span>${mov.load}</span>` : nothing}
                    ${mov.difficulty === 'hard' ? html`<span class="font-semibold text-zinc-950 dark:text-zinc-50">Rx+</span>` : nothing}
                  </div>
                </div>
                <button
                  type="button"
                  data-demo-mov=${mov.id}
                  aria-label="Form and scaling for ${mov.name}"
                  class="touch-target self-start -ml-2 h-9 px-2 rounded-lg text-sm font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center gap-1 transition"
                >
                  <span>Form</span>
                  ${icon('chevron-right', 'w-4 h-4')}
                </button>
              </div>
            `;
};

const noMatches = () => html`
            <div class="col-span-full text-center py-8 text-sm text-zinc-600 dark:text-zinc-400">
              No movements match this filter${showAllEquipment ? '' : ' with your equipment'}.
            </div>
          `;

function renderHardSwitch(state, activePool) {
  const activeHard = activePool.filter((m) => m.difficulty === 'hard');
  const hardSwitch = document.getElementById('toggleHardSwitch');
  const hardKnob = document.getElementById('toggleHardKnob');

  if (hardSwitch && hardKnob) {
    const isOn = state.includeHardMovements && activeHard.length > 0;
    hardSwitch.setAttribute('aria-checked', isOn ? 'true' : 'false');
    if (isOn) {
      hardSwitch.className =
        'relative inline-flex h-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out bg-zinc-950 dark:bg-volt';
      hardKnob.className =
        'pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white dark:bg-zinc-950 shadow transition duration-200 ease-in-out translate-x-6';
    } else {
      hardSwitch.className =
        'relative inline-flex h-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out bg-zinc-300 dark:bg-zinc-700';
      hardKnob.className =
        'pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ease-in-out translate-x-0';
    }
  }
}

function renderFilters(state) {
  const showAllMovBtn = document.getElementById('toggleShowAllMovementsBtn');
  if (showAllMovBtn) {
    showAllMovBtn.setAttribute('aria-pressed', String(showAllEquipment));
    showAllMovBtn.className = chipClass(showAllEquipment);
  }

  const tabsEl = document.getElementById('matrixCategoryTabs');
  if (tabsEl) {
    const categories = [{ id: 'ALL', label: 'All' }, ...Object.values(PATTERNS)];
    renderOwned(
      categories.map(
        (cat) => html`
          <button
            data-mcat=${cat.id}
            class="mcat-btn ${chipClass(state.activeMatrixCategory === cat.id)}"
          >${cat.label}</button>
        `
      ),
      tabsEl
    );
  }

  document.querySelectorAll('.diff-filter-btn').forEach((btn) => {
    const key = btn.dataset.difffilter;
    const active = key === state.activeDiffFilter;
    btn.className = `diff-filter-btn ${chipClass(active)}`;
  });
}

/** Drop the grid's cards and canvases (the movements tab is hidden). */
export function clearMovementGrid() {
  const gridEl = document.getElementById('movementAnimatedGrid');
  if (gridEl) {
    BiomechanicalStickAnimator.unregisterCanvasesIn(gridEl);
    renderOwned(nothing, gridEl);
  }
  gridDirty = true;
}

/**
 * Draw the matrix for `state`. The card grid is drawn only when `gridVisible`
 * (the advanced modal is open on the movements tab); otherwise it is cleared.
 * @param {object} state AppState
 * @param {object} opts
 * @param {boolean} opts.gridVisible
 */
export function renderMovementMatrix(state, { gridVisible }) {
  const availableByEq = state.getAvailableMovementsByEquipment();
  const availableIdSet = new Set(availableByEq.map((m) => m.id));
  const sourceMovements = getMatrixSourceMovements(state);
  const activePool = state.getActiveMovementPool();

  renderHardSwitch(state, activePool);
  renderFilters(state);

  const gridEl = document.getElementById('movementAnimatedGrid');
  if (!gridEl) return;
  if (!gridVisible) {
    clearMovementGrid();
    return;
  }

  BiomechanicalStickAnimator.unregisterCanvasesIn(gridEl);
  const filteredMovements = sourceMovements.filter((m) => matchesFilters(state, m));
  let content;
  if (filteredMovements.length === 0) {
    content = noMatches();
  } else {
    content = filteredMovements.map((mov) => movementCard(state, mov, availableIdSet));
  }
  gridGeneration += 1;
  renderOwned(keyed(gridGeneration, content), gridEl);

  if (filteredMovements.length > 0) {
    gridEl.querySelectorAll('canvas[data-matrix-pose]').forEach((canvas) => {
      BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.matrixPose, {
        mode: 'static'
      });
    });
  }
  gridDirty = false;
}

/**
 * Wire the hard-movement switch, filters, show-all toggle,
 * select/clear visible and the card grid.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {() => object} deps.getState returns AppState
 */
export function bindMovementMatrix({ ui, getState }) {
  // Global Hard Movements Switch inside Advanced Modal
  document.getElementById('toggleHardSwitch').addEventListener('click', () => {
    toggleHardMovements(getState());
    ui.renderMovementMatrix();
    ui.markWodOutdated(true);
  });

  // Matrix Category & Difficulty Sub-Filter Tabs
  document.getElementById('matrixCategoryTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.mcat-btn');
    if (!btn) return;
    getState().activeMatrixCategory = btn.dataset.mcat;
    ui.renderMovementMatrix();
  });

  document.querySelectorAll('.diff-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      getState().activeDiffFilter = btn.dataset.difffilter;
      ui.renderMovementMatrix();
    });
  });

  // Movement Card Selection & Form Modal inside Animated Grid
  document.getElementById('movementAnimatedGrid').addEventListener('click', (e) => {
    const cuesBtn = e.target.closest('[data-demo-mov]');
    if (cuesBtn) {
      e.stopPropagation();
      ui.openMovementDemoModal(cuesBtn.dataset.demoMov);
      return;
    }
    const card = e.target.closest('[data-mov-card]');
    if (card) {
      const state = getState();
      const movId = card.dataset.movCard;
      if (state.excludedMovements.has(movId)) {
        state.excludedMovements.delete(movId);
        const mov = MOVEMENTS_DB.find((m) => m.id === movId);
        if (mov && mov.difficulty === 'hard') state.includeHardMovements = true;
      } else {
        state.excludedMovements.add(movId);
      }
      state.saveToStorage();
      ui.renderMovementMatrix();
      ui.markWodOutdated(true);
    }
  });

  // Toggle Showing All Movements vs Active-Gear Movements in Matrix
  const showAllMovBtn = document.getElementById('toggleShowAllMovementsBtn');
  if (showAllMovBtn) {
    showAllMovBtn.addEventListener('click', () => {
      showAllEquipment = !showAllEquipment;
      ui.renderMovementMatrix();
    });
  }

  // Select Visible / Clear Visible
  const setVisibleIncluded = (included) => {
    const state = getState();
    getMatrixSourceMovements(state)
      .filter((m) => matchesFilters(state, m))
      .forEach((m) => {
        if (included) state.excludedMovements.delete(m.id);
        else state.excludedMovements.add(m.id);
      });
    state.saveToStorage();
    ui.renderMovementMatrix();
    ui.markWodOutdated(true);
  };
  document
    .getElementById('enableAllMovementsBtn')
    .addEventListener('click', () => setVisibleIncluded(true));
  document
    .getElementById('disableAllMovementsBtn')
    .addEventListener('click', () => setVisibleIncluded(false));
}
