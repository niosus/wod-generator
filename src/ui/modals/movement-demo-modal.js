// Movement demo modal: the animated movement, its cues and scaling, and its
// progression connections (harder, gear swaps, scale-downs). Rendered with
// lit-html; see ../README.md.
import { html, nothing, render } from 'lit-html';
import {
  BiomechanicalStickAnimator,
  EQUIPMENT_CATALOG,
  MOVEMENTS_DB,
  PATTERNS,
  ProgressionEngine
} from '../../core/index.js';
import { icon } from '../icon.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  isModalShown,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';
import { setReturnToDemo } from './scale-modal.js';

// The movement shown and, when opened from a workout row, that row's index.
let context = null;

/** @returns {{movementId: string, wodRowIndex: number|null}|null} */
export const getDemoContext = () => context;

const findMovement = (id) => MOVEMENTS_DB.find((m) => m.id === id);

const engineList = (fnName, movId) =>
  ProgressionEngine && typeof ProgressionEngine[fnName] === 'function'
    ? ProgressionEngine[fnName](movId)
    : [];

/**
 * @typedef {object} DemoData
 * @property {object|null} currentWod the workout shown, for the "Use" buttons
 * @property {Record<string, string>} equipmentStates equipment id → off/optional/available
 * @property {(mov: object) => {label: string, cls: string}} getBadgeMeta difficulty badge
 */

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

function gearStatusTemplate(eqState) {
  if (eqState === 'off') {
    return html`<span class="text-[9px] font-mono uppercase px-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">Off</span>`;
  }
  if (eqState === 'optional') {
    return html`<span class="text-[9px] font-mono uppercase px-1 rounded bg-amber-600/15 text-amber-800 dark:text-amber-300">Opt</span>`;
  }
  return nothing;
}

function relationRowTemplate(targetId, relationBadge, relationCls, canApply, data) {
  const targetMov = findMovement(targetId);
  if (!targetMov) return nothing;
  const eqName = EQUIPMENT_CATALOG.find((e) => e.id === targetMov.equipment)?.name || 'Bodyweight';
  const eqState = data.equipmentStates[targetMov.equipment] || 'off';
  const badge = data.getBadgeMeta(targetMov);

  return html`
    <div
      data-preview-ladder-mov=${targetMov.id}
      class="cursor-pointer rounded-xl border p-2.5 flex items-center justify-between gap-2.5 transition bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-volt/60"
    >
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <div class="w-11 h-11 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
          <canvas data-demo-ladder-pose=${targetMov.poseType} width="52" height="52" class="w-11 h-11 block"></canvas>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-1 mb-0.5">
            <span class="text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded border ${relationCls}">${relationBadge}</span>
            <span class="text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded border ${badge.cls}">${badge.label}</span>
            ${gearStatusTemplate(eqState)}
          </div>
          <div class="text-xs font-bold text-zinc-950 dark:text-white break-words leading-snug">${targetMov.name}</div>
          <div class="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 break-words leading-tight">${eqName}</div>
        </div>
      </div>

      <div class="shrink-0 flex items-center gap-1.5">
        ${
          canApply
            ? html`
          <button
            type="button"
            data-apply-ladder-mov=${targetMov.id}
            class="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 dark:bg-volt dark:hover:bg-volt-400 text-white dark:text-zinc-950 font-mono font-bold text-[10px] uppercase tracking-wider transition"
          >
            Use
          </button>
        `
            : html`
          <span class="text-[11px] font-mono text-zinc-400 flex items-center gap-0.5">
            Inspect ${icon('chevron-right', 'w-3 h-3')}
          </span>
        `
        }
      </div>
    </div>
  `;
}

// `arrow-left-right` and `arrow-down` were never registered with lucide, so
// their `<i data-lucide>` stayed empty 12px boxes. Keep that blank box here so
// the screenshot baselines stay the same; showing the icons is a visual change
// for a later PR.
const blankIconBox = html`<i class="w-3 h-3"></i>`;

function relationSectionTemplate(sectionIcon, title, rows) {
  return html`
    <div class="space-y-1.5">
      <div class="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
        ${sectionIcon}
        <span>${title}</span>
      </div>
      <div class="space-y-1.5">
        ${rows}
      </div>
    </div>
  `;
}

const emptyConnectionsTemplate = html`
  <div class="text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
    No direct vertical scale-downs or lateral peer swaps defined for this movement.
  </div>
`;

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

