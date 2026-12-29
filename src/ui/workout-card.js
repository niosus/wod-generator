// Workout card: the rolled WOD's title, its movement rows, the intensity switch and the
// coach's notes. Rendered with lit-html; see README.md. A row's templates are in workout-row.js.
import { render } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import { BiomechanicalStickAnimator, MOVEMENTS_DB, WorkoutGenerator } from '../core/index.js';
import { giveFocus } from './focus.js';
import { prescriptionLine, titleCase } from './labels.js';
import { animateHeight, flip, MS, play, reducedMotion, stop } from './motion.js';
import { renderOwned } from './render-owned.js';
import { setRollingText } from './rolling-number.js';
import { segmented } from './segmented.js';
import { createSwapHistory } from './swap-history.js';
import { emptyListTemplate, optionsOf, wodRowTemplate } from './workout-row.js';

// Render state of the movement list. `generation` changes on every new workout so
// lit rebuilds the rows (and their entry animation replays) instead of patching
// them. `rowOpts[i]` holds per-row render options; `rowTemplates[i]` caches each
// row's last template so updating one row leaves the others untouched. `open` is the
// one row with a question open; `leaving` has the options of rows that are closing,
// which stay as they were until the row has closed over them.
const list = {
  wod: null,
  generation: 0,
  rowOpts: [],
  rowTemplates: [],
  /** @type {{ idx: number, question: import('./workout-row.js').Question, options: object[] } | null} */
  open: null,
  /** @type {Map<number, import('./workout-row.js').OpenOptions>} */
  leaving: new Map()
};
let hasRenderedIntensityOnce = false;

/** The swaps of the shown workout, for Undo. */
const history = createSwapHistory();

const getListEl = () => document.getElementById('wodMovementsList');
const getRowEl = (listEl, idx) => listEl.querySelector(`[data-wod-row-index="${idx}"]`);

/** Fade in the new text of an element whose text just changed. */
const fadeIn = (el) => play(el, [{ opacity: 0.2 }, { opacity: 1 }], { ms: MS.quick, key: 'text' });

/**
 * Set the text of an element that lit does NOT own, fading it in when it changes.
 * Never use this on text inside a lit-rendered subtree: setting textContent there
 * removes lit's markers.
 */
export function animateTextUpdate(el, nextText) {
  if (!el || el.textContent === nextText) return;
  el.textContent = nextText;
  fadeIn(el);
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderList(listEl) {
  const content = list.wod?.items.length ? list.rowTemplates : emptyListTemplate();
  render(keyed(list.generation, content), listEl);
  BiomechanicalStickAnimator.pruneDetachedCanvases();
}

function refreshRowTemplate(idx) {
  const item = list.wod.items[idx];
  if (list.open?.idx === idx) {
    const options = optionsOf(item, list.open.question);
    list.open = options.length > 0 ? { ...list.open, options } : null;
  }
  const open = list.open?.idx === idx ? list.open : (list.leaving.get(idx) ?? null);
  const undo = history.lastRow() === idx;
  list.rowTemplates[idx] = wodRowTemplate(item, idx, { ...list.rowOpts[idx], open, undo });
}

const INTENSITY_OPTIONS = [
  ['moderate', 'Moderate'],
  ['standard', 'Standard'],
  ['high', 'High']
].map(([value, label]) => ({
  value,
  label,
  attrs: { class: 'wod-intensity-choice-btn', 'data-wod-intensity': value }
}));

// The tier last shown: kept while the panel closes, so its thumb stays put.
let shownTier = 'standard';

/** Show or hide the post-roll intensity switch and mark the active tier. */
export function renderWodIntensityControl(wod) {
  const panel = document.getElementById('wodIntensityPanel');
  const host = document.getElementById('wodIntensityChoiceGrid');
  if (!panel || !host) return;

  const isEmpty = !wod || !Array.isArray(wod.items) || wod.items.length === 0;
  const shouldHide = Boolean(!wod || wod.isBenchmark || isEmpty);

  const applyVisibility = () => {
    panel.classList.toggle('is-collapsed', shouldHide);
    panel.setAttribute('aria-hidden', shouldHide ? 'true' : 'false');
  };

  if (!hasRenderedIntensityOnce) {
    hasRenderedIntensityOnce = true;
    panel.style.transition = 'none';
    applyVisibility();
    void panel.offsetHeight;
    panel.style.transition = '';
  } else {
    applyVisibility();
  }

  if (!shouldHide) shownTier = WorkoutGenerator.normalizeIntensity(wod.intensity);
  renderOwned(
    segmented({
      name: 'intensity',
      label: 'Workout intensity',
      value: shownTier,
      options: INTENSITY_OPTIONS,
      role: 'radiogroup',
      disabled: shouldHide
    }),
    host
  );
}

/** Draw the still figures of the options inside `root`. */
function drawChoicePoses(root) {
  root.querySelectorAll('canvas[data-choice-pose]').forEach((canvas) => {
    BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.choicePose, {
      mode: 'static'
    });
  });
}

