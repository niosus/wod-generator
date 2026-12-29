// Classical benchmarks modal: filter chips, search and the benchmark cards.
// Rendered with lit-html; see ../README.md.
import { html, nothing, render } from 'lit-html';
import { CLASSICAL_BENCHMARKS, MOVEMENTS_DB, WorkoutGenerator } from '../../core/index.js';
import { chipClass } from '../control-classes.js';
import { icon } from '../icon.js';
import { plainPrescription, titleCase } from '../labels.js';
import { nameTemplate } from '../wrapping.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';
import { bindSheetDrag } from './sheet-drag.js';

let activeFilter = 'all';

export const getBenchmarkFilter = () => activeFilter;
export const setBenchmarkFilter = (filter) => {
  activeFilter = filter;
};

const getListEl = () => document.getElementById('benchmarksListContainer');

/**
 * Benchmarks matching `filter` ('all' | 'eligible' | 'girls' | 'heroes') and the search text.
 * @param {(bm: object) => boolean} isEligible
 */
export function filterBenchmarks(filter, searchQuery, isEligible) {
  return CLASSICAL_BENCHMARKS.filter((b) => {
    let matchesFilter = true;
    if (filter === 'eligible') matchesFilter = isEligible(b);
    else if (filter === 'girls') matchesFilter = b.category.toLowerCase().includes('girl');
    else if (filter === 'heroes') matchesFilter = b.category.toLowerCase().includes('hero');

    if (!matchesFilter) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.items.some((it) => it.label.toLowerCase().includes(q)) ||
      (b.stimulus && b.stimulus.toLowerCase().includes(q))
    );
  });
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export function benchmarkCardTemplate(bm, eligible) {
  const isRx = bm.items.some((it) => {
    const m = MOVEMENTS_DB.find((x) => x.id === it.movementId);
    return m && m.difficulty === 'hard';
  });

  return html`
    <div
      data-load-benchmark=${bm.id}
      role="button"
      tabindex="0"
      class="surface-row surface-tap flex items-center gap-3 py-3 pl-4 pr-3"
    >
      <div class="min-w-0 flex-1 text-sm leading-snug text-sub">
        <div class="flex flex-wrap items-baseline gap-x-2">
          <span class="text-[1.0625rem] font-semibold text-ink">${titleCase(bm.title)}</span>
          ${isRx ? html`<span class="font-semibold text-ink">Rx+</span>` : nothing}
          ${eligible ? nothing : html`<span class="font-semibold text-rose">Needs other gear</span>`}
        </div>
        <div class="flex flex-wrap gap-x-3">
          <span class="text-balance">${nameTemplate(plainPrescription(bm))}</span>
          <span class="tabular-nums whitespace-nowrap">${WorkoutGenerator.getClockBadgeLabel(bm)}</span>
        </div>
        <ul class="mt-1">
          ${bm.items.map((it) => html`<li class="text-balance">${nameTemplate(it.label)}</li>`)}
        </ul>
      </div>
      ${icon('chevron-right', 'w-[1.125rem] h-[1.125rem] shrink-0 text-faint')}
    </div>
  `;
}

const emptyListTemplate = html`
  <div class="text-center py-8 text-base text-sub">No benchmarks match.</div>
`;

// ---------------------------------------------------------------------------
// Rendering & lifecycle
// ---------------------------------------------------------------------------

/**
 * @param {string} filter
 * @param {string} searchQuery
 * @param {(bm: object) => boolean} isEligible
 */
export function renderBenchmarksModal(filter, searchQuery, isEligible) {
  const list = filterBenchmarks(filter, searchQuery, isEligible);
  render(
    list.length === 0
      ? emptyListTemplate
      : html`<div class="surface-group">
          ${list.map((bm) => benchmarkCardTemplate(bm, isEligible(bm)))}
        </div>`,
    getListEl()
  );
}

export function updateBenchmarkFilterButtons(filter) {
  document.querySelectorAll('.bfilter-btn').forEach((b) => {
    const isMatch = b.dataset.bfilter === filter;
    b.className = `bfilter-btn ${chipClass(isMatch)}`;
  });
}

/**
 * @param {string} filter
 * @param {() => void} render draws the list for `filter` with an empty search
 * @returns {boolean} false when the modal is missing
 */
export function openBenchmarksModal(filter, render) {
  const modal = document.getElementById('benchmarksModal');
  const card = document.getElementById('benchmarksModalCard');
  if (!modal) return false;

  activeFilter = filter;
  const searchInput = document.getElementById('benchmarksSearchInput');
  if (searchInput) searchInput.value = '';
  updateBenchmarkFilterButtons(filter);
  render();
  openModalEl(modal, card);
  return true;
}

export function closeBenchmarksModal() {
  const modal = document.getElementById('benchmarksModal');
  const card = document.getElementById('benchmarksModalCard');
  closeModalEl(modal, card);
}

/**
 * Wire the open/close buttons, backdrop, filters, search, card clicks and Escape.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {(bm: object) => void} deps.loadBenchmark show `bm` as the workout
 *   (the facade guards a running timer and closes this modal)
 */
export function bindBenchmarksModal({ ui, loadBenchmark }) {
  activeFilter = 'all';
  document.getElementById('openBenchmarksModalBtn').addEventListener('click', () => {
    ui.openBenchmarksModal(activeFilter || 'all');
  });
  document.getElementById('closeBenchmarksModalBtn').addEventListener('click', () => {
    ui.closeBenchmarksModal();
  });
  bindBackdropClose('benchmarksModal', () => ui.closeBenchmarksModal());
  bindSheetDrag({
    modal: document.getElementById('benchmarksModal'),
    card: document.getElementById('benchmarksModalCard'),
    handle: document.querySelector('#benchmarksModal .surface-handle'),
    close: () => ui.closeBenchmarksModal()
  });

  const searchInput = document.getElementById('benchmarksSearchInput');
  const rerender = (query) => {
    ui.renderBenchmarksModal(activeFilter || 'all', query);
    const container = getListEl();
    if (container) container.scrollTop = 0;
  };

  document.querySelectorAll('.bfilter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.bfilter;
      ui.updateBenchmarkFilterButtons(activeFilter);
      rerender(searchInput ? searchInput.value : '');
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => rerender(e.target.value));
  }

  getListEl().addEventListener('click', (e) => {
    const card = e.target.closest('[data-load-benchmark]');
    if (!card) return;
    const bm = CLASSICAL_BENCHMARKS.find((b) => b.id === card.dataset.loadBenchmark);
    if (bm) loadBenchmark(bm, card);
  });

  // The cards are role="button": Enter and Space load them, like a click.
  getListEl().addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('[data-load-benchmark]');
    if (!card || card !== e.target) return;
    e.preventDefault();
    card.click();
  });

  registerEscapeClose('benchmarksModal', ESCAPE_PRIORITY.benchmarks, () =>
    ui.closeBenchmarksModal()
  );
}