/**
 * Draw the progression section of the demo modal for `mov`.
 * @param {object} mov
 * @param {number|null} wodRowIndex workout row the modal was opened from
 * @param {DemoData} data
 */
export function renderMovementProgressionInDemo(mov, wodRowIndex, data) {
  const titleEl = document.getElementById('demoModalProgressionTitle');
  const subEl = document.getElementById('demoModalProgressionSubtitle');
  const stepsContainer = document.getElementById('demoModalProgressionSteps');
  const toAllBtn = document.getElementById('demoToAllProgressionsBtn');
  if (!stepsContainer) return;

  const ladders = ProgressionEngine ? ProgressionEngine.getLaddersForMovement(mov.id) : [];
  const primaryLadder = ladders[0] || null;

  if (toAllBtn) {
    toAllBtn.dataset.targetPattern = mov.pattern;
  }

  const parents = engineList('getVerticalParents', mov.id);
  const peers = engineList('getLateralPeers', mov.id);
  const peerGroup =
    ProgressionEngine && typeof ProgressionEngine.getPeerGroupForMovement === 'function'
      ? ProgressionEngine.getPeerGroupForMovement(mov.id)
      : null;
  const scaleChain = engineList('getScaleDownChain', mov.id);

  // These two elements are static markup in index.html, not lit-owned.
  if (titleEl) {
    titleEl.textContent = primaryLadder ? primaryLadder.name : `${mov.name} · Movement Connections`;
  }
  if (subEl) {
    const parts = [];
    if (parents.length) parts.push(`${parents.length} harder`);
    if (peers.length) parts.push(`${peers.length} gear ${peers.length === 1 ? 'swap' : 'swaps'}`);
    if (scaleChain.length)
      parts.push(`${scaleChain.length} scale-${scaleChain.length === 1 ? 'down' : 'downs'}`);
    subEl.textContent =
      parts.length > 0
        ? parts.join(' · ')
        : 'Standalone movement with no vertical scale-downs or lateral peer swaps.';
  }

  const canApply = Boolean(
    wodRowIndex !== null &&
      wodRowIndex !== undefined &&
      data.currentWod &&
      Array.isArray(data.currentWod.items) &&
      data.currentWod.items[wodRowIndex]
  );
  const row = (id, badge, cls) => relationRowTemplate(id, badge, cls, canApply, data);

  const sections = [];
  if (parents.length > 0) {
    sections.push(
      relationSectionTemplate(
        icon('arrow-up', 'w-3 h-3'),
        'Harder Progressions (Scale Up To)',
        parents.map((id) =>
          row(id, '↑ HARDER', 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30')
        )
      )
    );
  }
  if (peers.length > 0) {
    sections.push(
      relationSectionTemplate(
        blankIconBox,
        `Similar Complexity · Gear Swaps${peerGroup ? ` (${peerGroup.name})` : ''}`,
        peers.map((id) =>
          row(
            id,
            '↔ PEER',
            'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-300 dark:border-zinc-700'
          )
        )
      )
    );
  }
  if (scaleChain.length > 0) {
    sections.push(
      relationSectionTemplate(
        blankIconBox,
        'Scale-Down Chain',
        scaleChain.map((id, idx) =>
          row(
            id,
            idx === 0 ? '↓ SCALE 1' : `↓ SCALE ${idx + 1}`,
            'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
          )
        )
      )
    );
  }

  BiomechanicalStickAnimator.unregisterCanvasesIn(stepsContainer);
  render(sections.length > 0 ? sections : emptyConnectionsTemplate, stepsContainer);

  stepsContainer.querySelectorAll('canvas[data-demo-ladder-pose]').forEach((canvas) => {
    BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.demoLadderPose, {
      mode: 'static'
    });
  });
}

const DIFFICULTY_BADGE = {
  hard: {
    label: 'RX+ / HARD',
    cls: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
  },
  easy: {
    label: 'SCALED / EASY',
    cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
  },
  normal: {
    label: 'STANDARD',
    cls: 'bg-volt-600/10 text-volt-700 dark:bg-volt/15 dark:text-volt border-volt-600/30 dark:border-volt/30'
  }
};

/**
 * Show the demo modal for `movementId`.
 * @param {string} movementId
 * @param {{wodRowIndex?: number|null, focusProgression?: boolean}} options
 * @param {DemoData} data
 * @returns {boolean} false when the movement is unknown
 */
