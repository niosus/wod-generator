// Movement demo modal: the animated movement, its cues and scaling, and its
// progression connections (harder, gear swaps, scale-downs). Rendered with
// lit-html; see ../README.md.
import { html, nothing, render } from 'lit-html';
import {
  BiomechanicalStickAnimator,
  EQUIPMENT_CATALOG,
  MOVEMENTS_DB,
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
 */

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

const RX_CLASS = 'font-semibold text-zinc-950 dark:text-zinc-50';

function relationRowTemplate(targetId, canApply, data) {
  const targetMov = findMovement(targetId);
  if (!targetMov) return nothing;
  const eqName = EQUIPMENT_CATALOG.find((e) => e.id === targetMov.equipment)?.name || 'Bodyweight';
  const isGearOff = (data.equipmentStates[targetMov.equipment] || 'off') === 'off';

  return html`
    <div
      data-preview-ladder-mov=${targetMov.id}
      class="cursor-pointer rounded-xl p-2 -mx-2 flex items-center gap-3 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
    >
      <div class="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-950 shrink-0 overflow-hidden">
        <canvas data-demo-ladder-pose=${targetMov.poseType} width="52" height="52" class="w-11 h-11 block"></canvas>
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-sm font-semibold text-zinc-950 dark:text-zinc-50 break-words leading-snug">${targetMov.name}</div>
        <div class="flex flex-wrap gap-x-2 text-xs text-zinc-600 dark:text-zinc-400 leading-snug">
          <span>${eqName}</span>
          ${targetMov.difficulty === 'hard' ? html`<span class=${RX_CLASS}>Rx+</span>` : nothing}
          ${isGearOff ? html`<span class="font-semibold text-rose-700 dark:text-rose-300">Not in your gear</span>` : nothing}
        </div>
      </div>
      ${
        canApply
          ? html`
        <button
          type="button"
          data-apply-ladder-mov=${targetMov.id}
          aria-label="Use ${targetMov.name}"
          class="touch-target shrink-0 h-9 px-4 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-950 dark:text-zinc-50 font-semibold text-sm transition"
        >
          Use
        </button>
      `
          : icon('chevron-right', 'w-4 h-4 shrink-0 text-zinc-400')
      }
    </div>
  `;
}

const relationSectionTemplate = (title, rows) => html`
  <div>
    <h4 class="text-sm font-semibold text-zinc-950 dark:text-zinc-50 mb-1">${title}</h4>
    ${rows}
  </div>
`;

const emptyConnectionsTemplate = html`
  <p class="text-sm text-zinc-600 dark:text-zinc-400">No other versions of this movement.</p>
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
  const stepsContainer = document.getElementById('demoModalProgressionSteps');
  const toAllBtn = document.getElementById('demoToAllProgressionsBtn');
  if (!stepsContainer) return;

  if (toAllBtn) {
    toAllBtn.dataset.targetPattern = mov.pattern;
  }

  const parents = engineList('getVerticalParents', mov.id);
  const peers = engineList('getLateralPeers', mov.id);
  const scaleChain = engineList('getScaleDownChain', mov.id);

  const canApply = Boolean(
    wodRowIndex !== null &&
      wodRowIndex !== undefined &&
      data.currentWod &&
      Array.isArray(data.currentWod.items) &&
      data.currentWod.items[wodRowIndex]
  );
  const rows = (ids) => ids.map((id) => relationRowTemplate(id, canApply, data));

  const sections = [
    ['Harder', parents],
    ['Similar', peers],
    ['Easier', scaleChain]
  ]
    .filter(([, ids]) => ids.length > 0)
    .map(([title, ids]) => relationSectionTemplate(title, rows(ids)));

  BiomechanicalStickAnimator.unregisterCanvasesIn(stepsContainer);
  render(sections.length > 0 ? sections : emptyConnectionsTemplate, stepsContainer);

  stepsContainer.querySelectorAll('canvas[data-demo-ladder-pose]').forEach((canvas) => {
    BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.demoLadderPose, {
      mode: 'static'
    });
  });
}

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

  const eq = EQUIPMENT_CATALOG.find((e) => e.id === mov.equipment);

  // The header is static markup in index.html (not lit-owned), so it is filled in place.
  document.getElementById('demoModalEquip').textContent = eq ? eq.name : 'Bodyweight';
  const difficulty = document.getElementById('demoModalDifficultyBadge');
  difficulty.textContent = { hard: 'Rx+', easy: 'Easy' }[mov.difficulty] ?? '';
  difficulty.className = difficulty.textContent ? RX_CLASS : 'hidden';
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
