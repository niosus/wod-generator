// Movement demo modal: the animated movement, its cues and scaling, and its
// progression connections (harder, gear swaps, scale-downs). Rendered with
// lit-html; see ../README.md.
import { html, nothing, render } from 'lit-html';
import {
  BiomechanicalStickAnimator,
  gearNames,
  gearOf,
  MOVEMENTS_DB,
  ProgressionEngine
} from '../../core/index.js';
import { icon } from '../icon.js';
import { animateHeight, MS, play, reducedMotion } from '../motion.js';
import { nameTemplate } from '../wrapping.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  isModalShown,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';
import { bindSheetDrag } from './sheet-drag.js';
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

const RX_CLASS = 'font-semibold text-ink';

function relationRowTemplate(targetId, canApply, data) {
  const targetMov = findMovement(targetId);
  if (!targetMov) return nothing;
  const eqName = gearNames(targetMov) || 'Bodyweight';
  const isGearOff = gearOf(targetMov).some((id) => (data.equipmentStates[id] || 'off') === 'off');

  return html`
    <div
      data-preview-ladder-mov=${targetMov.id}
      class="surface-row surface-tap flex items-center gap-3 min-h-16 py-2 pl-2.5 pr-3"
    >
      <div class="w-12 h-12 rounded-xl bg-page shrink-0 overflow-hidden">
        <canvas data-demo-ladder-pose=${targetMov.poseType} width="52" height="52" class="w-12 h-12 block"></canvas>
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-base font-semibold text-ink break-words leading-tight text-balance">${nameTemplate(targetMov.name)}</div>
        <div class="flex flex-wrap gap-x-2 text-sm text-sub leading-snug">
          <span>${eqName}</span>
          ${targetMov.difficulty === 'hard' ? html`<span class=${RX_CLASS}>Rx+</span>` : nothing}
          ${isGearOff ? html`<span class="font-semibold text-rose">Not in your gear</span>` : nothing}
        </div>
      </div>
      ${
        canApply
          ? html`
        <button
          type="button"
          data-apply-ladder-mov=${targetMov.id}
          aria-label="Use ${targetMov.name}"
          class="touch-target press shrink-0 h-9 px-4 rounded-full bg-fill text-tint font-semibold text-[0.9375rem]"
        >
          Use
        </button>
      `
          : icon('chevron-right', 'w-[1.125rem] h-[1.125rem] shrink-0 text-faint')
      }
    </div>
  `;
}

const relationSectionTemplate = (title, rows) => html`
  <div>
    <h4 class="mx-4 mt-5 mb-2 text-[0.9375rem] font-semibold text-sub">${title}</h4>
    <div class="surface-group" style="--row-inset: 4.375rem">${rows}</div>
  </div>
`;

const emptyConnectionsTemplate = html`
  <p class="mx-4 mt-5 text-[0.9375rem] text-sub">No other versions of this movement.</p>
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

// The parts outside the progression section are static markup in index.html (not
// lit-owned), so they are filled in place.
function fillDemo(mov, data) {
  document.getElementById('demoModalEquip').textContent = gearNames(mov) || 'Bodyweight';
  const difficulty = document.getElementById('demoModalDifficultyBadge');
  difficulty.textContent = { hard: 'Rx+', easy: 'Easy' }[mov.difficulty] ?? '';
  difficulty.className = difficulty.textContent ? RX_CLASS : 'hidden';
  document.getElementById('demoModalTitle').textContent = mov.name;
  document.getElementById('demoModalCues').textContent = mov.cues;
  document.getElementById('demoModalScaling').textContent = mov.scaling;

  const canvas = document.getElementById('demoModalCanvas');
  BiomechanicalStickAnimator.registerCanvas(canvas, mov.poseType, { mode: 'continuous' });
  renderMovementProgressionInDemo(mov, context.wodRowIndex, data);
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

  const modal = document.getElementById('movementDemoModal');
  const card = document.getElementById('movementDemoCard');
  const body = document.getElementById('movementDemoBody');
  if (isModalShown(modal)) {
    // Another movement in the same sheet: it changes height and the new content fades in.
    animateHeight(card, () => fillDemo(mov, data));
    play(body, [{ opacity: 0 }, { opacity: 1 }], { ms: MS.quick, key: 'content' });
  } else {
    fillDemo(mov, data);
  }
  openModalEl(modal, card);

  body.scrollTop = 0;
  if (focusProgression) {
    requestAnimationFrame(() => {
      const section = document.getElementById('demoModalProgressionSection');
      body.scrollTo({
        top: section.offsetTop,
        behavior: reducedMotion() ? 'instant' : 'smooth'
      });
    });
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
  bindSheetDrag({
    modal: document.getElementById('movementDemoModal'),
    card: document.getElementById('movementDemoCard'),
    handle: document.querySelector('#movementDemoModal .surface-handle'),
    close: () => ui.closeMovementDemoModal()
  });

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
