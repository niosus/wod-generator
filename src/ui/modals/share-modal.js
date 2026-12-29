// Share sheet: draws the rows of src/sharing/share-actions.js and runs the tapped one.
// lit-html; see ../README.md.
import { html, nothing } from 'lit-html';
import { renderFrame } from '../../animator/index.js';
import {
  IMAGE_THEMES,
  createShareContext,
  getAvailableShareGroups,
  getShareActionById,
  getShareCapabilities
} from '../../sharing/share-actions.js';
import { icon } from '../icon.js';
import { renderOwned } from '../render-owned.js';
import { segmented } from '../segmented.js';
import { showToast } from '../shell/toast.js';
import {
  ESCAPE_PRIORITY,
  bindBackdropClose,
  closeModalEl,
  isModalShown,
  openModalEl,
  registerEscapeClose
} from './modal-base.js';
import { bindSheetDrag } from './sheet-drag.js';

const DONE_RESET_MS = 1800;

/** @typedef {{ theme: string, src: string, failed?: boolean }} ShareImage */

const THEME_OPTIONS = IMAGE_THEMES.map((value) => ({
  value,
  label: value === 'light' ? 'Light' : 'Dark'
}));

/**
 * The open sheet, or null. Async steps compare their `ctx` with `session.ctx`, so a
 * late result can never touch a newer sheet.
 * `image` is what the preview shows: its `src` stays the last picture until the next is drawn.
 * @type {null | { ctx: object, groups: object[], rows: Map<string, 'busy' | 'done'>,
 *   timers: Map<string, number>, image: ShareImage, urls: Map<string, string> }}
 */
let session = null;

const getModal = () => document.getElementById('shareModal');
const getBody = () => document.getElementById('shareModalBody');

const rowTemplate = (action, state) => html`
  <button
    type="button"
    title=${action.description}
    data-share-action=${action.id}
    data-state=${state}
    aria-busy=${state === 'busy' ? 'true' : 'false'}
    class="surface-row surface-tap w-full flex items-center gap-3 min-h-[3.25rem] px-4 text-left data-[state=busy]:opacity-60 data-[state=busy]:cursor-wait"
  >
    <span class="w-5 h-5 text-sub flex items-center justify-center shrink-0">
      ${state === 'done' ? icon('check', 'w-5 h-5 text-tint') : icon(action.icon, 'w-5 h-5')}
    </span>
    <span class="text-base text-ink">${
      state === 'done' && action.successLabel ? action.successLabel : action.label
    }</span>
  </button>
`;

const imageTemplate = ({ theme, src, failed }) => html`
  <div class="share-preview">
    ${src ? html`<img src=${src} alt="Preview of the workout image" draggable="false" />` : nothing}
    ${failed ? html`<p>The image could not be drawn.</p>` : nothing}
  </div>
  ${segmented({
    name: 'share-theme',
    label: 'Image theme',
    value: theme,
    options: THEME_OPTIONS
  })}
`;

/** @param {ShareImage} [image] */
export function shareSheetTemplate(groups, rows = new Map(), image = { theme: 'dark', src: '' }) {
  return groups.map(
    (group) => html`
      ${group.id === 'image' ? imageTemplate(image) : nothing}
      <div role="group" aria-label=${group.label} class="surface-group" style="--row-inset: 3rem">
        ${group.actions.map((action) => rowTemplate(action, rows.get(action.id) ?? 'idle'))}
      </div>
    `
  );
}

function draw() {
  if (session) {
    renderOwned(shareSheetTemplate(session.groups, session.rows, session.image), getBody());
  }
}

/** Show the picture in the context's theme: exactly the file that the image rows send. */
async function showImage(ctx) {
  const { theme } = ctx;
  let blob = null;
  try {
    blob = await ctx.getBlob();
  } catch (err) {
    console.error('Share image error:', err);
  }
  if (!session || session.ctx !== ctx || ctx.theme !== theme) return;
  if (blob && !session.urls.has(theme)) session.urls.set(theme, URL.createObjectURL(blob));
  session.image = { theme, src: session.urls.get(theme) ?? '', failed: !blob };
  draw();
}

function chooseTheme(theme) {
  const { ctx } = session;
  if (theme === ctx.theme) return;
  ctx.setTheme(theme);
  session.image = { ...session.image, theme };
  draw();
  showImage(ctx);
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
    ctx = createShareContext(wod, undefined, renderFrame.isLightTheme() ? 'light' : 'dark');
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
    timers: new Map(),
    image: { theme: ctx.theme, src: '' },
    urls: new Map()
  };
  draw();
  if (session.groups.some((group) => group.id === 'image')) showImage(ctx);
  openModalEl(modal, document.getElementById('shareModalCard'));
  return true;
}

/** Close the sheet. With `ctx`, only if the sheet is still showing that workout. */
export function closeShareModal(ctx = null) {
  if (!session || (ctx && session.ctx !== ctx)) return;
  for (const timer of session.timers.values()) clearTimeout(timer);
  // The picture on screen stays while the sheet slides away.
  for (const url of session.urls.values()) URL.revokeObjectURL(url);
  session = null;
  closeModalEl(getModal(), document.getElementById('shareModalCard'));
}

export function bindShareModal({ ui }) {
  document.getElementById('shareWodBtn').addEventListener('click', () => ui.openShareModal());
  document
    .getElementById('closeShareModalBtn')
    .addEventListener('click', () => ui.closeShareModal());
  bindBackdropClose('shareModal', () => ui.closeShareModal());
  bindSheetDrag({
    modal: document.getElementById('shareModal'),
    card: document.getElementById('shareModalCard'),
    handle: document.querySelector('#shareModal .surface-handle'),
    close: () => ui.closeShareModal()
  });

  getBody().addEventListener('click', (e) => {
    const theme = e.target.closest('[data-segmented="share-theme"] [data-value]');
    if (theme && session) chooseTheme(theme.dataset.value);
    const row = e.target.closest('[data-share-action]');
    const action = row && getShareActionById(row.dataset.shareAction);
    if (action && session) runShareAction(action, session.ctx);
  });

  registerEscapeClose('shareModal', ESCAPE_PRIORITY.share, () => ui.closeShareModal());
}
