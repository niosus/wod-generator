// Workout card: the rolled WOD's header, intensity switch, movement rows,
// alternative-gear chips and pattern tags. Rendered with lit-html; see README.md.
import { html, nothing, render } from 'lit-html';
import { classMap } from 'lit-html/directives/class-map.js';
import { keyed } from 'lit-html/directives/keyed.js';
import {
  BiomechanicalStickAnimator,
  EQUIPMENT_CATALOG,
  MOVEMENTS_DB,
  PATTERNS,
  ProgressionEngine,
  WorkoutGenerator
} from '../core/index.js';
import { icon } from './icon.js';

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
const findEquipment = (id) => EQUIPMENT_CATALOG.find((e) => e.id === id);
const getRowEl = (listEl, idx) =>
  listEl.querySelector(`[data-wod-row-index="${idx}"]`) || listEl.children[idx];

/** Replay a one-shot CSS animation class on an element. */
function pulse(el, animClass) {
  el.classList.remove('rep-pulse', 'text-pulse');
  void el.offsetWidth;
  el.classList.add(animClass);
  el.addEventListener(
    'animationend',
    () => {
      el.classList.remove(animClass);
    },
    { once: true }
  );
}

/**
 * Set the text of an element that lit does NOT own, pulsing it when it changes.
 * Never use this on text inside a lit-rendered subtree: setting textContent there
 * removes lit's markers.
 */
