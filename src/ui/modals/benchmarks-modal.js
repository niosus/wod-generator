// Classical benchmarks modal: filter chips, search and the benchmark cards.
// Rendered with lit-html; see ../README.md.
import { html, render } from 'lit-html';
import { CLASSICAL_BENCHMARKS, MOVEMENTS_DB, WorkoutGenerator } from '../../core/index.js';
import { icon } from '../icon.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';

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
  const isGirl = bm.category.toLowerCase().includes('girl');
  const isHero = bm.category.toLowerCase().includes('hero');
  const hasHard = bm.items.some((it) => {
    const m = MOVEMENTS_DB.find((x) => x.id === it.movementId);
    return m && m.difficulty === 'hard';
  });

  return html`
    <div
      data-load-benchmark=${bm.id}
      role="button"
      tabindex="0"
      aria-label=${`Load ${bm.title}`}
      class="cursor-pointer bg-zinc-50 dark:bg-zinc-950/60 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 border ${
        eligible ? 'border-zinc-950/30 dark:border-volt/40' : 'border-zinc-200 dark:border-zinc-800'
      } rounded-xl p-3.5 flex flex-col justify-between gap-2.5 transition"
    >
      <div>
        <div class="flex items-start sm:items-center justify-between gap-2 mb-1.5">
          <div class="flex flex-wrap items-center gap-1.5 min-w-0">
            <span class="font-bold text-sm text-zinc-950 dark:text-white">${bm.title}</span>
            <span class="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300">
              ${isGirl ? 'GIRL' : isHero ? 'HERO' : 'SPECIAL'}
            </span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            ${hasHard ? html`<span class="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30">RX+</span>` : ''}
            <span class="text-[10px] font-mono px-2 py-0.5 rounded border ${
              eligible
                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-volt/15 dark:text-volt dark:border-volt/30'
                : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700'
            }">
              ${eligible ? 'Ready' : 'Gear Needed'}
            </span>
          </div>
        </div>
        <div class="flex items-center justify-between gap-2 mb-2">
          <div class="text-[11px] font-mono text-zinc-600 dark:text-zinc-300">${WorkoutGenerator.formatBannerPrescriptionHeader(bm.prescriptionHeader, bm.format)}</div>
          <span class="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
            ${icon('clock', 'w-3 h-3 shrink-0')}
            <span>${WorkoutGenerator.getClockBadgeLabel(bm)}</span>
          </span>
        </div>
        <ul class="text-xs text-zinc-600 dark:text-zinc-300 space-y-0.5">
          ${bm.items.map((it) => html`<li>• ${it.label}</li>`)}
        </ul>
      </div>
      <div class="text-[11px] font-mono font-semibold text-zinc-950 dark:text-volt flex items-center justify-end gap-1 pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
        <span>Load Workout</span>
        ${icon('arrow-right', 'w-3.5 h-3.5')}
      </div>
    </div>
  `;
}

const emptyListTemplate = html`
  <div class="col-span-2 text-center py-8 text-xs text-zinc-500 dark:text-zinc-400">
    No classical benchmarks match your current filter.
  </div>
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
      : list.map((bm) => benchmarkCardTemplate(bm, isEligible(bm))),
    getListEl()
  );
}

const FILTER_BASE_CLASS =
  'bfilter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border';
const FILTER_ACTIVE_CLASS =
  'bg-zinc-950 text-white border-zinc-950 dark:bg-volt dark:text-zinc-950 dark:border-volt';
const FILTER_IDLE_CLASS =
  'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:text-zinc-950 dark:hover:text-white';

export function updateBenchmarkFilterButtons(filter) {
  document.querySelectorAll('.bfilter-btn').forEach((b) => {
    const isMatch = b.dataset.bfilter === filter;
    b.className = `${FILTER_BASE_CLASS} ${isMatch ? FILTER_ACTIVE_CLASS : FILTER_IDLE_CLASS}`;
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
