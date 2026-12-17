// lit-html templates for the progression graph: the shell (legend, viewport,
// zoom buttons), the stack pills, the edge arrows and the movement cards.
// Pure functions of the data passed in; graph-view.js decides when to draw.
import { html, nothing, svg } from 'lit-html';
import { EQUIPMENT_CATALOG, PATTERNS } from '../../data/index.js';
import { WORLD_PAD_X } from './trees.js';

// Shown only for keyboard focus (:focus-visible), so mouse use and the
// screenshots look the same as before.
const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-volt';

const equipmentName = (mov) =>
  EQUIPMENT_CATALOG.find((e) => e.id === mov.equipment)?.name || 'Bodyweight';

/** What a node's badge means, in words, for its accessible name. */
const RELATION_WORDS = {
  'SCALE-DOWN': 'scale-down (regression)',
  HARD: 'hard progression',
  EASY: 'easy',
  NORMAL: 'standard'
};

/**
 * Accessible name of a movement node: the movement, its gear, how it relates
 * to the rest of the tree and whether it is the selected one.
 */
export function nodeAriaLabel(mov, eqName, badgeLabel) {
  return `${mov.name} (${eqName}), ${RELATION_WORDS[badgeLabel] || badgeLabel.toLowerCase()}. Show form and cues`;
}

const ZOOM_BTN_CLASS =
  'w-7 h-7 rounded-lg bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-volt text-zinc-700 dark:text-zinc-200 font-mono font-bold flex items-center justify-center shadow-sm transition';

export function shellTemplate() {
  return html`
      <div class="flex flex-col gap-2 flex-1 min-h-0 h-full">
        <!-- Stack Tree Selector Pills -->
        <div id="graphStackBar" class="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
        </div>

        <!-- Legend & Interaction Hint -->
        <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[11px] font-mono shrink-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-bold">
              <span>↓</span><span>Scale-Down</span>
            </span>
            <span class="text-zinc-300 dark:text-zinc-700">·</span>
            <span class="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 font-bold">
              <span class="w-2.5 h-2.5 rounded-sm border border-dashed border-orange-500 inline-block"></span>
              <span>Gear Swap</span>
            </span>
            <span class="text-zinc-300 dark:text-zinc-700">·</span>
            <span class="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
              <span>⇄</span><span>No-Gear Alt</span>
            </span>
          </div>
          <span id="graphInteractionHint" class="text-zinc-400 dark:text-zinc-500 hidden sm:inline">Tap movement for form &amp; cues · Drag to pan · Scroll to zoom</span>
        </div>

        <!-- Pan & Zoom Tree Viewport -->
        <div id="graphViewport" role="group" aria-label="Movement progression graph. Tab to a movement and press Enter for form and cues; arrow keys move along the tree" class="relative flex-1 min-h-[200px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing">
          <div id="graphWorld" class="absolute top-0 left-0 origin-top-left will-change-transform">
            <svg id="graphEdgesSvg" class="absolute top-0 left-0 pointer-events-none overflow-visible" aria-hidden="true"></svg>
            <div id="graphCardsLayer" class="relative"></div>
          </div>

          <!-- Zoom Controls -->
          <div class="absolute top-2.5 right-2.5 flex flex-col gap-1 z-10">
            <button type="button" data-graph-action="zoom-in" title="Zoom In"
              class="${ZOOM_BTN_CLASS} text-sm">+</button>
            <button type="button" data-graph-action="zoom-out" title="Zoom Out"
              class="${ZOOM_BTN_CLASS} text-sm">−</button>
            <button type="button" data-graph-action="fit" title="Fit Tree"
              class="${ZOOM_BTN_CLASS} text-[11px]">FIT</button>
          </div>
        </div>
      </div>
    `;
}

/**
 * @param {Array<{tree: object, isActive: boolean, matchCount: number}>} pills
 */
