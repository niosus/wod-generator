// Workout card: the rolled WOD's header, intensity switch, movement rows and
// alternative-gear chips. Rendered with lit-html; see README.md.
import { html, nothing, render } from 'lit-html';
import { classMap } from 'lit-html/directives/class-map.js';
import { keyed } from 'lit-html/directives/keyed.js';
import {
  BiomechanicalStickAnimator,
  EQUIPMENT_CATALOG,
  gearNames,
  MOVEMENTS_DB,
  WorkoutGenerator
} from '../core/index.js';
import { icon } from './icon.js';
import {
  plainPrescription,
  rowReps,
  sentenceCase,
  unnamedGear,
  withoutInterval,
  workoutKindLabel
} from './labels.js';
import { MS, play } from './motion.js';
import { renderOwned } from './render-owned.js';
import { segmented } from './segmented.js';
import { rolling } from './rolling-number.js';

// Render state of the movement list. `generation` changes on every new workout so
// lit rebuilds the rows (and their entry animation replays) instead of patching
// them. `rowOpts[i]` holds per-row render options; `rowTemplates[i]` caches each
// row's last template so updating one row leaves the others untouched.
const list = {
  wod: null,
  generation: 0,
  rowOpts: [],
  rowTemplates: []
};
let hasRenderedIntensityOnce = false;

const getListEl = () => document.getElementById('wodMovementsList');
const getOptionsBarEl = () => document.getElementById('wodOptionsBar');
/** The gear a row's swaps are for: of a bench press, maybe only the bench. */
const uncertainGearName = ({ movement, uncertainGear }) =>
  uncertainGear?.length > 0
    ? EQUIPMENT_CATALOG.filter((e) => uncertainGear.includes(e.id))
        .map((e) => e.name)
        .join(' or ')
    : gearNames(movement);
const getRowEl = (listEl, idx) =>
  listEl.querySelector(`[data-wod-row-index="${idx}"]`) || listEl.children[idx];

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
// Templates
// ---------------------------------------------------------------------------

function altOptionsOf(item) {
  if (item.alternativeOptions && item.alternativeOptions.length > 0) return item.alternativeOptions;
  return item.alternative ? [item.alternative] : [];
}

// One group of tiles per reason to change the movement (see DESIGN.md). The color marks
// the reason: the group's question, and the figure and badge of each choice that answers it.
const TONES = {
  easier: {
    icon: 'arrow-down',
    figure: 'ring-emerald-700 dark:ring-emerald-400',
    badge: 'bg-emerald-700 dark:bg-emerald-400',
    text: 'text-emerald-800 dark:text-emerald-300',
    hover: 'hover:bg-emerald-50'
  },
  optionalGear: {
    icon: 'repeat',
    figure: 'ring-orange-700 dark:ring-orange-400',
    badge: 'bg-orange-700 dark:bg-orange-400',
    text: 'text-orange-800 dark:text-orange-300',
    hover: 'hover:bg-orange-50'
  },
  missingGear: {
    icon: 'repeat',
    figure: 'ring-rose-700 dark:ring-rose-400',
    badge: 'bg-rose-700 dark:bg-rose-400',
    text: 'text-rose-700 dark:text-rose-300',
    hover: 'hover:bg-rose-50'
  }
};
const gearTone = (item) => (item.isMissingGear ? TONES.missingGear : TONES.optionalGear);

const tileClass = (tone) =>
  `relative w-full min-w-0 sm:min-h-[4.5rem] p-2 rounded-xl flex items-center gap-3 text-left text-sm leading-snug bg-white dark:bg-zinc-900 dark:hover:bg-zinc-950/70 text-zinc-950 dark:text-zinc-50 transition ${tone.hover}`;

/** The movement's figure at the start of a tile. */
const tileFigureTemplate = (tone, movement) =>
  movement?.poseType
    ? html`<div class="w-11 h-11 rounded-lg bg-white dark:bg-zinc-950 ring-2 shrink-0 overflow-hidden ${tone.figure}">
            <canvas data-choice-pose=${movement.poseType} width="44" height="44" class="w-11 h-11 block"></canvas>
          </div>`
    : nothing;