/** Render a freshly rolled (or shared) workout into the card. */
export function renderWorkoutCard(wod, { animate = true, playPreview = true } = {}) {
  const cardContainer = document.getElementById('wodCardContainer');
  if (animate && cardContainer) {
    cardContainer.classList.remove('wod-card-refresh');
    void cardContainer.offsetWidth;
    cardContainer.classList.add('wod-card-refresh');
  }

  document.getElementById('wodTitle').textContent = titleCase(wod.title);
  setRollingText(document.getElementById('wodPrescriptionHeader'), prescriptionLine(wod), {
    animate: false
  });

  document.getElementById('wodStimulusText').textContent = wod.stimulus;
  document.getElementById('wodLogicText').textContent = wod.logic;

  renderWodIntensityControl(wod);

  const listEl = getListEl();
  BiomechanicalStickAnimator.unregisterCanvasesIn(listEl);
  list.wod = wod;
  history.clear();
  list.generation += 1;
  list.open = null;
  list.leaving = new Map();
  list.rowOpts = wod.items.map((_, index) =>
    animate ? { animated: true, delayStyle: `animation-delay: ${index * 90}ms;` } : {}
  );
  list.rowTemplates = [];
  wod.items.forEach((_, idx) => {
    refreshRowTemplate(idx);
  });
  renderList(listEl);

  listEl.querySelectorAll('canvas[data-ik-pose]').forEach((canvas) => {
    BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.ikPose, {
      mode: playPreview ? 'preview' : 'static'
    });
  });
  drawChoicePoses(listEl);
}

/** How long a changed row stays tinted. Longer than what moves, to be seen after it. */
const CHANGED_MS = 700;

// Texts that fade in when they change. The reps roll instead (rolling-number.js).
const FADE_TARGETS = [
  '[data-wod-emom-badge]',
  '[data-wod-load-badge]',
  '[data-wod-prescription-text]',
  '[data-wod-option-text]'
].join();

/** Re-render every row and fade in the texts that changed, except in `quietRow`. */
function refreshAllRows(listEl, quietRow = null) {
  const before = [...listEl.querySelectorAll(FADE_TARGETS)]
    .filter((el) => !quietRow?.contains(el))
    .map((el) => [el, el.textContent.trim()]);

  list.wod.items.forEach((_, idx) => {
    refreshRowTemplate(idx);
  });
  renderList(listEl);
  drawChoicePoses(listEl);

  for (const [el, text] of before) {
    if (el.isConnected && el.textContent.trim() !== text) fadeIn(el);
  }
}

/**
 * Re-scale the shown workout to another intensity tier and animate what changed.
 * Returns true when the workout changed (so the caller refreshes the timer).
 */