export function stackPillsTemplate(pills) {
  return pills.map(
    ({ tree, isActive, matchCount }) => html`
        <button type="button" data-stack-jump=${tree.id}
          class="stack-pill-btn px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition whitespace-nowrap shrink-0 ${
            isActive
              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-volt dark:text-zinc-950 dark:border-volt'
              : matchCount > 0
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border-volt-600/60 dark:border-volt/60'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
          }">
          ${tree.label}${matchCount > 0 ? html` <span class="ml-1 px-1 rounded bg-volt/25 text-volt-800 dark:text-volt">${matchCount}</span>` : ''}
        </button>
      `
  );
}

/**
 * @param {Array<{source: string, target: string, d: string, opacity: number, focused: boolean}>} edges
 */
export function edgesTemplate(edges) {
  return svg`
      <defs>
        <marker id="blueArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" class="fill-blue-600 dark:fill-blue-400" />
        </marker>
        <marker id="blueArrowActive" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" class="fill-blue-600 dark:fill-blue-400" />
        </marker>
      </defs>
      ${edges.map(
        (e) =>
          svg`<path data-edge-src=${e.source} data-edge-tgt=${e.target} d=${e.d} fill="none" stroke="currentColor" class="text-blue-600 dark:text-blue-400 transition-opacity" stroke-width=${e.focused ? 2.6 : 2} opacity=${e.opacity} style="opacity: ${e.opacity}" marker-end=${e.focused ? 'url(#blueArrowActive)' : 'url(#blueArrow)'} />`
      )}
    `;
}

/**
 * @typedef {object} CardsContext
 * @property {string} activeTreeId
 * @property {string|null} selectedId
 * @property {{focusBlockId: string, neighborBlockIds: Set<string>}|null} focus
 * @property {Set<string>} searchMatchMovIds
 * @property {Record<string, string>} equipmentStates equipment id → off/optional/available
 * @property {(mov: object) => {label: string, cls: string}} badgeMeta
 * @property {(treeId: string) => string|undefined} treeLabel
 */

function treeHeaderTemplate(tree) {
  const patInfo = PATTERNS[tree.pattern] || { label: tree.pattern, color: '' };
  return html`
      <div style="left:${WORLD_PAD_X}px; top:16px; width:${tree.width - WORLD_PAD_X * 2}px;"
        class="absolute flex items-center gap-2 pointer-events-none">
        <span class="text-xs font-black uppercase tracking-wider text-zinc-800 dark:text-zinc-100 whitespace-nowrap">${tree.label}</span>
        <span class="text-[11px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap ${patInfo.color}">${patInfo.label}</span>
        <div class="h-px flex-1 bg-zinc-200 dark:bg-zinc-800"></div>
      </div>
    `;
}

function portalFooterTemplate(block, ctx) {
  if (block.portals.length === 0) return '';
  return html`
          <div class="pt-1 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center gap-1 overflow-hidden shrink-0">
            ${block.portals.slice(0, 1).map((p) => {
              const isAlt = p.kind === 'alt';
              const crossMark = p.targetTreeId !== ctx.activeTreeId ? ' ↗' : '';
              const cls = isAlt
                ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-700 dark:text-amber-300'
                : 'bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/25 text-blue-700 dark:text-blue-300';
              const label = isAlt
                ? `⇄ No gear: ${p.targetName}${crossMark}`
                : `↓ ${p.targetName} ↗`;
              const targetLabel = ctx.treeLabel(p.targetTreeId);
              const title = isAlt
                ? `No-gear alternative: ${p.targetName}${targetLabel ? ` (${targetLabel})` : ''}`
                : `Jump to ${p.targetName} in ${targetLabel || ''}`;
              return html`
                <button type="button" data-portal-target=${p.targetId}
                  class="pointer-events-auto w-full px-1.5 py-0.5 rounded border text-[11px] font-mono font-semibold truncate text-center transition ${cls}"
                  title=${title}>
                  ${label}
                </button>
              `;
            })}
          </div>
        `;
}

function statusPillTemplate(eqState) {
  if (eqState === 'off') {
    return html`<span class="text-[11px] font-mono uppercase px-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">Off</span>`;
  }
  if (eqState === 'optional') {
    return html`<span class="text-[11px] font-mono uppercase px-1 rounded bg-amber-600/15 text-amber-800 dark:text-amber-300">Opt</span>`;
  }
  return '';
}