/** The group's icon on the corner of a tile. */
const tileBadgeTemplate = (tone) => html`<span
          class="absolute -top-1.5 -right-1.5 w-[18px] h-[18px] rounded-full flex items-center justify-center text-white dark:text-zinc-950 ${tone.badge}"
        >${icon(tone.icon, 'w-3 h-3')}</span>`;

/** The question above a group of tiles, with its close button. */
const blockHeaderTemplate = (tone, question, closeButton) => html`
        <div class="flex items-center justify-between gap-2 pl-1">
          <span class="inline-flex items-center gap-1.5 text-sm font-semibold ${tone.text}">
            ${icon(tone.icon, 'w-4 h-4 shrink-0')}
            ${question}
          </span>
          ${closeButton}
        </div>
`;

const CLOSE_CLASS =
  'w-11 h-11 rounded-xl inline-flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50 transition shrink-0';

export function altChipsTemplate(item, index) {
  return altOptionsOf(item).map((opt) => {
    const gear = opt.movement.equipment === 'bodyweight' ? 'No gear' : gearNames(opt.movement);
    return html`
        <button
          type="button"
          data-swap-item-index=${index}
          data-swap-mov-id=${opt.movement.id}
          class=${tileClass(gearTone(item))}
          title="Swap to ${withoutInterval(opt.text)}"
        >
          ${tileFigureTemplate(gearTone(item), opt.movement)}
          <div class="min-w-0 flex-1">
            <span class="block font-semibold break-words">${withoutInterval(opt.text)}</span>
            ${gear ? html`<span class="block text-xs text-zinc-600 dark:text-zinc-400">${gear}</span>` : nothing}
          </div>
          ${tileBadgeTemplate(gearTone(item))}
        </button>
      `;
  });
}

const RESTORE_CLASS =
  'touch-target inline-flex items-center gap-1.5 font-semibold hover:underline whitespace-nowrap';

/** Markers after a movement's gear: missing gear, or a way back to closed blocks. */
export function gearBadgeTemplate(item, index) {
  const gearName = uncertainGearName(item) || 'this gear';
  const altClosed = hasSwaps(item) && item.altDismissed;
  return html`
        ${
          item.isMissingGear && !altClosed
            ? html`<span class="font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap">Not in your gear</span>`
            : nothing
        }
        ${
          item.scaleDown && item.scaleDismissed
            ? html`<button
          type="button"
          data-restore-scale-index=${index}
          class="${RESTORE_CLASS} ${TONES.easier.text}"
          title="Show the easier version"
        >
          ${icon('arrow-down', 'w-4 h-4')}
          <span>Easier</span>
        </button>`
            : nothing
        }
        ${
          altClosed
            ? html`<button
          type="button"
          data-restore-alt-index=${index}
          class="${RESTORE_CLASS} ${gearTone(item).text}"
          title="Show swaps for ${gearName}"
        >
          ${icon('repeat', 'w-4 h-4')}
          <span>Swap</span>
        </button>`
            : nothing
        }
      `;
}

/** The "Too hard?" block with the easier version. */
function scaleSectionTemplate(item, index) {
  if (!item.scaleDown || item.scaleDismissed) return nothing;
  return html`
      <div data-wod-scale-section class="min-w-0">
        ${blockHeaderTemplate(
          TONES.easier,
          'Too hard?',
          html`<button
            type="button"
            data-dismiss-scale-index=${index}
            class=${CLOSE_CLASS}
            title="Hide the easier version"
            aria-label="Hide the easier version"
          >
            ${icon('x', 'w-4 h-4')}
          </button>`
        )}
        <button type="button" data-scale-item-index=${index} class=${tileClass(TONES.easier)}>
          ${tileFigureTemplate(TONES.easier, item.scaleDown.movement)}
          <span data-wod-scale-text class="min-w-0 flex-1 font-semibold break-words">${withoutInterval(item.scaleDown.text)}</span>
          ${tileBadgeTemplate(TONES.easier)}
        </button>
      </div>
    `;
}