export function applyWodIntensity(wod, tier) {
  if (!wod || wod.isBenchmark || !Array.isArray(wod.items) || wod.items.length === 0) return false;

  const normalized = WorkoutGenerator.normalizeIntensity(tier);
  if (wod.intensity === normalized) {
    renderWodIntensityControl(wod);
    return false;
  }

  WorkoutGenerator.rescaleWodIntensity(wod, normalized);

  setRollingText(document.getElementById('wodPrescriptionHeader'), prescriptionLine(wod));

  const listEl = getListEl();
  if (listEl && list.wod === wod) {
    refreshAllRows(listEl);
  }

  renderWodIntensityControl(wod);
  return true;
}

// ---------------------------------------------------------------------------
// Opening and changing rows
// ---------------------------------------------------------------------------

/**
 * Run `change`, then move each of `rows` from its old height to its new one.
 * `animateHeight` measures before and after its change, so the calls are nested: every row
 * is measured around the same single `change`.
 */
function moveHeights(rows, change) {
  const moves = [];
  const measureAround = (inner, row) => () => {
    moves.push(animateHeight(row, inner));
  };
  rows.reduce(measureAround, change)();
  return Promise.all(moves);
}

const elementsAfter = (el) => {
  const siblings = [...el.parentElement.children];
  return siblings.slice(siblings.indexOf(el) + 1);
};

/** Bring a row into view, between the top buttons and the bottom bar. */
const showRow = (rowEl) =>
  rowEl.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'instant' : 'smooth' });

/** Close the open row. Its options stay to be seen until `dropLeaving`. */
function closeOpenRow() {
  if (!list.open) return;
  list.leaving.set(list.open.idx, { ...list.open, leaving: true });
  list.open = null;
}

/** Fade out the options of the rows that close now, and take them away after `closed`. */
function dropLeaving(listEl, indexes, closed) {
  for (const idx of indexes) {
    const leaving = list.leaving.get(idx);
    if (!leaving) continue;
    const panel = getRowEl(listEl, idx).querySelector('.wod-options');
    play(panel, [{ opacity: 1 }, { opacity: 0 }], { ms: MS.quick, key: 'options' });
    closed.then(() => {
      // Unless the row was opened again, or the workout is another one.
      if (list.leaving.get(idx) !== leaving) return;
      list.leaving.delete(idx);
      refreshRowTemplate(idx);
      renderList(listEl);
    });
  }
}

/**
 * Open a row for the options that answer one of its questions. One row is open at a time.
 * @param {object} wod
 * @param {number | null} idx null closes the open row
 * @param {import('./workout-row.js').Question} [question]
 */
export function openRowQuestion(wod, idx, question = 'scale') {
  const listEl = getListEl();
  if (!listEl || list.wod !== wod) return;
  const opens = idx !== null && optionsOf(wod.items[idx], question).length > 0;
  const indexes = [...new Set([list.open?.idx, opens ? idx : undefined])].filter(
    (i) => i !== undefined
  );
  if (opens && list.open?.idx === idx && list.open.question === question) return;

  const rows = indexes.map((i) => getRowEl(listEl, i));
  const moved = moveHeights(rows, () => {
    closeOpenRow();
    if (opens) {
      list.leaving.delete(idx);
      list.open = { idx, question, options: [] };
    }
    indexes.forEach(refreshRowTemplate);
    renderList(listEl);
    if (!opens) return;
    // Scroll to where the row will be, while it grows. A height that still moves hides that.
    for (const row of rows) stop(row, 'height');
    showRow(getRowEl(listEl, idx));
  });
  dropLeaving(listEl, indexes, moved);
  if (!opens) return;
  const panel = getRowEl(listEl, idx).querySelector('.wod-options');
  drawChoicePoses(panel);
  play(
    panel,
    [
      { opacity: 0, transform: 'translateY(-4px)' },
      { opacity: 1, transform: 'none' }
    ],
    { key: 'options' }
  );
}

/** What says that the user moves the page. */
const USER_MOVES = ['wheel', 'touchmove', 'pointerdown'];