function statusDotTemplate(eqState) {
  if (eqState === 'off') {
    return html`<span class="text-[11px] font-mono uppercase px-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-500">Off</span>`;
  }
  if (eqState === 'optional') {
    return html`<span class="text-[11px] font-mono uppercase px-1 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">Opt</span>`;
  }
  return '';
}

function singleBlockTemplate(b, opacityCls, hasSearchHit, ctx) {
  const mov = b.movements[0];
  const eqName = equipmentName(mov);
  const eqState = ctx.equipmentStates[mov.equipment] || 'off';
  const badge = ctx.badgeMeta(mov);
  const isSelected = mov.id === ctx.selectedId;
  const ringCls = isSelected
    ? 'border-blue-600 dark:border-volt ring-2 ring-blue-500/30 dark:ring-volt/30 shadow-md'
    : hasSearchHit
      ? 'border-volt-600 dark:border-volt ring-1 ring-volt/40'
      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600';

  return html`
          <div
            data-graph-block=${b.id}
            data-graph-node=${mov.id}
            role="button"
            tabindex="0"
            aria-label=${nodeAriaLabel(mov, eqName, badge.label)}
            aria-current=${isSelected ? 'true' : nothing}
            style="left:${b.x}px; top:${b.y}px; width:${b.w}px; height:${b.h}px;"
            class="absolute rounded-xl p-2 bg-white dark:bg-zinc-900 border ${ringCls} ${opacityCls} cursor-pointer transition-opacity flex flex-col justify-between shadow-sm select-none ${FOCUS_RING}"
          >
            <div class="flex items-center justify-between gap-1 shrink-0">
              <span class="text-[11px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${badge.cls}">
                ${badge.label}
              </span>
              ${statusPillTemplate(eqState)}
            </div>

            <div class="flex items-center gap-2 min-w-0 my-auto">
              <div class="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
                <canvas data-graph-pose=${mov.poseType} width="44" height="44" class="w-10 h-10 block"></canvas>
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-[11px] font-bold text-zinc-950 dark:text-white leading-tight line-clamp-2 break-words">
                  ${mov.name}
                </div>
              </div>
            </div>

            <div class="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate border-t border-zinc-100 dark:border-zinc-800/80 pt-0.5">
              ${eqName}
            </div>
            ${b.portals.length > 0 ? portalSpacerTemplate : ''}
          </div>
          ${singlePortalOverlayTemplate(b, opacityCls, ctx)}
        `;
}

// The jump button used to sit inside the node (a button in a role=button).
// The node keeps a spacer of the same size, and the button is drawn over it
// from a sibling layer, so it looks the same but is no longer nested.
const portalSpacerTemplate = html`
  <div class="pt-1 shrink-0 invisible" aria-hidden="true">
    <span class="block px-1.5 py-0.5 border text-[11px] font-mono">&nbsp;</span>
  </div>
`;

function singlePortalOverlayTemplate(b, opacityCls, ctx) {
  if (b.portals.length === 0) return '';
  return html`
          <div
            data-graph-block=${b.id}
            style="left:${b.x}px; top:${b.y}px; width:${b.w}px; height:${b.h}px;"
            class="absolute p-2 flex flex-col justify-end pointer-events-none ${opacityCls} transition-opacity"
          >
            ${portalFooterTemplate(b, ctx)}
          </div>
        `;
}

