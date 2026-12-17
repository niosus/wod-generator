// Advanced modal, rules and movements tabs: the hard-movement switch, skill
// presets, category and difficulty filters, the show-all toggle and the grid of
// movement cards with their stick-figure canvases.
import { html, nothing } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import {
  BiomechanicalStickAnimator,
  EQUIPMENT_CATALOG,
  MOVEMENTS_DB,
  PATTERNS,
  ProgressionEngine
} from '../../core/index.js';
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

/** @param {string} difficulty easy | normal | hard */
export function getDifficultyBadgeClass(difficulty) {
  if (difficulty === 'easy')
    return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  if (difficulty === 'hard')
    return 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30';
  return 'bg-volt-600/10 text-volt-700 dark:bg-volt/15 dark:text-volt border-volt-600/30 dark:border-volt/30';
}

/**
 * Label, classes and tooltip of a movement's difficulty badge (scale-down
 * movements get their own).
 * @param {object} mov
 */
export function getMovementBadgeMeta(mov) {
  const isRegression = Boolean(
    mov &&
      ProgressionEngine &&
      typeof ProgressionEngine.isRegressionMovement === 'function' &&
      ProgressionEngine.isRegressionMovement(mov.id)
  );
  if (isRegression) {
    return {
      label: 'SCALE-DOWN',
      cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
      title:
        'Scale-down movement — only generated when harder movements on its progression are unavailable'
    };
  }
  const diff = (mov && mov.difficulty) || 'normal';
  return {
    label: diff.toUpperCase(),
    cls: getDifficultyBadgeClass(diff),
    title: ''
  };
}

const matchesFilters = (state, m) => {
  const catMatch = state.activeMatrixCategory === 'ALL' || m.pattern === state.activeMatrixCategory;
  const diffMatch = state.activeDiffFilter === 'ALL' || m.difficulty === state.activeDiffFilter;
  return catMatch && diffMatch;
};

const gearTag = (isGearOff, isOptionalEq) => {
  if (isGearOff)
    return html`<span class="text-[8px] font-mono font-bold uppercase px-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-300 dark:border-zinc-700">Gear Off</span>`;
  if (isOptionalEq)
    return html`<span class="text-[8px] font-mono font-bold uppercase px-1 rounded bg-amber-600/15 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-600/35 dark:border-amber-500/30">OPT</span>`;
  return '';
};

const unilateralTag = (mov) =>
  mov.unilateral
    ? html`<span class="text-[8px] font-mono font-bold uppercase px-1 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/30 whitespace-nowrap shrink-0" title=${mov.unilateral === 'split' ? 'Split evenly Left & Right' : 'Alternate Left & Right'}>${mov.unilateral === 'split' ? 'L/R Split' : 'Alt L/R'}</span>`
    : '';

const movementCard = (state, mov, availableIdSet) => {
  const isIncluded = !state.excludedMovements.has(mov.id);
  const isGearOff = state.equipmentStates[mov.equipment] === 'off';
  const isAvailableInPool = availableIdSet.has(mov.id);
  const patInfo = PATTERNS[mov.pattern];
  const eqName = EQUIPMENT_CATALOG.find((e) => e.id === mov.equipment)?.name || 'Bodyweight';
  const isOptionalEq = state.isEquipmentOptional(mov.equipment);

  return html`
              <div
                data-mov-card=${mov.id}
                class="relative group rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition cursor-pointer select-none ${
                  isIncluded && isAvailableInPool
                    ? 'bg-white dark:bg-zinc-950/80 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-volt/60 shadow-sm'
                    : 'bg-zinc-100/70 dark:bg-zinc-950/30 border-zinc-200/70 dark:border-zinc-800/60 opacity-60 hover:opacity-85 grayscale hover:grayscale-0'
                }"
              >
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${getDifficultyBadgeClass(
                    mov.difficulty
                  )}">${mov.difficulty.toUpperCase()}</span>

                  <div class="flex items-center gap-1">
                    ${gearTag(isGearOff, isOptionalEq)}
                    <input
                      type="checkbox"
                      data-mov-toggle=${mov.id}
                      ?checked=${isIncluded}
                      class="w-3.5 h-3.5 rounded accent-zinc-950 dark:accent-sky-400 cursor-pointer pointer-events-none"
                    />
                  </div>
                </div>

                <div class="w-full aspect-square rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center overflow-hidden relative">
                  <canvas
                    data-matrix-pose=${mov.poseType}
                    width="220"
                    height="220"
                    class="w-full h-full block"
                  ></canvas>
                </div>

                <div class="min-w-0 space-y-1">
                  <div class="text-xs font-bold text-zinc-950 dark:text-white break-words leading-snug min-h-[2rem]" title=${mov.name}>
                    ${mov.name}
                  </div>
                  <div class="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 break-words leading-tight">
                    ${eqName}${mov.load ? ` · ${mov.load}` : ''}
                  </div>
                  <div class="flex items-center justify-between gap-1 text-[10px]">
                    <div class="flex items-center gap-1 min-w-0">
                      <span class="text-[9px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap truncate ${patInfo.color}">
                        ${patInfo.label}
                      </span>
                      ${unilateralTag(mov)}
                    </div>
                    <button
                      data-demo-mov=${mov.id}
                      class="text-[10px] font-mono font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-volt flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 transition shrink-0"
                      title="View form cues & scaling progression"
                    >
                      <span>Cues</span>
                      ${icon('chevron-right', 'w-3 h-3')}
                    </button>
                  </div>
                </div>
              </div>
            `;
};