/**
 * Once the row has closed, bring it back if it is out of the window: Safari gives up on the
 * scrolling when the page gets shorter under it. Not if the user has moved the page since.
 */
function showAgain(rowEl, closed) {
  let moved = false;
  const note = () => {
    moved = true;
  };
  for (const type of USER_MOVES) window.addEventListener(type, note, { passive: true });
  closed.then(() => {
    for (const type of USER_MOVES) window.removeEventListener(type, note);
    const { top, bottom } = rowEl.getBoundingClientRect();
    if (!moved && (bottom < 0 || top > window.innerHeight)) showRow(rowEl);
  });
}

/**
 * Re-render one row after its movement changed (swap, scale, ladder), and the other rows
 * with it: a swap can change their reps and what they offer. Everything is there at once;
 * what moves afterwards only shows what changed. `onUpdated` runs before that.
 */
export function updateWodRow(wod, idx, { onUpdated } = {}) {
  const listEl = getListEl();
  if (!listEl || list.wod !== wod) return;
  const rowEl = getRowEl(listEl, idx);
  if (!rowEl) return;

  let closed;
  const wasOpen = list.open?.idx === idx;
  const draw = () => {
    if (wasOpen) closeOpenRow();
    refreshAllRows(listEl, rowEl);
    setRollingText(document.getElementById('wodPrescriptionHeader'), prescriptionLine(wod));
    const canvas = rowEl.querySelector('canvas[data-ik-pose]');
    BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.ikPose, { mode: 'preview' });
    onUpdated?.();
    if (!wasOpen) return;
    stop(rowEl, 'height');
    showRow(rowEl);
  };
  // The row's own height moves what is below it. Other rows may change theirs at once.
  flip([...listEl.children, ...elementsAfter(listEl)], () => {
    closed = moveHeights([rowEl], draw);
  });
  dropLeaving(listEl, [idx], closed);
  if (wasOpen) showAgain(rowEl, closed);

  const comeIn = [
    { opacity: 0, transform: 'translateY(8px)' },
    { opacity: 1, transform: 'none' }
  ];
  for (const el of rowEl.querySelectorAll('.wod-row-open > .wod-figure, .wod-row-text')) {
    play(el, comeIn);
  }
  const asks = rowEl.querySelector('.wod-row-asks');
  if (asks) play(asks, [{ opacity: 0 }, { opacity: 1 }], { key: 'asks' });
  // Else a second change starts from the faded tint.
  stop(rowEl, 'changed');
  play(
    rowEl,
    [
      { backgroundColor: 'var(--row-changed)' },
      { backgroundColor: 'var(--row-rest, transparent)' }
    ],
    { ms: CHANGED_MS, key: 'changed' }
  );
}

/** Swap row `idx` to another movement and refresh the workout metadata. */
function swapRowMovement(wod, idx, movement, repVal) {
  history.push(wod, idx);
  const item = wod.items[idx];
  item.movement = movement;
  if (repVal !== undefined) item.customScheme = repVal;
  delete item.benchmarkCustomLabel;
  WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
  WorkoutGenerator.renameAfterSwap(wod);
}

/**
 * Put the movement picked on a progression ladder into row `idx`, converting a
 * custom rep scheme to the new movement. Returns true when the row changed.
 */
export function applyLadderMovementToWod(wod, idx, targetMovId) {
  if (idx === null || idx === undefined || !wod || !wod.items || !wod.items[idx]) return false;

  const targetMov = MOVEMENTS_DB.find((m) => m.id === targetMovId);
  if (!targetMov) return false;

  history.push(wod, idx);
  const currentItem = wod.items[idx];
  let nextCustomScheme = null;
  if (currentItem.customScheme !== null && currentItem.customScheme !== undefined) {
    const context = WorkoutGenerator.buildWodContext(wod);
    nextCustomScheme = WorkoutGenerator.convertCustomScheme(
      currentItem.movement,
      targetMov,
      currentItem.formatKey || wod.format,
      currentItem.customScheme,
      context
    );
  }

  currentItem.movement = targetMov;
  currentItem.customScheme = nextCustomScheme;
  delete currentItem.benchmarkCustomLabel;

  WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
  WorkoutGenerator.renameAfterSwap(wod);
  return true;
}