/** The "No kettlebell?" block with its swaps. */
function altSectionTemplate(item, index) {
  if (!hasSwaps(item) || item.altDismissed) return nothing;
  return html`
      <div data-wod-alt-section class="min-w-0">
        ${blockHeaderTemplate(
          gearTone(item),
          `No ${uncertainGearName(item) || 'gear'}?`,
          html`<button
            type="button"
            data-dismiss-alt-index=${index}
            class=${CLOSE_CLASS}
            title="Hide swaps, I have this gear"
            aria-label="Hide swaps, I have this gear"
          >
            ${icon('x', 'w-4 h-4')}
          </button>`
        )}
        <div data-wod-alt-options class="grid gap-2 ${altOptionsOf(item).length > 1 ? 'sm:grid-cols-2' : ''}">${altChipsTemplate(item, index)}</div>
      </div>
    `;
}

const hasSwaps = (item) =>
  Boolean(item.isOptionalGear || item.isMissingGear) && altOptionsOf(item).length > 0;

const hasOpenBlock = (item) =>
  Boolean((item.scaleDown && !item.scaleDismissed) || (hasSwaps(item) && !item.altDismissed));
const hasClosedBlock = (item) =>
  Boolean((item.scaleDown && item.scaleDismissed) || (hasSwaps(item) && item.altDismissed));

/** The button below the list that hides every block, or shows them all again. */
function optionsButtonTemplate(items) {
  const open = items.some(hasOpenBlock);
  if (!open && !items.some(hasClosedBlock)) return nothing;
  return html`<button
      type="button"
      data-toggle-options=${open ? 'hide' : 'show'}
      class="h-11 inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50 active:opacity-70 transition"
      title="${open ? 'Hide' : 'Show'} all easier versions and swaps"
    >
      ${icon(open ? 'eye-off' : 'eye', 'w-4 h-4 shrink-0')}
      <span>${open ? 'Hide options' : 'Show options'}</span>
    </button>`;
}

/** The reps of a row. The reps per side, "(15 L/R)", get an element of their own. */
function repsBadgeTemplate(reps) {
  const [, total = reps, perSide] = reps.match(/^(.*) (\([^()]*L\/R\))$/) ?? [];
  // No spaces around the parts: the badge's text is exactly `reps`.
  return html`<span data-wod-reps-badge><span ${rolling(total)}></span>${
    perSide ? html` <span data-wod-per-side ${rolling(perSide)}></span>` : nothing
  }</span>`;
}

/**
 * One movement row.
 * @param {object} opts
 * @param {boolean} [opts.animated] play the staggered entry animation
 * @param {string} [opts.delayStyle] inline style with the animation delay
 */