const hiddenMovementsBanner = (hiddenCount) => html`
            <div class="col-span-full flex flex-wrap items-center justify-between gap-2 bg-zinc-50 dark:bg-zinc-950/60 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">
              <span>${hiddenCount} movements with disabled equipment (e.g. Dumbbell / Barbell / Kettlebell) are hidden.</span>
              <button type="button" data-show-all-matrix-btn
                class="px-2.5 py-1 rounded-lg bg-zinc-950 dark:bg-volt text-white dark:text-zinc-950 font-mono font-bold text-[11px] hover:opacity-90 transition shrink-0">
                Show All ${MOVEMENTS_DB.length} Movements
              </button>
            </div>
          `;

const noMatches = () => html`
            <div class="col-span-full text-center py-8 text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl border border-zinc-200 dark:border-zinc-800 p-6">
              No movements match this filter${showAllEquipment ? '' : ' with your currently enabled equipment'}.
            </div>
          `;

function renderHardSwitch(state, availableByEq, activePool) {
  const availableHard = availableByEq.filter((m) => m.difficulty === 'hard');
  const activeHard = activePool.filter((m) => m.difficulty === 'hard');
  const hardSwitch = document.getElementById('toggleHardSwitch');
  const hardKnob = document.getElementById('toggleHardKnob');
  const hardBadge = document.getElementById('hardCountBadge');

  if (hardBadge) hardBadge.textContent = `${activeHard.length} / ${availableHard.length} Active`;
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

  const allNormalActive = availableByEq
    .filter((m) => m.difficulty === 'normal')
    .every((m) => !state.excludedMovements.has(m.id));
  const noHardActive = activeHard.length === 0;
  const allHardActive = availableHard.length > 0 && activeHard.length === availableHard.length;

  let activeSkillPreset = 'custom';
  if (allNormalActive && noHardActive) activeSkillPreset = 'normal_only';
  else if (allNormalActive && allHardActive) activeSkillPreset = 'all_enabled';

  document.querySelectorAll('.skill-preset-btn').forEach((btn) => {
    const isMatch = btn.dataset.skillpreset === activeSkillPreset;
    btn.className = `skill-preset-btn py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold border transition ${
      isMatch
        ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-volt/20 dark:border-volt dark:text-volt'
        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
    }`;
  });
}

function renderFilters(state, sourceMovements) {
  const showAllMovBtn = document.getElementById('toggleShowAllMovementsBtn');
  if (showAllMovBtn) {
    showAllMovBtn.textContent = showAllEquipment
      ? `Showing All (${MOVEMENTS_DB.length})`
      : `Show All ${MOVEMENTS_DB.length} Movements`;
    showAllMovBtn.className = `px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition ${
      showAllEquipment
        ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-volt dark:text-zinc-950 dark:border-volt'
        : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700'
    }`;
  }

  const tabsEl = document.getElementById('matrixCategoryTabs');
  if (tabsEl) {
    const categories = [
      { id: 'ALL', label: `All (${sourceMovements.length})` },
      ...Object.values(PATTERNS).map((pat) => {
        const count = sourceMovements.filter((m) => m.pattern === pat.id).length;
        return { id: pat.id, label: `${pat.label} (${count})` };
      })
    ];
    renderOwned(
      categories.map(
        (cat) => html`
          <button
            data-mcat=${cat.id}
            class="mcat-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold transition whitespace-nowrap shrink-0 border ${
              state.activeMatrixCategory === cat.id
                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-volt dark:text-zinc-950 dark:border-volt'
                : 'bg-zinc-100 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white border-zinc-200 dark:border-zinc-800'
            }"
          >${cat.label}</button>
        `
      ),
      tabsEl
    );
  }

  document.querySelectorAll('.diff-filter-btn').forEach((btn) => {
    const key = btn.dataset.difffilter;
    const active = key === state.activeDiffFilter;
    btn.className = `diff-filter-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold border transition ${
      active
        ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-volt dark:text-zinc-950 dark:border-volt'
        : 'bg-zinc-100 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:text-zinc-950 dark:hover:text-white'
    }`;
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

  const activeSummaryEl = document.getElementById('activePoolSummary');
  if (activeSummaryEl) {
    activeSummaryEl.textContent = `${activePool.length}/${availableByEq.length}`;
  }

  renderHardSwitch(state, availableByEq, activePool);
  renderFilters(state, sourceMovements);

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
    content = [
      filteredMovements.map((mov) => movementCard(state, mov, availableIdSet)),
      !showAllEquipment && availableByEq.length < MOVEMENTS_DB.length
        ? hiddenMovementsBanner(MOVEMENTS_DB.length - availableByEq.length)
        : nothing
    ];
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
 * Wire the hard-movement switch, skill presets, filters, show-all toggle,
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

  // Quick Skill Filter Preset Buttons
  document.querySelectorAll('.skill-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const state = getState();
      const preset = btn.dataset.skillpreset;
      if (preset === 'normal_only') {
        state.includeHardMovements = false;
        state.excludedMovements.clear();
        MOVEMENTS_DB.forEach((m) => {
          if (m.difficulty === 'hard') state.excludedMovements.add(m.id);
        });
      } else if (preset === 'all_enabled') {
        state.includeHardMovements = true;
        state.excludedMovements.clear();
      } else if (preset === 'custom') {
        ui.switchAdvancedTab('movements');
        return;
      }
      state.saveToStorage();
      ui.renderMovementMatrix();
      ui.markWodOutdated(true);
    });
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

  // Movement Card Selection & Cues Modal inside Animated Grid
  document.getElementById('movementAnimatedGrid').addEventListener('click', (e) => {
    const showAllBannerBtn = e.target.closest('[data-show-all-matrix-btn]');
    if (showAllBannerBtn) {
      showAllEquipment = true;
      ui.renderMovementMatrix();
      return;
    }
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
