// Share sheet: draws the rows of src/sharing/share-actions.js and runs the tapped one.
// lit-html; see ../README.md.
import { html } from 'lit-html';
import {
  createShareContext,
  getAvailableShareGroups,
  getShareActionById,
  getShareCapabilities
} from '../../sharing/share-actions.js';
import { icon } from '../icon.js';
import { renderOwned } from '../render-owned.js';
import { showToast } from '../shell/toast.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  isModalShown,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';

const DONE_RESET_MS = 1800;

/**
 * The open sheet, or null. Async steps compare their `ctx` with `session.ctx`, so a
 * late result can never touch a newer sheet.
 * @type {null | { ctx: object, groups: object[], rows: Map<string, 'busy' | 'done'>, timers: Map<string, number> }}
 */
let session = null;

const getModal = () => document.getElementById('shareModal');
const getBody = () => document.getElementById('shareModalBody');

const rowTemplate = (action, state) => html`
  <button
    type="button"
    data-share-action=${action.id}
    data-state=${state}
    aria-busy=${state === 'busy' ? 'true' : 'false'}
    class="w-full flex items-center gap-3 px-2 py-2 rounded-xl text-left transition hover:bg-zinc-100 dark:hover:bg-zinc-800/70 data-[state=busy]:opacity-60 data-[state=busy]:cursor-wait"
  >
    <span class="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0">
      ${
        state === 'done'
          ? icon('check', 'w-4 h-4 text-volt-600 dark:text-volt')
          : icon(action.icon, 'w-4 h-4')
      }
    </span>
    <span class="min-w-0 flex-1">
      <span class="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">${action.label}</span>
      <span class="block text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">${
        state === 'done' && action.successLabel ? action.successLabel : action.description
      }</span>
    </span>
  </button>
`;

export function shareSheetTemplate(groups, rows = new Map()) {
  return groups.map(
    (group, i) => html`
      <p class="px-2 ${i === 0 ? 'pt-1' : 'pt-3'} pb-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">${group.label}</p>
      ${group.actions.map((action) => rowTemplate(action, rows.get(action.id) ?? 'idle'))}
    `
  );
}

function draw() {
  if (session) renderOwned(shareSheetTemplate(session.groups, session.rows), getBody());
}

function setRow(ctx, id, state) {
  if (!session || session.ctx !== ctx) return;
  clearTimeout(session.timers.get(id));
  session.timers.delete(id);
  if (state === 'idle') session.rows.delete(id);
  else session.rows.set(id, state);
  draw();
}

// Call synchronously from the click: `action.run` must start before any `await`.
export async function runShareAction(action, ctx) {
  if (!session || session.ctx !== ctx || session.rows.get(action.id) === 'busy') return;
  setRow(ctx, action.id, 'busy');

  let result;
  try {
    result = await action.run(ctx);
  } catch (err) {
    console.error(`Share action "${action.id}" failed:`, err);
    setRow(ctx, action.id, 'idle');
    showToast(action.failureMessage || 'Could not share the workout.', 'error');
    return;
  }

  if (!result || result.cancelled) {
    setRow(ctx, action.id, 'idle');
    return;
  }

  showToast(result.message || 'Done!');
  if (result.close) {
    closeShareModal(ctx);
    return;
  }
  setRow(ctx, action.id, 'done');
  if (session && session.ctx === ctx) {
    session.timers.set(
      action.id,
      setTimeout(() => setRow(ctx, action.id, 'idle'), DONE_RESET_MS)
    );
  }
}

/** Open the sheet for `wod` (captured here). False if there is nothing to share or it is open. */
export function openShareModal(wod) {
  const modal = getModal();
  const body = getBody();
  if (!wod || !modal || !body || isModalShown(modal)) return false;

  let ctx;
  try {
    ctx = createShareContext(wod);
  } catch (err) {
    console.error('Share sheet error:', err);
    showToast('Could not prepare this workout for sharing.', 'error');
    return false;
  }
  ctx.prepare(); // start the slow work now so taps are instant

  session = {
    ctx,
    groups: getAvailableShareGroups(getShareCapabilities()),
    rows: new Map(),
    timers: new Map()
  };
  document.getElementById('shareModalSubtitle').textContent = ctx.title;
  draw();
  openModalEl(modal, document.getElementById('shareModalCard'));
  return true;
}

/** Close the sheet. With `ctx`, only if the sheet is still showing that workout. */
export function closeShareModal(ctx = null) {
  if (!session || (ctx && session.ctx !== ctx)) return;
  for (const timer of session.timers.values()) clearTimeout(timer);
  session = null;
  closeModalEl(getModal(), document.getElementById('shareModalCard'));
}

export function bindShareModal({ ui }) {
  document.getElementById('shareWodBtn').addEventListener('click', () => ui.openShareModal());
  document
    .getElementById('closeShareModalBtn')
    .addEventListener('click', () => ui.closeShareModal());
  bindBackdropClose('shareModal', () => ui.closeShareModal());

  getBody().addEventListener('click', (e) => {
    const row = e.target.closest('[data-share-action]');
    const action = row && getShareActionById(row.dataset.shareAction);
    if (action && session) runShareAction(action, session.ctx);
  });

  registerEscapeClose('shareModal', ESCAPE_PRIORITY.share, () => ui.closeShareModal());
}