export function wodRowTemplate(item, index, { animated = false, delayStyle } = {}) {
  const mov = item.movement;
  const isHard = mov.difficulty === 'hard';
  const reps = rowReps(item.repsDisplay);
  const altShown = hasSwaps(item) && !item.altDismissed;
  const gearName = altShown ? '' : unnamedGear(mov);
  const scaleSection = scaleSectionTemplate(item, index);
  const altSection = altSectionTemplate(item, index);
  // Closing a block puts a link on the details line; keep that line so nothing moves for it.
  const canClose = Boolean(item.scaleDown || hasSwaps(item));
  const blocks = [scaleSection, altSection].filter((section) => section !== nothing).length;
  // Side by side, every tile gets about the same width.
  const columns =
    altOptionsOf(item).length > 1 ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]' : 'sm:grid-cols-2';

  return html`
      <div
        data-wod-row-index=${index}
        class="group border border-transparent rounded-xl p-3 transition-[opacity,border-color,background-color] bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/75 ${classMap({ 'wod-item-animated': animated })}"
        style=${delayStyle ?? nothing}
      >
        <div class="flex items-center gap-3">
          <div
            data-demo-mov=${mov.id}
            data-wod-row=${index}
            class="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
          >
            <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white dark:bg-zinc-950 ring-2 ring-zinc-300 dark:ring-zinc-700 shrink-0 overflow-hidden">
              <canvas
                data-ik-pose=${mov.poseType}
                width="72"
                height="72"
                class="w-14 h-14 sm:w-16 sm:h-16 block"
              ></canvas>
            </div>

            <div class="min-w-0 flex-1">
              <div data-wod-row-meta class="flex flex-wrap items-center gap-x-3 text-base font-bold leading-snug text-zinc-950 dark:text-zinc-50">
                ${
                  item.emomMinuteBadge
                    ? html`<span data-wod-emom-badge class="whitespace-nowrap">${sentenceCase(item.emomMinuteBadge)}</span>`
                    : nothing
                }
                ${reps ? repsBadgeTemplate(reps) : nothing}
                ${
                  item.loadBadge
                    ? html`<span data-wod-load-badge class="whitespace-nowrap">${item.loadBadge}</span>`
                    : nothing
                }
              </div>

              <div data-wod-prescription-text class="text-base font-bold text-zinc-950 dark:text-zinc-50 break-words leading-snug">
                ${withoutInterval(item.prescriptionText)}
              </div>

              <div class="flex flex-wrap items-center gap-x-3 text-xs text-zinc-600 dark:text-zinc-400 leading-snug ${canClose ? 'min-h-5' : ''}">
                ${gearName ? html`<span>${gearName}</span>` : nothing}
                ${isHard ? html`<span class="font-semibold text-zinc-950 dark:text-zinc-50">Rx+</span>` : nothing}
                <span data-wod-gear-badge class="contents">${gearBadgeTemplate(item, index)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-demo-mov=${mov.id}
            data-wod-row=${index}
            class="touch-target shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-zinc-50 transition"
            aria-label="Form and scaling for ${mov.name}"
          >
            ${icon('chevron-right', 'w-4 h-4')}
          </button>
        </div>

        <div class="grid gap-x-4 gap-y-1 items-start ${blocks ? 'mt-1' : ''} ${blocks > 1 ? columns : ''}">
          ${scaleSection}
          ${altSection}
        </div>
      </div>
    `;
}

const emptyListTemplate = () => html`
        <div class="py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
          No movements are turned on. <button type="button" data-open-adv-from-empty class="underline font-semibold text-zinc-950 dark:text-volt">Choose equipment</button>
        </div>
      `;

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderList(listEl) {
  const content = list.wod?.items.length ? list.rowTemplates : emptyListTemplate();
  render(keyed(list.generation, content), listEl);
  const bar = getOptionsBarEl();
  if (bar) render(optionsButtonTemplate(list.wod?.items ?? []), bar);
}