function groupRowTemplate(mov, ctx) {
  const eqName = equipmentName(mov);
  const eqState = ctx.equipmentStates[mov.equipment] || 'off';
  const isMovSel = mov.id === ctx.selectedId;
  const isMovHit = ctx.searchMatchMovIds.size > 0 && ctx.searchMatchMovIds.has(mov.id);
  const badge = ctx.badgeMeta(mov);
  const rowCls = isMovSel
    ? 'bg-blue-50 dark:bg-volt/15 border-blue-500 dark:border-volt'
    : isMovHit
      ? 'bg-volt/10 border-volt-600 dark:border-volt'
      : 'bg-zinc-50 dark:bg-zinc-950/70 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600';

  return html`
          <div
            data-graph-node=${mov.id}
            role="button"
            tabindex="0"
            aria-label=${nodeAriaLabel(mov, eqName, badge.label)}
            aria-current=${isMovSel ? 'true' : nothing}
            class="h-[30px] px-1.5 rounded-lg border ${rowCls} cursor-pointer flex items-center gap-1.5 min-w-0 transition-colors ${FOCUS_RING}"
            title="${mov.name} (${eqName})"
          >
            <canvas data-graph-pose=${mov.poseType} width="26" height="26" class="w-6 h-6 rounded bg-white dark:bg-zinc-900 shrink-0 block"></canvas>
            <div class="min-w-0 flex-1 leading-none">
              <div class="text-[11px] font-bold text-zinc-950 dark:text-white truncate">${mov.name}</div>
              <div class="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate mt-0.5">${eqName}</div>
            </div>
            <div class="flex items-center gap-0.5 shrink-0">
              ${statusDotTemplate(eqState)}
              <span class="text-[11px] font-mono font-bold uppercase px-1 py-0.5 rounded border ${badge.cls}">${badge.label === 'SCALE-DOWN' ? 'SCALE' : badge.label[0]}</span>
            </div>
          </div>
        `;
}

// Text that mixes a fixed glyph with data is bound as one string: a lit marker
// between "↔ " and the label splits the text node, which changes how Chrome
// shapes the arrow and shifts a few pixels in the screenshots.
function groupBlockTemplate(b, opacityCls, hasSearchHit, isSelectedBlock, ctx) {
  const groupBorder = isSelectedBlock
    ? 'border-blue-600 dark:border-volt ring-2 ring-blue-500/25 dark:ring-volt/25 shadow-md'
    : hasSearchHit
      ? 'border-volt-600 dark:border-volt ring-1 ring-volt/40'
      : 'border-dashed border-orange-400/70 dark:border-orange-500/45';

  return html`
        <div
          data-graph-block=${b.id}
          role="group"
          aria-label="${b.label}: gear swaps"
          style="left:${b.x}px; top:${b.y}px; width:${b.w}px; height:${b.h}px;"
          class="absolute rounded-xl p-1.5 bg-white/95 dark:bg-zinc-900/95 border ${groupBorder} ${opacityCls} transition-opacity flex flex-col justify-between shadow-sm select-none"
        >
          <div class="flex items-center justify-between gap-1 px-0.5 pb-1 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
            <span class="text-[11px] font-mono font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 truncate">
              ${`↔ ${b.label}`}
            </span>
            <span class="text-[11px] font-mono text-zinc-400 shrink-0">${b.movements.length}</span>
          </div>
          <div class="flex flex-col gap-1 pt-1">
            ${b.movements.map((mov) => groupRowTemplate(mov, ctx))}
          </div>
          ${portalFooterTemplate(b, ctx)}
        </div>
      `;
}

/**
 * The tree's title row and its blocks.
 * @param {object} tree
 * @param {CardsContext} ctx
 */
export function cardsTemplate(tree, ctx) {
  const { focus, searchMatchMovIds } = ctx;
  const hasSearch = searchMatchMovIds.size > 0;
  const blocks = tree.blocks.map((b) => {
    const isBlockFocused = focus ? focus.neighborBlockIds.has(b.id) : false;
    const isSelectedBlock = focus ? focus.focusBlockId === b.id : false;
    const hasSearchHit = hasSearch && b.movements.some((m) => searchMatchMovIds.has(m.id));

    let opacityCls = 'opacity-100';
    if (focus) opacityCls = isBlockFocused ? 'opacity-100' : 'opacity-30';
    else if (hasSearch) opacityCls = hasSearchHit ? 'opacity-100' : 'opacity-30';

    return b.type === 'single'
      ? singleBlockTemplate(b, opacityCls, hasSearchHit, ctx)
      : groupBlockTemplate(b, opacityCls, hasSearchHit, isSelectedBlock, ctx);
  });
  return html`${treeHeaderTemplate(tree)}${blocks}`;
}