export function animateTextUpdate(el, nextText, animClass = 'rep-pulse') {
  if (!el || el.textContent === nextText) return;
  el.textContent = nextText;
  pulse(el, animClass);
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

function altOptionsOf(item) {
  if (item.alternativeOptions && item.alternativeOptions.length > 0) return item.alternativeOptions;
  return item.alternative ? [item.alternative] : [];
}

export function altChipsTemplate(item, index) {
  return altOptionsOf(item).map((opt) => {
    const optEq = findEquipment(opt.movement.equipment);
    const isNoGear = opt.movement.equipment === 'bodyweight';
    const tag = isNoGear ? 'No Gear' : optEq ? optEq.name : '';
    const chipCls = isNoGear
      ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border-emerald-600/35 dark:border-emerald-400/40'
      : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-950 dark:text-amber-100 border-amber-600/35 dark:border-amber-400/40';
    return html`
        <button
          type="button"
          data-swap-item-index=${index}
          data-swap-mov-id=${opt.movement.id}
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition text-left ${chipCls}"
          title="Swap to ${opt.text}"
        >
          <span>${opt.text}</span>
          ${tag ? html`<span class="text-[9px] font-mono uppercase opacity-80 px-1 rounded bg-black/5 dark:bg-white/10 shrink-0">${tag}</span>` : nothing}
        </button>
      `;
  });
}

export function gearBadgeTemplate(item, index) {
  const eqInfo = findEquipment(item.movement.equipment);
  if (item.isOptionalGear) {
    if (item.altDismissed) {
      return html`
          <button
            type="button"
            data-restore-alt-index=${index}
            class="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-zinc-200/75 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-300/80 dark:border-zinc-700 hover:border-amber-500/60 hover:text-amber-800 dark:hover:text-amber-300 transition whitespace-nowrap inline-flex items-center gap-1"
            title="Show swap options if you don't have ${eqInfo ? eqInfo.name : 'this gear'}"
          >
            <span>Opt: ${eqInfo ? eqInfo.name : ''}</span>
            ${icon('repeat', 'w-2.5 h-2.5')}
          </button>
        `;
    }
    return html`
        <span class="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-600/15 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-600/35 dark:border-amber-500/30 whitespace-nowrap">
          Opt: ${eqInfo ? eqInfo.name : ''}
        </span>
      `;
  }
  if (item.isMissingGear) {
    if (item.altDismissed) {
      return html`
          <button
            type="button"
            data-restore-alt-index=${index}
            class="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-zinc-200/75 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-300/80 dark:border-zinc-700 hover:border-rose-500/60 transition whitespace-nowrap inline-flex items-center gap-1"
            title="Show swap options"
          >
            <span>No ${eqInfo ? eqInfo.name : 'Gear'}</span>
            ${icon('repeat', 'w-2.5 h-2.5')}
          </button>
        `;
    }
    return html`
        <span class="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 whitespace-nowrap">
          No ${eqInfo ? eqInfo.name : 'Gear'}
        </span>
      `;
  }
  return nothing;
}

/**
 * The "No gear? Swap to:" bar. `keepWhileDismissed` keeps it mounted after the
 * user dismissed it, so its collapse animation can finish before lit removes it.
 */
export function altSectionTemplate(item, index, { keepWhileDismissed = false } = {}) {
  if (!(item.isOptionalGear || item.isMissingGear)) return nothing;
  if (item.altDismissed && !keepWhileDismissed) return nothing;
  if (altOptionsOf(item).length === 0) return nothing;
  const eqInfo = findEquipment(item.movement.equipment);
  return html`
      <div data-wod-alt-section class="pt-2 border-t border-amber-600/30 dark:border-amber-400/30 text-xs space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-amber-900 dark:text-amber-200/90 font-semibold min-w-0">
            ${icon('repeat', 'w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0')}
            <span>No ${eqInfo ? eqInfo.name : 'Gear'}? Swap to:</span>
          </div>
          <button
            type="button"
            data-dismiss-alt-index=${index}
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono text-amber-800/80 dark:text-amber-300/80 hover:text-amber-950 dark:hover:text-white hover:bg-amber-500/15 transition shrink-0"
            title="Hide swap options (I have this gear)"
            aria-label="Hide swap options"
          >
            <span>Have gear</span>
            ${icon('x', 'w-3 h-3')}
          </button>
        </div>
        <div class="flex flex-wrap gap-1.5" data-wod-alt-options>
          ${altChipsTemplate(item, index)}
        </div>
      </div>
    `;
}

/**
 * One movement row.
 * @param {object} opts
 * @param {boolean} [opts.animated] play the staggered entry animation
 * @param {string} [opts.delayStyle] inline style with the animation delay
 * @param {boolean} [opts.keepAltSection] see altSectionTemplate
 */
export function wodRowTemplate(
  item,
  index,
  { animated = false, delayStyle, keepAltSection = false } = {}
) {
  const mov = item.movement;
  const pat = PATTERNS[mov.pattern];
  const isHard = mov.difficulty === 'hard';
  const eqInfo = findEquipment(mov.equipment);

  const primaryLadder = ProgressionEngine.getLaddersForMovement(mov.id)[0] || null;
  const tierNum = primaryLadder
    ? ProgressionEngine.getMovementTierInCluster(primaryLadder, mov.id)
    : null;
  const totalTiers =
    primaryLadder && Array.isArray(primaryLadder.tiers) ? primaryLadder.tiers.length : 0;
  const hasLadder = Boolean(primaryLadder && tierNum && totalTiers > 0);

  const hasSubBorder = (item.isOptionalGear || item.isMissingGear) && !item.altDismissed;
  const rowClasses = {
    'wod-item-animated': animated,
    'border-amber-600/65': hasSubBorder,
    'dark:border-amber-500/50': hasSubBorder,
    'border-zinc-200/90': !hasSubBorder,
    'dark:border-zinc-800/90': !hasSubBorder
  };

  return html`
      <div
        data-wod-row-index=${index}
        class="bg-zinc-50/75 dark:bg-zinc-950/60 border rounded-xl p-3 sm:p-3.5 transition-[opacity,border-color,background-color] space-y-2.5 ${classMap(rowClasses)}"
        style=${delayStyle ?? nothing}
      >
        <div class="flex items-center justify-between gap-3">
          <div
            data-demo-mov=${mov.id}
            data-wod-row=${index}
            class="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group"
          >
            <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
              <canvas
                data-ik-pose=${mov.poseType}
                width="72"
                height="72"
                class="w-14 h-14 sm:w-16 sm:h-16 block"
              ></canvas>
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5 mb-1">
                ${
                  item.emomMinuteBadge
                    ? html`
                  <span data-wod-emom-badge class="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300 border border-sky-500/30 whitespace-nowrap">
                    ${item.emomMinuteBadge}
                  </span>
                `
                    : nothing
                }
                <span data-wod-reps-badge class="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-zinc-950 text-white dark:bg-volt dark:text-zinc-950 whitespace-nowrap">
                  ${item.repsDisplay}
                </span>
                ${
                  item.loadBadge
                    ? html`
                  <span data-wod-load-badge class="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-zinc-200/85 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 border border-zinc-300/80 dark:border-zinc-700 whitespace-nowrap">
                    ${item.loadBadge}
                  </span>
                `
                    : nothing
                }
                ${
                  hasLadder
                    ? html`
                  <button
                    type="button"
                    data-open-progression-mov=${mov.id}
                    data-wod-row=${index}
                    class="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-volt hover:text-zinc-950 dark:hover:text-volt transition whitespace-nowrap flex items-center gap-1"
                    title="View connections &amp; scaling in ${primaryLadder.name}"
                  >
                    ${icon('git-merge', 'w-2.5 h-2.5')}
                    <span>Tier ${tierNum}/${totalTiers}</span>
                  </button>
                `
                    : nothing
                }
                <span data-wod-gear-badge class="contents">${gearBadgeTemplate(item, index)}</span>
              </div>

              <div data-wod-prescription-text class="text-sm sm:text-base font-bold text-zinc-950 dark:text-white group-hover:text-volt-700 dark:group-hover:text-volt transition break-words leading-snug">
                ${item.prescriptionText}
              </div>

              <div class="text-[11px] text-zinc-500 dark:text-zinc-400 break-words leading-snug mt-0.5">
                ${pat.label} · ${eqInfo ? eqInfo.name : 'Bodyweight'}${isHard ? ' · Rx+' : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-demo-mov=${mov.id}
            data-wod-row=${index}
            class="shrink-0 p-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 flex items-center gap-1 transition"
            title="Inspect form cues & scaling progression"
          >
            <span class="hidden sm:inline">Details</span>
            ${icon('chevron-right', 'w-3.5 h-3.5')}
          </button>
        </div>

        ${
          item.scaleDown
            ? html`
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 text-xs">
            <div class="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300 min-w-0">
              ${icon('trending-down', 'w-3.5 h-3.5 text-zinc-400 shrink-0')}
              <span class="break-words leading-snug"><span class="font-medium text-zinc-500 dark:text-zinc-400">Scale:</span> <span data-wod-scale-text class="font-semibold text-zinc-800 dark:text-zinc-200">${item.scaleDown.text}</span></span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${
                hasLadder
                  ? html`
                <button
                  type="button"
                  data-open-progression-mov=${mov.id}
                  data-wod-row=${index}
                  class="px-2 py-1 rounded-lg bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 font-mono font-semibold text-[10px] uppercase tracking-wider transition"
                >
                  Progression
                </button>
              `
                  : nothing
              }
              <button
                type="button"
                data-scale-item-index=${index}
                class="px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-700 dark:hover:bg-volt dark:hover:text-zinc-950 text-white dark:text-zinc-100 border border-zinc-900 dark:border-zinc-700 font-mono font-bold text-[10px] uppercase tracking-wider transition"
              >
                Scale
              </button>
            </div>
          </div>
        `
            : nothing
        }

        ${altSectionTemplate(item, index, { keepWhileDismissed: keepAltSection })}
      </div>
    `;
}

const emptyListTemplate = () => html`
        <div class="p-6 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No active movements selected. Open <button type="button" data-open-adv-from-empty class="underline font-semibold text-zinc-950 dark:text-volt">Tune</button> to enable gear or movements.
        </div>
      `;

function patternTagsTemplate(wod) {
  const uniquePatterns = Array.from(new Set(wod.items.map((i) => i.movement.pattern)));
  return uniquePatterns.map((pid) => {
    const pat = PATTERNS[pid];
    return html`<span class="text-[10px] font-mono font-semibold px-2 py-0.5 rounded border whitespace-nowrap shrink-0 ${pat.color}">${pat.label}</span>`;
  });
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderList(listEl) {
  const content = list.wod?.items.length ? list.rowTemplates : emptyListTemplate();
  render(keyed(list.generation, content), listEl);
}

function refreshRowTemplate(idx) {
  list.rowTemplates[idx] = wodRowTemplate(list.wod.items[idx], idx, list.rowOpts[idx]);
}

function renderPatternTags(wod) {
  const el = document.getElementById('wodPatternTags');
  if (el) render(patternTagsTemplate(wod), el);
}

/** Show or hide the post-roll intensity switch and mark the active tier. */
export function renderWodIntensityControl(wod) {
  const panel = document.getElementById('wodIntensityPanel');
  const choiceBtns = document.querySelectorAll('.wod-intensity-choice-btn');
  if (!panel) return;

  const baseBtnClass =
    'wod-intensity-choice-btn py-1 px-2 sm:px-2.5 rounded-md text-[11px] font-mono font-bold whitespace-nowrap transition duration-200';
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

  if (shouldHide) {
    choiceBtns.forEach((btn) => {
      btn.disabled = true;
      btn.tabIndex = -1;
    });
    return;
  }

  const activeTier = WorkoutGenerator.normalizeIntensity(wod.intensity);
  const activeTierClasses = {
    moderate: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 shadow-sm',
    standard: 'bg-volt-600 text-white dark:bg-volt dark:text-zinc-950 shadow-sm',
    high: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white shadow-sm'
  };
  const inactiveClass =
    'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white';

  choiceBtns.forEach((btn) => {
    btn.disabled = false;
    btn.tabIndex = 0;
    const tier = btn.dataset.wodIntensity;
    const isActive = tier === activeTier;
    btn.setAttribute('aria-checked', isActive ? 'true' : 'false');
    btn.className = `${baseBtnClass} cursor-pointer ${
      isActive ? activeTierClasses[tier] || activeTierClasses.standard : inactiveClass
    }`;
  });
}

/** Render a freshly rolled (or shared) workout into the card. */
export function renderWorkoutCard(wod, { animate = true, playPreview = true } = {}) {
  const cardContainer = document.getElementById('wodCardContainer');
  const accentBar = document.getElementById('wodAccentBar');
  if (animate) {
    if (cardContainer) {
      cardContainer.classList.remove('wod-card-refresh');
      void cardContainer.offsetWidth;
      cardContainer.classList.add('wod-card-refresh');
    }
    if (accentBar) {
      accentBar.classList.remove('accent-glow-sweep');
      void accentBar.offsetWidth;
      accentBar.classList.add('accent-glow-sweep');
    }
  }

  document.getElementById('wodBadgeType').textContent = wod.badgeType;
  document.getElementById('wodBadgeFormat').textContent = wod.badgeFormat;
  document.getElementById('wodTitle').textContent = wod.title;
  document.getElementById('wodPrescriptionHeader').textContent =
    WorkoutGenerator.formatBannerPrescriptionHeader(wod.prescriptionHeader, wod.format);

  const clockLabel = WorkoutGenerator.getClockBadgeLabel(wod);
  const timeCapBadgeEl = document.getElementById('wodTimeCapBadge');
  const timeCapTextEl = document.getElementById('wodTimeCapText');
  if (timeCapTextEl) {
    if (animate) {
      animateTextUpdate(timeCapTextEl, clockLabel, 'rep-pulse');
    } else {
      timeCapTextEl.textContent = clockLabel;
    }
  }
  if (timeCapBadgeEl) {
    timeCapBadgeEl.classList.toggle('hidden', !clockLabel);
  }

  document.getElementById('wodStimulusText').textContent = wod.stimulus;
  document.getElementById('wodLogicText').textContent = wod.logic;
  const previewEl = document.getElementById('wodCoachPreviewText');
  if (previewEl) {
    previewEl.textContent = wod.stimulus ? `— ${wod.stimulus}` : '';
  }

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

  renderPatternTags(wod);
}

/**
 * Re-scale the shown workout to another intensity tier and pulse what changed.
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

  animateTextUpdate(document.getElementById('wodBadgeFormat'), wod.badgeFormat, 'rep-pulse');
  animateTextUpdate(
    document.getElementById('wodPrescriptionHeader'),
    wod.prescriptionHeader,
    'text-pulse'
  );

  const listEl = getListEl();
  if (listEl && list.wod === wod) {
    const pulseTargets = [
      ['[data-wod-emom-badge]', 'rep-pulse'],
      ['[data-wod-reps-badge]', 'rep-pulse'],
      ['[data-wod-load-badge]', 'rep-pulse'],
      ['[data-wod-prescription-text]', 'text-pulse'],
      ['[data-wod-scale-text]', 'text-pulse']
    ];
    const before = [];
    for (const [selector, animClass] of pulseTargets) {
      listEl.querySelectorAll(`[data-wod-row-index] ${selector}`).forEach((el) => {
        before.push([el, el.textContent.trim(), animClass]);
      });
    }

    wod.items.forEach((_, idx) => {
      refreshRowTemplate(idx);
    });
    renderList(listEl);

    for (const [el, text, animClass] of before) {
      if (el.isConnected && el.textContent.trim() !== text) pulse(el, animClass);
    }
  }

  renderWodIntensityControl(wod);
  return true;
}

const SECTION_TRANSITION =
  'height 220ms cubic-bezier(0.22, 1, 0.36, 1), margin-top 220ms cubic-bezier(0.22, 1, 0.36, 1), padding-top 220ms cubic-bezier(0.22, 1, 0.36, 1), border-top-width 220ms ease-out';

/** Dismiss (or bring back) the "No gear? Swap to:" bar of one row, animated. */
export function toggleWodAltBar(wod, idx, dismissed) {
  const item = wod?.items?.[idx];
  const listEl = getListEl();
  const rowEl = listEl && getRowEl(listEl, idx);
  if (!item || !rowEl || list.wod !== wod) return;

  item.altDismissed = dismissed;
  const opts = list.rowOpts[idx];
  const existingSection = rowEl.querySelector('[data-wod-alt-section]');

  if (dismissed) {
    // Border and gear badge switch now; the bar stays mounted while it collapses.
    opts.keepAltSection = Boolean(existingSection);
    refreshRowTemplate(idx);
    renderList(listEl);
    if (!existingSection) return;

    const startHeight = existingSection.getBoundingClientRect().height;
    existingSection.style.height = `${startHeight}px`;
    existingSection.style.overflow = 'hidden';
    existingSection.style.pointerEvents = 'none';
    void existingSection.offsetHeight;

    existingSection.style.transition = `${SECTION_TRANSITION}, opacity 160ms ease-out`;
    requestAnimationFrame(() => {
      existingSection.style.height = '0px';
      existingSection.style.opacity = '0';
      existingSection.style.marginTop = '0px';
      existingSection.style.paddingTop = '0px';
      existingSection.style.borderTopWidth = '0px';
    });

    const generation = list.generation;
    setTimeout(() => {
      if (!item.altDismissed || list.generation !== generation || !existingSection.isConnected) {
        return;
      }
      opts.keepAltSection = false;
      refreshRowTemplate(idx);
      renderList(listEl);
    }, 240);
    return;
  }

  opts.keepAltSection = false;
  refreshRowTemplate(idx);
  renderList(listEl);

  if (existingSection) {
    // Brought back while still collapsing: show it again at full size.
    existingSection.style.cssText = '';
    return;
  }
  const newSection = rowEl.querySelector('[data-wod-alt-section]');
  if (!newSection) return;

  // lit has just inserted the bar; collapse it before the browser paints, then grow it.
  newSection.style.opacity = '0';
  const targetHeight = newSection.getBoundingClientRect().height;
  newSection.style.overflow = 'hidden';
  newSection.style.height = '0px';
  newSection.style.marginTop = '0px';
  newSection.style.paddingTop = '0px';
  newSection.style.borderTopWidth = '0px';
  void newSection.offsetHeight;

  newSection.style.transition = `${SECTION_TRANSITION}, opacity 180ms ease-out 40ms`;
  requestAnimationFrame(() => {
    newSection.style.height = `${targetHeight}px`;
    newSection.style.opacity = '1';
    newSection.style.marginTop = '';
    newSection.style.paddingTop = '';
    newSection.style.borderTopWidth = '';
  });

  setTimeout(() => {
    if (!item.altDismissed && newSection.isConnected) {
      newSection.style.transition = '';
      newSection.style.overflow = '';
      newSection.style.height = '';
      newSection.style.opacity = '';
    }
  }, 240);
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
    refreshRowTemplate(idx);
    renderList(listEl);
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

    renderPatternTags(wod);
    onUpdated?.();
  }, 140);
}

/** Swap row `idx` to another movement and refresh the workout metadata. */
function swapRowMovement(wod, idx, movement, repVal) {
  const item = wod.items[idx];
  item.movement = movement;
  if (repVal !== undefined) item.customScheme = repVal;
  delete item.benchmarkCustomLabel;
  WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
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
  currentItem.customScheme = nextCustomScheme;
  delete currentItem.benchmarkCustomLabel;

  WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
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

  // Swap, scale down, open progression, or open the movement demo.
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

    const progBtn = e.target.closest('[data-open-progression-mov]');
    if (progBtn) {
      e.stopPropagation();
      const rowIdx =
        progBtn.dataset.wodRow !== undefined ? parseInt(progBtn.dataset.wodRow, 10) : null;
      ui.openMovementDemoModal(progBtn.dataset.openProgressionMov, {
        wodRowIndex: rowIdx,
        focusProgression: true
      });
      return;
    }

    const card = e.target.closest('[data-demo-mov]');
    if (card) {
      const rowIdx = card.dataset.wodRow !== undefined ? parseInt(card.dataset.wodRow, 10) : null;
      ui.openMovementDemoModal(card.dataset.demoMov, { wodRowIndex: rowIdx });
    }
  });
}