function refreshRowTemplate(idx) {
  list.rowTemplates[idx] = wodRowTemplate(list.wod.items[idx], idx, list.rowOpts[idx]);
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

/** Draw the still figures of the replacement tiles inside `root`. */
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

  const category = workoutKindLabel(wod);
  const categoryEl = document.getElementById('wodBadgeType');
  categoryEl.textContent = category;
  categoryEl.classList.toggle('hidden', !category);
  document.getElementById('wodTitle').textContent = wod.title;
  document.getElementById('wodPrescriptionHeader').textContent = plainPrescription(wod);

  const clockLabel = WorkoutGenerator.getClockBadgeLabel(wod);
  const timeCapBadgeEl = document.getElementById('wodTimeCapBadge');
  const timeCapTextEl = document.getElementById('wodTimeCapText');
  if (timeCapTextEl) {
    if (animate) {
      animateTextUpdate(timeCapTextEl, clockLabel);
    } else {
      timeCapTextEl.textContent = clockLabel;
    }
  }
  if (timeCapBadgeEl) {
    timeCapBadgeEl.classList.toggle('hidden', !clockLabel);
  }

  document.getElementById('wodStimulusText').textContent = wod.stimulus;
  document.getElementById('wodLogicText').textContent = wod.logic;

  renderWodIntensityControl(wod);

  const listEl = getListEl();
  BiomechanicalStickAnimator.unregisterCanvasesIn(listEl);
  list.wod = wod;
  list.generation += 1;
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

// Texts that fade in when they change. The reps roll instead (rolling-number.js).
const FADE_TARGETS = [
  '[data-wod-emom-badge]',
  '[data-wod-load-badge]',
  '[data-wod-prescription-text]',
  '[data-wod-scale-text]'
].join();

/** Re-render every row and fade in the texts that changed, except in `quietRow`. */
function refreshAllRows(listEl, quietRow = null) {
  const before = [...listEl.querySelectorAll(FADE_TARGETS)]
    .filter((el) => !quietRow?.contains(el))
    .map((el) => [el, el.textContent.trim()]);
  const blocks = [...listEl.querySelectorAll(BLOCK_SELECTOR)];

  list.wod.items.forEach((_, idx) => {
    refreshRowTemplate(idx);
  });
  renderList(listEl);
  for (const el of blocks) {
    if (!el.isConnected) BiomechanicalStickAnimator.unregisterCanvasesIn(el);
  }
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

  animateTextUpdate(document.getElementById('wodPrescriptionHeader'), plainPrescription(wod));

  const listEl = getListEl();
  if (listEl && list.wod === wod) {
    refreshAllRows(listEl);
  }

  renderWodIntensityControl(wod);
  return true;
}

const BLOCK_SELECTOR = '[data-wod-scale-section], [data-wod-alt-section]';
const BLOCK_TIMING = {
  id: 'wod-block',
  duration: 220,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
};

/** Close (or bring back) the "No kettlebell?" block of one row, animated. */
export const toggleWodAltBar = (wod, idx, dismissed) =>
  toggleBlock('altDismissed', wod, idx, dismissed);

/** Close (or bring back) the "Too hard?" block of one row, animated. */
export const toggleWodScaleBar = (wod, idx, dismissed) =>
  toggleBlock('scaleDismissed', wod, idx, dismissed);

function toggleBlock(flag, wod, idx, dismissed) {
  if (!wod?.items?.[idx]) return;
  changeBlocks(wod, [idx], () => {
    wod.items[idx][flag] = dismissed;
    if (!wod.items.some(hasClosedBlock)) wod.optionsHidden = false;
  });
}

/** Close (or bring back) every block of the workout, animated. */
export function toggleWodOptions(wod, hidden) {
  if (!wod?.items) return;
  const release = holdInView(getOptionsBarEl());
  changeBlocks(wod, [...wod.items.keys()], () => {
    wod.optionsHidden = hidden;
    for (const item of wod.items) resetBlocks(wod, item);
  });
  release();
}

/**
 * Keeps an element where it is on the screen while the rows above it glide to a new
 * height, by scrolling the page along. Call the returned function once they started.
 */
function holdInView(el) {
  if (!el || typeof requestAnimationFrame !== 'function') return () => {};
  const top = el.getBoundingClientRect().top;
  const follow = () =>
    window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' });
  return () => {
    const end = performance.now() + BLOCK_TIMING.duration + 50;
    const step = () => {
      follow();
      if (performance.now() < end) requestAnimationFrame(step);
    };
    step();
  };
}

/**
 * Draw the rows' final layout at once, then glide each row's height and the block that
 * stays from where they were. A block that comes back fades in once there is room for it.
 */
function changeBlocks(wod, indexes, change) {
  const listEl = getListEl();
  if (!listEl || list.wod !== wod) return;
  const blocksIn = (rowEl) => [...rowEl.querySelectorAll(BLOCK_SELECTOR)];
  const rows = indexes
    .map((idx) => getRowEl(listEl, idx))
    .filter(Boolean)
    .map((el) => ({
      el,
      from: el.getBoundingClientRect(),
      blocks: new Map(blocksIn(el).map((block) => [block, block.getBoundingClientRect()]))
    }));
  for (const { el } of rows) {
    for (const animation of el.getAnimations?.({ subtree: true }) ?? []) {
      if (animation.id === BLOCK_TIMING.id) animation.cancel();
    }
  }

  change();
  indexes.forEach(refreshRowTemplate);
  renderList(listEl);
  for (const { el, blocks } of rows) {
    for (const block of blocks.keys()) {
      if (!block.isConnected) BiomechanicalStickAnimator.unregisterCanvasesIn(block);
    }
    drawChoicePoses(el);
  }

  if (!listEl.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Measure every row and block before the first animation starts to move them.
  const moves = rows.flatMap(({ el, from: rowBefore, blocks }) => {
    const rowAfter = el.getBoundingClientRect();
    if (rowBefore.height === rowAfter.height && blocks.size === blocksIn(el).length) return [];
    const row = {
      height: [`${rowBefore.height}px`, `${rowAfter.height}px`],
      overflow: ['hidden', 'hidden']
    };
    return [
      [el, row],
      ...blocksIn(el).map((block) => {
        const from = blocks.get(block);
        if (!from) return [block, { opacity: [0, 0, 0, 1] }];
        const to = block.getBoundingClientRect();
        const x = from.left - to.left;
        const y = from.top - rowBefore.top - (to.top - rowAfter.top);
        return [
          block,
          {
            width: [`${from.width}px`, `${to.width}px`],
            transform: [`translate(${x}px, ${y}px)`, 'none']
          }
        ];
      })
    ];
  });
  for (const [el, keyframes] of moves) el.animate(keyframes, BLOCK_TIMING);
}

/**
 * Re-render one row after its movement changed (swap, scale, ladder), with a
 * fade and a FLIP slide of the rows below. `onUpdated` runs once the new row is in.
 */
export function updateWodRow(wod, idx, { onUpdated } = {}) {
  const listEl = getListEl();
  if (!listEl || list.wod !== wod) return;

  const rowEl = getRowEl(listEl, idx);
  if (!rowEl) return;

  if (rowEl._isRowTransitioning) return;
  rowEl._isRowTransitioning = true;
  rowEl.style.pointerEvents = 'none';

  rowEl.classList.remove('wod-item-animated');
  rowEl.style.animation = 'none';
  void rowEl.offsetHeight;

  rowEl.style.transition = 'opacity 0.16s ease-out, transform 0.16s ease-out';
  rowEl.style.opacity = '0';
  rowEl.style.transform = 'scale(0.97)';

  const generation = list.generation;
  setTimeout(() => {
    if (!rowEl.isConnected || list.generation !== generation) return;

    const affectedElements = [
      ...Array.from(listEl.children).slice(idx + 1),
      ...(listEl.nextElementSibling ? [listEl.nextElementSibling] : [])
    ];

    const firstTops = new Map();
    affectedElements.forEach((el) => {
      el.classList.remove('wod-item-animated');
      el.style.animation = 'none';
      firstTops.set(el, el.getBoundingClientRect().top + window.scrollY);
    });

    BiomechanicalStickAnimator.unregisterCanvasesIn(rowEl);
    list.rowOpts[idx].animated = false;
    // The other rows too: a swap can change their reps and what they offer.
    refreshAllRows(listEl, rowEl);
    animateTextUpdate(document.getElementById('wodPrescriptionHeader'), plainPrescription(wod));
    rowEl.style.animation = 'none';

    const animatingElements = [];
    affectedElements.forEach((el) => {
      const deltaY = firstTops.get(el) - (el.getBoundingClientRect().top + window.scrollY);
      if (Math.abs(deltaY) > 0.5) {
        el.classList.remove('wod-item-animated');
        el.style.animation = 'none';
        el.style.transition = 'none';
        el.style.transform = `translateY(${deltaY}px)`;
        animatingElements.push(el);
      }
    });

    void listEl.offsetHeight;

    requestAnimationFrame(() => {
      rowEl.style.transition =
        'opacity 0.26s ease-out, transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)';
      rowEl.style.opacity = '1';
      rowEl.style.transform = 'scale(1)';
      rowEl.style.pointerEvents = '';

      animatingElements.forEach((el) => {
        el.style.transition = 'transform 0.38s cubic-bezier(0.16, 1, 0.3, 1)';
        el.style.transform = 'translateY(0)';
      });
    });

    setTimeout(() => {
      animatingElements.forEach((el) => {
        el.style.transition = '';
        el.style.transform = '';
      });
      rowEl.style.transition = '';
      rowEl.style.opacity = '';
      rowEl.style.transform = '';
      rowEl.style.pointerEvents = '';
      rowEl._isRowTransitioning = false;
    }, 420);

    const canvas = rowEl.querySelector('canvas[data-ik-pose]');
    if (canvas) {
      BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.ikPose, {
        mode: 'preview'
      });
    }

    onUpdated?.();
  }, 140);
}

/**
 * Closing a block was about the old movement, so a new one starts with both open.
 * "Hide options" was about the whole workout, so then a new one starts closed.
 */
function resetBlocks(wod, item) {
  item.altDismissed = Boolean(wod.optionsHidden);
  item.scaleDismissed = Boolean(wod.optionsHidden);
}

/** Swap row `idx` to another movement and refresh the workout metadata. */
function swapRowMovement(wod, idx, movement, repVal) {
  const item = wod.items[idx];
  item.movement = movement;
  resetBlocks(wod, item);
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
  resetBlocks(wod, currentItem);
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

  getOptionsBarEl()?.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-options]');
    if (toggleBtn && getWod()) ui.toggleWodOptions(toggleBtn.dataset.toggleOptions === 'hide');
  });

  // Swap, scale down, or open the movement demo.
  getListEl().addEventListener('click', (e) => {
    const wod = getWod();

    if (e.target.closest('[data-open-adv-from-empty]')) {
      ui.openAdvancedModal('equipment');
      return;
    }

    const dismissAltBtn = e.target.closest('[data-dismiss-alt-index]');
    if (dismissAltBtn && wod) {
      ui.toggleWodAltBar(parseInt(dismissAltBtn.dataset.dismissAltIndex, 10), true);
      return;
    }

    const restoreAltBtn = e.target.closest('[data-restore-alt-index]');
    if (restoreAltBtn && wod) {
      e.stopPropagation();
      ui.toggleWodAltBar(parseInt(restoreAltBtn.dataset.restoreAltIndex, 10), false);
      return;
    }

    const dismissScaleBtn = e.target.closest('[data-dismiss-scale-index]');
    if (dismissScaleBtn && wod) {
      ui.toggleWodScaleBar(parseInt(dismissScaleBtn.dataset.dismissScaleIndex, 10), true);
      return;
    }

    const restoreScaleBtn = e.target.closest('[data-restore-scale-index]');
    if (restoreScaleBtn && wod) {
      ui.toggleWodScaleBar(parseInt(restoreScaleBtn.dataset.restoreScaleIndex, 10), false);
      return;
    }

    const swapBtn = e.target.closest('[data-swap-item-index]');
    if (swapBtn && wod) {
      const idx = parseInt(swapBtn.dataset.swapItemIndex, 10);
      const targetMovId = swapBtn.dataset.swapMovId;
      const currentItem = wod.items[idx];
      const chosenAlt = currentItem
        ? (currentItem.alternativeOptions || []).find((o) => o.movement.id === targetMovId) ||
          currentItem.alternative
        : null;
      if (currentItem && chosenAlt) {
        swapRowMovement(wod, idx, chosenAlt.movement, chosenAlt.repVal);
        ui.updateWodRow(idx);
      }
      return;
    }

    const scaleBtn = e.target.closest('[data-scale-item-index]');
    if (scaleBtn && wod) {
      const idx = parseInt(scaleBtn.dataset.scaleItemIndex, 10);
      const currentItem = wod.items[idx];
      if (currentItem && currentItem.scaleDown) {
        swapRowMovement(wod, idx, currentItem.scaleDown.movement, currentItem.scaleDown.repVal);
        ui.updateWodRow(idx);
      }
      return;
    }

    const card = e.target.closest('[data-demo-mov]');
    if (card) {
      const rowIdx = card.dataset.wodRow !== undefined ? parseInt(card.dataset.wodRow, 10) : null;
      ui.openMovementDemoModal(card.dataset.demoMov, { wodRowIndex: rowIdx });
    }
  });
}