export function openMovementDemoModal(movementId, options, data) {
  const mov = findMovement(movementId);
  if (!mov) return false;

  const { wodRowIndex = null, focusProgression = false } = options;
  context = {
    movementId,
    wodRowIndex: wodRowIndex !== null && wodRowIndex !== undefined ? Number(wodRowIndex) : null
  };

  const pat = PATTERNS[mov.pattern];
  const eq = EQUIPMENT_CATALOG.find((e) => e.id === mov.equipment);
  const diff = DIFFICULTY_BADGE[mov.difficulty] || DIFFICULTY_BADGE.normal;

  // The header is static markup in index.html (not lit-owned), so it is filled in place.
  const patBadge = document.getElementById('demoModalPatternBadge');
  patBadge.textContent = pat.label;
  patBadge.className = `text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md border whitespace-nowrap shrink-0 ${pat.color}`;

  const diffBadge = document.getElementById('demoModalDifficultyBadge');
  diffBadge.textContent = diff.label;
  diffBadge.className = `text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md border ${diff.cls}`;

  document.getElementById('demoModalEquipBadge').textContent = eq ? eq.name : 'Bodyweight';
  document.getElementById('demoModalTitle').textContent = mov.name;
  document.getElementById('demoModalCues').textContent = mov.cues;
  document.getElementById('demoModalScaling').textContent = mov.scaling;

  const modalCanvas = document.getElementById('demoModalCanvas');
  BiomechanicalStickAnimator.registerCanvas(modalCanvas, mov.poseType, { mode: 'continuous' });

  renderMovementProgressionInDemo(mov, context.wodRowIndex, data);

  const modal = document.getElementById('movementDemoModal');
  const card = document.getElementById('movementDemoCard');
  openModalEl(modal, card);

  if (card) {
    if (focusProgression) {
      requestAnimationFrame(() => {
        const progSection = document.getElementById('demoModalProgressionSection');
        if (progSection) {
          progSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    } else {
      card.scrollTop = 0;
    }
  }
  return true;
}

export function closeMovementDemoModal() {
  const modal = document.getElementById('movementDemoModal');
  const card = document.getElementById('movementDemoCard');
  closeModalEl(modal, card, () => {
    const modalCanvas = document.getElementById('demoModalCanvas');
    if (modalCanvas) {
      BiomechanicalStickAnimator.unregisterCanvas(modalCanvas);
    }
    const stepsContainer = document.getElementById('demoModalProgressionSteps');
    if (stepsContainer) {
      BiomechanicalStickAnimator.unregisterCanvasesIn(stepsContainer);
      render(nothing, stepsContainer);
    }
  });
}

/**
 * Wire the close button, backdrop, connection rows, the "all progressions"
 * button and Escape.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 */
export function bindMovementDemoModal({ ui }) {
  document
    .getElementById('closeDemoModalBtn')
    .addEventListener('click', () => ui.closeMovementDemoModal());
  bindBackdropClose('movementDemoModal', () => ui.closeMovementDemoModal());

  const demoStepsEl = document.getElementById('demoModalProgressionSteps');
  if (demoStepsEl) {
    demoStepsEl.addEventListener('click', (e) => {
      const applyBtn = e.target.closest('[data-apply-ladder-mov]');
      if (applyBtn) {
        e.stopPropagation();
        ui.applyLadderMovementToWod(applyBtn.dataset.applyLadderMov);
        return;
      }
      const stepRow = e.target.closest('[data-preview-ladder-mov]');
      if (stepRow) {
        const nextId = stepRow.dataset.previewLadderMov;
        if (nextId !== context?.movementId) {
          ui.openMovementDemoModal(nextId, {
            wodRowIndex: context?.wodRowIndex ?? null,
            focusProgression: false
          });
        }
      }
    });
  }

  // Jump to the progressions graph, remembering this movement so the graph's
  // back button can return here.
  const demoToAllBtn = document.getElementById('demoToAllProgressionsBtn');
  if (demoToAllBtn) {
    demoToAllBtn.addEventListener('click', () => {
      if (isModalShown(document.getElementById('scaleModal'))) {
        ui.closeMovementDemoModal();
        return;
      }
      const returnTo = context ? { ...context } : null;
      setReturnToDemo(returnTo);
      ui.closeMovementDemoModal();
      ui.openScaleModal('ALL', {
        showBackButton: Boolean(returnTo),
        selectedMovementId: returnTo?.movementId || null
      });
    });
  }

  registerEscapeClose('movementDemoModal', ESCAPE_PRIORITY.movementDemo, () =>
    ui.closeMovementDemoModal()
  );
}