/**
 * Wire the card's clicks. `ui` is the UI facade: handlers go through its public
 * methods so the iOS wrapper and the rest of ui.js see the same behavior.
 * @param {object} deps
 * @param {() => object|null} deps.getWod the workout currently shown
 * @param {object} deps.ui the UI facade
 */
export function bindWorkoutCard({ getWod, ui }) {
  const intensityGrid = document.getElementById('wodIntensityChoiceGrid');
  if (intensityGrid) {
    intensityGrid.addEventListener('click', (e) => {
      const choiceBtn = e.target.closest('.wod-intensity-choice-btn');
      if (!choiceBtn || choiceBtn.disabled) return;
      ui.applyWodIntensity(choiceBtn.dataset.wodIntensity);
    });
  }

  const notesBtn = document.getElementById('wodCoachNotesBtn');
  notesBtn?.addEventListener('click', () => {
    const isOpen = notesBtn.getAttribute('aria-expanded') === 'true';
    notesBtn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
  });

  const listEl = getListEl();
  const pick = (idx, { movement, repVal }) => {
    const wod = getWod();
    swapRowMovement(wod, idx, movement, repVal);
    ui.updateWodRow(idx);
    // The option is gone, and with it the focus.
    giveFocus(getRowEl(listEl, idx).querySelector('[data-demo-mov]'));
  };

  const undo = () => {
    const idx = history.undo(getWod());
    if (idx === null) return;
    ui.updateWodRow(idx);
    // The button is gone or in another row.
    const rowEl = getRowEl(listEl, idx);
    giveFocus(rowEl.querySelector('[data-ask]') ?? rowEl.querySelector('[data-demo-mov]'));
  };

  listEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !list.open) return;
    const { idx, question } = list.open;
    openRowQuestion(list.wod, null);
    giveFocus(getRowEl(listEl, idx).querySelector(`[data-ask="${question}"]`));
  });

  // Open a question, take one of its options, or open the movement's details.
  listEl.addEventListener('click', (e) => {
    const wod = getWod();

    if (e.target.closest('[data-open-adv-from-empty]')) {
      ui.openAdvancedModal('equipment');
      return;
    }

    if (e.target.closest('[data-undo-swap]') && wod) {
      undo();
      return;
    }

    const askBtn = e.target.closest('[data-ask]');
    if (askBtn && wod) {
      const isOpen = askBtn.getAttribute('aria-expanded') === 'true';
      const idx = Number(askBtn.dataset.askIndex);
      openRowQuestion(wod, isOpen ? null : idx, askBtn.dataset.ask);
      return;
    }

    const swapBtn = e.target.closest('[data-swap-item-index]');
    if (swapBtn && wod) {
      const idx = Number(swapBtn.dataset.swapItemIndex);
      const options = optionsOf(wod.items[idx], 'gear');
      const option = options.find((o) => o.movement.id === swapBtn.dataset.swapMovId);
      if (option) pick(idx, option);
      return;
    }

    const scaleBtn = e.target.closest('[data-scale-item-index]');
    if (scaleBtn && wod) {
      const idx = Number(scaleBtn.dataset.scaleItemIndex);
      const [option] = optionsOf(wod.items[idx], 'scale');
      if (option) pick(idx, option);
      return;
    }

    const card = e.target.closest('[data-demo-mov]');
    if (card) {
      const rowIdx = card.dataset.wodRow !== undefined ? parseInt(card.dataset.wodRow, 10) : null;
      ui.openMovementDemoModal(card.dataset.demoMov, { wodRowIndex: rowIdx });
    }
  });
}
