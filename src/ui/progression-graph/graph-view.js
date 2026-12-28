// The progression graph view: one stack tree at a time, pan and zoom, portals
// to other trees. Rendered with lit-html (templates.js); see ../README.md.
import { keyed } from 'lit-html/directives/keyed.js';
import { render } from 'lit-html';
import { MOVEMENTS_DB, gearNames, PATTERNS, ProgressionEngine } from '../../data/index.js';
import { BiomechanicalStickAnimator } from '../../animator/index.js';
import { renderOwned } from '../render-owned.js';
import {
  BLOCK_W,
  COL_GAP,
  GROUP_BLOCKS,
  GROUP_HEADER_H,
  GROUP_ITEM_H,
  GROUP_PAD_BOTTOM,
  PORTAL_H,
  ROW_GAP,
  SINGLE_H,
  STACK_TREES,
  WORLD_PAD_X,
  WORLD_PAD_Y
} from './trees.js';
import { cardsTemplate, edgesTemplate, shellTemplate, stackPillsTemplate } from './templates.js';

const isFocusVisible = (el) => {
  try {
    return el.matches(':focus-visible');
  } catch {
    return false;
  }
};

const WEIGHTS = new Set(['kettlebell', 'dumbbell', 'barbell', 'wall_ball']);

/**
 * The easier move the graph draws an arrow to. A weighted move scales down by weight, so its
 * easier version without weights is left out: the pill on its card names it instead.
 */
const easierInGraph = (mov, movById) => {
  const easier = movById.get(mov.scaleDownId);
  if (!easier) return null;
  const dropsTheWeight = Boolean(mov.load) && !WEIGHTS.has(easier.equipment);
  return dropsTheWeight ? null : easier.id;
};

class ProgressionGraphView {
  constructor() {
    this._container = null;
    this._viewportEl = null;
    this._worldEl = null;
    this._svgEl = null;
    this._cardsLayerEl = null;
    this._inspectorEl = null;
    this._stackBarEl = null;

    this._blocks = [];
    this._blockById = new Map();
    this._blockByMovId = new Map();
    this._blockByTreeAndMov = new Map();
    this._movById = new Map();
    this._trees = [];
    this._treeById = new Map();

    this._adjScaleIn = new Map();
    this._adjScaleOut = new Map();
    this._adjPeers = new Map();
    this._searchMatchMovIds = new Set();

    this._patternFilter = 'ALL';
    this._searchQuery = '';
    this._activeTreeId = STACK_TREES[0].id;
    this._selectedId = null;

    this._cam = { tx: 0, ty: 0, zoom: 1 };
    this._pointers = new Map();
    this._panStart = null;
    this._pinchStart = null;
    this._dragMoved = false;
    this._wasMultiTouch = false;
    this._downNodeId = null;
    this._onInspectMovement = null;
    this._keyHandler = null;
    this._resizeObserver = null;
    this._lastViewportSize = { w: 0, h: 0 };
    this._getEquipmentStates = () => ({});
    this._mountGeneration = 0;
    this._renderGeneration = 0;
  }

  mount(container, options = {}) {
    this.destroy();
    if (!container) return;

    this._container = container;
    this._patternFilter = options.patternFilter || 'ALL';
    this._searchQuery = options.searchQuery || '';
    this._onInspectMovement = options.onInspectMovement || null;
    this._selectedId = options.selectedId || null;
    if (options.getEquipmentStates) this._getEquipmentStates = options.getEquipmentStates;

    this._buildTreesAndGraph();

    // Pick initial stack tree matching selectedId, search query, or patternFilter
    if (this._selectedId && this._blockByMovId.has(this._selectedId)) {
      this._activeTreeId = this._blockByMovId.get(this._selectedId).treeId;
    } else {
      this._activeTreeId = this._pickBestTreeForFilter();
    }

    // A fresh shell per mount: the old listeners go with the old nodes.
    this._mountGeneration += 1;
    renderOwned(keyed(this._mountGeneration, shellTemplate()), container);

    this._viewportEl = container.querySelector('#graphViewport');
    this._worldEl = container.querySelector('#graphWorld');
    this._svgEl = container.querySelector('#graphEdgesSvg');
    this._cardsLayerEl = container.querySelector('#graphCardsLayer');
    this._inspectorEl = null;
    this._stackBarEl = container.querySelector('#graphStackBar');

    this._applySearch();
    this._renderStackPills();
    this._renderActiveTree();
    this._bindEvents();

    requestAnimationFrame(() => {
      if (!this._viewportEl) return;
      this._fitActiveTree(false);
    });
  }

  updateFilter({ patternFilter, searchQuery }) {
    if (!this._viewportEl) return;
    if (patternFilter !== undefined) this._patternFilter = patternFilter;
    if (searchQuery !== undefined) this._searchQuery = searchQuery;

    this._applySearch();
    const eligible = this._getEligibleTrees();
    if (!eligible.some((t) => t.id === this._activeTreeId)) {
      this._activeTreeId = this._pickBestTreeForFilter();
    } else if (this._searchMatchMovIds.size > 0) {
      const activeTree = this._treeById.get(this._activeTreeId);
      const activeHasMatch = activeTree?.blocks.some((b) =>
        b.movements.some((m) => this._searchMatchMovIds.has(m.id))
      );
      if (!activeHasMatch) {
        this._activeTreeId = this._pickBestTreeForFilter();
      }
    }

    if (
      this._selectedId &&
      !this._blockByTreeAndMov.has(`${this._activeTreeId}:${this._selectedId}`)
    ) {
      this._selectedId = null;
    }

    this._renderStackPills();
    this._renderActiveTree();
    this._fitActiveTree(false);
  }

  selectNode(movId, centerOnNode = false) {
    const block =
      this._blockByTreeAndMov.get(`${this._activeTreeId}:${movId}`) ||
      this._blockByMovId.get(movId);
    if (!block) return;
    this._selectedId = movId;
    if (block.treeId !== this._activeTreeId) {
      this._activeTreeId = block.treeId;
      this._renderStackPills();
      this._renderActiveTree();
      this._fitActiveTree(false);
      if (centerOnNode) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!this._viewportEl || this._activeTreeId !== block.treeId) return;
            this.focusNode(movId, 420);
            this._pulseNode(movId);
          });
        });
      }
    } else {
      this._updateHighlightStates();
      if (centerOnNode) {
        this.focusNode(movId, 400);
        this._pulseNode(movId);
      }
    }
  }

  switchTree(treeId) {
    if (!this._treeById.has(treeId)) return;
    this._activeTreeId = treeId;
    if (this._selectedId && !this._blockByTreeAndMov.has(`${treeId}:${this._selectedId}`)) {
      this._selectedId = null;
    }
    this._renderStackPills();
    this._renderActiveTree();
    this._fitActiveTree(false);
  }

  focusNode(movId, durationMs = 360) {
    const block =
      this._blockByTreeAndMov.get(`${this._activeTreeId}:${movId}`) ||
      this._blockByMovId.get(movId);
    if (!block || !this._viewportEl || block.treeId !== this._activeTreeId) return;
    const vw = this._viewportEl.clientWidth || 360;
    const vh = this._viewportEl.clientHeight || 300;
    const targetZoom = Math.max(this._cam.zoom, vw < 640 ? 0.85 : 0.95);
    this._cam.zoom = Math.min(1.4, Math.max(0.35, targetZoom));
    this._cam.tx = vw / 2 - block.cx * this._cam.zoom;
    this._cam.ty = vh / 2 - block.cy * this._cam.zoom;
    this._applyTransform(true, durationMs);
  }

  _pulseNode(movId) {
    if (!this._cardsLayerEl) return;
    const el = this._cardsLayerEl.querySelector(`[data-graph-node="${movId}"]`);
    if (!el) return;
    el.classList.add('ring-2', 'ring-amber-500', 'dark:ring-volt', 'animate-pulse');
    setTimeout(() => {
      el.classList.remove('animate-pulse');
    }, 1100);
  }

  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    if (this._keyHandler) {
      window.removeEventListener('keydown', this._keyHandler);
      this._keyHandler = null;
    }
    if (this._cardsLayerEl) {
      BiomechanicalStickAnimator.unregisterCanvasesIn(this._cardsLayerEl);
    }
    if (this._inspectorEl) {
      BiomechanicalStickAnimator.unregisterCanvasesIn(this._inspectorEl);
    }
    this._pointers.clear();
    this._wasMultiTouch = false;
    this._lastViewportSize = { w: 0, h: 0 };
    this._container = null;
    this._viewportEl = null;
    this._worldEl = null;
    this._svgEl = null;
    this._cardsLayerEl = null;
    this._inspectorEl = null;
    this._stackBarEl = null;
  }

  _buildTreesAndGraph() {
    this._blocks = [];
    this._blockById.clear();
    this._blockByMovId.clear();
    this._blockByTreeAndMov.clear();
    this._movById = new Map(MOVEMENTS_DB.map((m) => [m.id, m]));
    this._trees = [];
    this._treeById.clear();
    this._adjScaleIn.clear();
    this._adjScaleOut.clear();
    this._adjPeers.clear();

    MOVEMENTS_DB.forEach((m) => {
      this._adjScaleIn.set(m.id, []);
      this._adjPeers.set(m.id, []);
    });

    // Movement-level adjacency
    MOVEMENTS_DB.forEach((mov) => {
      const easierId = easierInGraph(mov, this._movById);
      if (!easierId) return;
      this._adjScaleOut.set(mov.id, easierId);
      this._adjScaleIn.get(easierId).push(mov.id);
    });
    (ProgressionEngine.getPeerGroups() || []).forEach((group) => {
      const ids = group.movementIds.filter((id) => this._movById.has(id));
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          this._adjPeers.get(ids[i]).push(ids[j]);
          this._adjPeers.get(ids[j]).push(ids[i]);
        }
      }
    });

    const placedMovIds = new Set();

    // First pass: map movement -> Set<treeId> so shared nodes resolve intra-tree without portals
    const movTreeSetMap = new Map();
    const movPrimaryTreeMap = new Map();
    const treeMovTargetHasBw = new Map();
    const addMovTree = (id, treeId, targetHasBw) => {
      if (!movTreeSetMap.has(id)) movTreeSetMap.set(id, new Set());
      movTreeSetMap.get(id).add(treeId);
      if (!movPrimaryTreeMap.has(id)) movPrimaryTreeMap.set(id, treeId);
      if (targetHasBw) treeMovTargetHasBw.set(`${treeId}:${id}`, true);
    };
    STACK_TREES.forEach((treeDef) => {
      treeDef.columns.forEach((colObj) => {
        Object.values(colObj).forEach((spec) => {
          const cellIds =
            typeof spec === 'string' && spec.startsWith('group:')
              ? GROUP_BLOCKS[spec.slice(6)]?.movementIds || []
              : [spec];
          const hasBw = cellIds.some((id) => this._movById.get(id)?.equipment === 'bodyweight');
          cellIds.forEach((id) => {
            addMovTree(id, treeDef.id, hasBw);
          });
        });
      });
    });

    const getBlockPortals = (treeId, movs) => {
      const portals = [];
      const seen = new Set();
      movs.forEach((m) => {
        const easierId = this._adjScaleOut.get(m.id);
        if (!easierId) return;
        const targetTrees = movTreeSetMap.get(easierId);
        if (!targetTrees || targetTrees.has(treeId)) return;
        const targetTree = movPrimaryTreeMap.get(easierId);
        if (targetTree && !seen.has(easierId)) {
          seen.add(easierId);
          const targetMov = this._movById.get(easierId);
          if (targetMov) {
            portals.push({
              targetId: targetMov.id,
              targetName: targetMov.name,
              targetTreeId: targetTree,
              kind: 'scale'
            });
          }
        }
      });

      const allRequireGear = movs.length > 0 && movs.every((m) => m.equipment !== 'bodyweight');
      const hasIntraBwScaleDown = movs.some((m) =>
        treeMovTargetHasBw.get(`${treeId}:${this._adjScaleOut.get(m.id)}`)
      );
      if (portals.length === 0 && allRequireGear && !hasIntraBwScaleDown) {
        let bwAlt = null;
        let fallbackBwAlt = null;
        for (const m of movs) {
          for (const cid of m.fallbackCandidates || []) {
            const fc = this._movById.get(cid);
            if (!fc || fc.equipment !== 'bodyweight') continue;
            if (!fallbackBwAlt) fallbackBwAlt = fc;
            if (!ProgressionEngine.isRegressionMovement(fc.id)) {
              bwAlt = fc;
              break;
            }
          }
          if (bwAlt) break;
        }
        const chosen = bwAlt || fallbackBwAlt;
        if (chosen) {
          portals.push({
            targetId: chosen.id,
            targetName: chosen.name,
            targetTreeId: movTreeSetMap.get(chosen.id)?.has(treeId)
              ? treeId
              : movPrimaryTreeMap.get(chosen.id) || treeId,
            kind: 'alt'
          });
        }
      }

      return portals;
    };

    const getSpecHeight = (treeId, spec) => {
      let movs = [];
      let baseH = SINGLE_H;
      if (typeof spec === 'string' && spec.startsWith('group:')) {
        const g = GROUP_BLOCKS[spec.slice(6)];
        movs = (g ? g.movementIds : []).map((id) => this._movById.get(id)).filter(Boolean);
        baseH = GROUP_HEADER_H + movs.length * GROUP_ITEM_H + GROUP_PAD_BOTTOM;
      } else {
        const mov = this._movById.get(spec);
        if (mov) movs = [mov];
      }
      const portals = getBlockPortals(treeId, movs);
      return baseH + (portals.length > 0 ? PORTAL_H : 0);
    };

    // Second pass: lay out each tree independently in compact local coordinates
    STACK_TREES.forEach((treeDef) => {
      const rowMaxH = new Map();
      let maxRow = 0;
      treeDef.columns.forEach((colObj) => {
        Object.entries(colObj).forEach(([rStr, spec]) => {
          const r = Number(rStr);
          maxRow = Math.max(maxRow, r);
          rowMaxH.set(r, Math.max(rowMaxH.get(r) || SINGLE_H, getSpecHeight(treeDef.id, spec)));
        });
      });

      const rowTops = new Map();
      const rowBottoms = new Map();
      let yCursor = WORLD_PAD_Y;
      for (let r = 0; r <= maxRow; r++) {
        rowTops.set(r, yCursor);
        const h = rowMaxH.get(r) || SINGLE_H;
        rowBottoms.set(r, yCursor + h);
        yCursor += h + ROW_GAP;
      }

      const treeBlocks = [];
      treeDef.columns.forEach((colObj, colOffset) => {
        const x = WORLD_PAD_X + colOffset * (BLOCK_W + COL_GAP);
        Object.entries(colObj).forEach(([rowStr, spec]) => {
          const row = Number(rowStr);
          const y = rowTops.get(row);

          if (typeof spec === 'string' && spec.startsWith('group:')) {
            const gKey = spec.slice(6);
            const g = GROUP_BLOCKS[gKey];
            if (!g) return;
            const movs = g.movementIds
              .map((id) => this._movById.get(id))
              .filter(Boolean)
              .sort((a, b) => (b.intensity || 0) - (a.intensity || 0));
            if (movs.length === 0) return;

            const portals = getBlockPortals(treeDef.id, movs);
            const h =
              GROUP_HEADER_H +
              movs.length * GROUP_ITEM_H +
              GROUP_PAD_BOTTOM +
              (portals.length > 0 ? PORTAL_H : 0);
            const blockId = this._blockById.has(`grp_${gKey}`)
              ? `${treeDef.id}__grp_${gKey}`
              : `grp_${gKey}`;
            const block = {
              id: blockId,
              type: 'group',
              label: g.label,
              movements: movs,
              portals,
              treeId: treeDef.id,
              col: colOffset,
              row,
              x,
              y,
              w: BLOCK_W,
              h,
              cx: x + BLOCK_W / 2,
              cy: y + h / 2
            };
            treeBlocks.push(block);
            this._blocks.push(block);
            this._blockById.set(block.id, block);
            movs.forEach((m) => {
              placedMovIds.add(m.id);
              this._blockByTreeAndMov.set(`${treeDef.id}:${m.id}`, block);
              if (!this._blockByMovId.has(m.id)) this._blockByMovId.set(m.id, block);
            });
          } else {
            const mov = this._movById.get(spec);
            if (!mov) return;
            const portals = getBlockPortals(treeDef.id, [mov]);
            const h = SINGLE_H + (portals.length > 0 ? PORTAL_H : 0);
            const blockId = this._blockById.has(`mov_${mov.id}`)
              ? `${treeDef.id}__mov_${mov.id}`
              : `mov_${mov.id}`;
            const block = {
              id: blockId,
              type: 'single',
              label: mov.name,
              movements: [mov],
              portals,
              treeId: treeDef.id,
              col: colOffset,
              row,
              x,
              y,
              w: BLOCK_W,
              h,
              cx: x + BLOCK_W / 2,
              cy: y + h / 2
            };
            treeBlocks.push(block);
            this._blocks.push(block);
            this._blockById.set(block.id, block);
            placedMovIds.add(mov.id);
            this._blockByTreeAndMov.set(`${treeDef.id}:${mov.id}`, block);
            if (!this._blockByMovId.has(mov.id)) this._blockByMovId.set(mov.id, block);
          }
        });
      });

      // Intra-tree blue scale-down edges only
      const edgeKeys = new Set();
      const treeEdges = [];
      treeBlocks.forEach((srcBlock) => {
        srcBlock.movements.forEach((mov) => {
          const easierId = this._adjScaleOut.get(mov.id);
          if (!easierId) return;
          const tgtBlock = this._blockByTreeAndMov.get(`${treeDef.id}:${easierId}`);
          if (!tgtBlock || srcBlock.id === tgtBlock.id) return;
          const key = `${srcBlock.id}->${tgtBlock.id}`;
          if (edgeKeys.has(key)) return;
          edgeKeys.add(key);
          treeEdges.push({ source: srcBlock.id, target: tgtBlock.id });
        });
      });

      const width =
        WORLD_PAD_X * 2 +
        treeDef.columns.length * BLOCK_W +
        Math.max(0, treeDef.columns.length - 1) * COL_GAP;
      const height = Math.max(240, yCursor - ROW_GAP + WORLD_PAD_Y);

      const treeObj = {
        ...treeDef,
        blocks: treeBlocks,
        edges: treeEdges,
        rowBottoms,
        width,
        height
      };
      this._trees.push(treeObj);
      this._treeById.set(treeDef.id, treeObj);
    });
  }

  _applySearch() {
    const q = (this._searchQuery || '').trim().toLowerCase();
    this._searchMatchMovIds.clear();
    if (!q) return;

    MOVEMENTS_DB.forEach((mov) => {
      const eqName = (gearNames(mov) || 'Bodyweight').toLowerCase();
      const patLabel = (PATTERNS[mov.pattern]?.label || mov.pattern).toLowerCase();
      const block = this._blockByMovId.get(mov.id);
      if (
        mov.name.toLowerCase().includes(q) ||
        eqName.includes(q) ||
        patLabel.includes(q) ||
        (block && block.label.toLowerCase().includes(q))
      ) {
        this._searchMatchMovIds.add(mov.id);
      }
    });

    if (this._searchMatchMovIds.size === 1) {
      this._selectedId = Array.from(this._searchMatchMovIds)[0];
    }
  }

  _getEligibleTrees() {
    const pat = this._patternFilter || 'ALL';
    if (pat === 'ALL') return this._trees;
    return this._trees.filter(
      (t) => t.pattern === pat || t.blocks.some((b) => b.movements.some((m) => m.pattern === pat))
    );
  }

  _pickBestTreeForFilter() {
    const eligible = this._getEligibleTrees();
    if (this._searchMatchMovIds.size > 0) {
      const withMatch = eligible.find((t) =>
        t.blocks.some((b) => b.movements.some((m) => this._searchMatchMovIds.has(m.id)))
      );
      if (withMatch) return withMatch.id;
    }
    return (eligible[0] || this._trees[0]).id;
  }

  _getFocusBlockSet(tree) {
    if (!this._selectedId || !tree) return null;
    const selBlock = this._blockByTreeAndMov.get(`${tree.id}:${this._selectedId}`);
    if (!selBlock) return null;
    const blockIds = new Set([selBlock.id]);
    tree.edges.forEach((e) => {
      if (e.source === selBlock.id) blockIds.add(e.target);
      if (e.target === selBlock.id) blockIds.add(e.source);
    });
    return { focusBlockId: selBlock.id, neighborBlockIds: blockIds };
  }

  _hasBlockBetweenVertical(tree, x, yMin, yMax, excludeBlockIds) {
    for (const b of tree.blocks) {
      if (excludeBlockIds.has(b.id)) continue;
      if (x > b.x - 2 && x < b.x + b.w + 2 && yMax > b.y - 2 && yMin < b.y + b.h + 2) {
        return true;
      }
    }
    return false;
  }

  _roundedPolyPath(points, radius = 8) {
    if (points.length < 2) return '';
    if (points.length === 2) {
      return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
    }
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const next = points[i + 1];
      const v1x = curr.x - prev.x;
      const v1y = curr.y - prev.y;
      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;
      const len1 = Math.hypot(v1x, v1y);
      const len2 = Math.hypot(v2x, v2y);
      if (len1 < 0.5 || len2 < 0.5) continue;
      const r = Math.min(radius, len1 / 2, len2 / 2);
      const p1x = curr.x - (v1x / len1) * r;
      const p1y = curr.y - (v1y / len1) * r;
      const p2x = curr.x + (v2x / len2) * r;
      const p2y = curr.y + (v2y / len2) * r;
      d += ` L ${p1x} ${p1y} Q ${curr.x} ${curr.y} ${p2x} ${p2y}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x} ${last.y}`;
    return d;
  }

  _buildTreeEdgePaths(tree) {
    const laneTrack = new Map();
    const allocOffset = (bucketKey, stepPx, maxTracks = 5) => {
      const idx = laneTrack.get(bucketKey) || 0;
      laneTrack.set(bucketKey, idx + 1);
      const slot = idx % maxTracks;
      return (slot - Math.floor(maxTracks / 2)) * stepPx;
    };

    // Interval-aware horizontal track allocator so non-overlapping or opposite-side converging
    // edges sharing the same row stay on the same horizontal line instead of staggering.
    const rowTrackIntervals = new Map();
    const allocRowYOffset = (row, xMin, xMax, targetId, side) => {
      const key = `h-${row}`;
      if (!rowTrackIntervals.has(key)) rowTrackIntervals.set(key, []);
      const tracks = rowTrackIntervals.get(key);
      const order = [0, 1, -1, 2, -2];
      for (const slotIdx of order) {
        if (!tracks[slotIdx + 2]) tracks[slotIdx + 2] = [];
        const occupied = tracks[slotIdx + 2];
        const collides = occupied.some((seg) => {
          const sameTargetOppSide = seg.targetId === targetId && seg.side !== side;
          const margin = sameTargetOppSide ? 0.5 : 4;
          return Math.min(xMax, seg.xMax) - Math.max(xMin, seg.xMin) > margin;
        });
        if (!collides) {
          occupied.push({ xMin, xMax, targetId, side });
          return slotIdx * 6;
        }
      }
      return 0;
    };

    return tree.edges
      .map((edge) => {
        const a = this._blockById.get(edge.source);
        const b = this._blockById.get(edge.target);
        if (!a || !b) return null;
        const exclude = new Set([a.id, b.id]);

        const startX = a.cx;
        const startY = a.y + a.h;
        const endX = b.cx;
        const endY = b.y - 4;

        if (
          Math.abs(startX - endX) < 6 &&
          endY > startY &&
          !this._hasBlockBetweenVertical(tree, startX, startY, endY, exclude)
        ) {
          return {
            edge,
            d: this._roundedPolyPath([
              { x: startX, y: startY },
              { x: endX, y: endY }
            ])
          };
        }

        // Neighbors in a row: straight across the gap between them.
        if (a.row === b.row && Math.abs(a.col - b.col) === 1) {
          const y = a.y + Math.min(a.h, b.h) / 2;
          const toLeft = b.col < a.col;
          return {
            edge,
            d: this._roundedPolyPath([
              { x: toLeft ? a.x : a.x + a.w, y },
              { x: toLeft ? b.x + b.w + 4 : b.x - 4, y }
            ])
          };
        }

        const rowBottom = tree.rowBottoms.get(a.row) || startY;
        const xMin = Math.min(startX, endX);
        const xMax = Math.max(startX, endX);
        const side = startX < endX ? 'left' : 'right';
        const outGutterY = rowBottom + 18 + allocRowYOffset(a.row, xMin, xMax, edge.target, side);
        const inGutterY = b.y - 20 + allocOffset(`in-${b.row}`, 5, 5);

        if (
          b.row === a.row + 1 &&
          !this._hasBlockBetweenVertical(tree, endX, outGutterY, endY, exclude)
        ) {
          return {
            edge,
            d: this._roundedPolyPath([
              { x: startX, y: startY },
              { x: startX, y: outGutterY },
              { x: endX, y: outGutterY },
              { x: endX, y: endY }
            ])
          };
        }

        if (b.row > a.row) {
          let laneX =
            Math.abs(startX - endX) < 6
              ? a.x - COL_GAP * 0.48 + allocOffset(`v-${a.col}`, 5, 4)
              : (startX < endX ? b.x - COL_GAP * 0.48 : b.x + b.w + COL_GAP * 0.48) +
                allocOffset(`v-${b.col}`, 5, 4);

          if (this._hasBlockBetweenVertical(tree, laneX, outGutterY, inGutterY, exclude)) {
            laneX = a.x + a.w + COL_GAP * 0.48;
          }

          return {
            edge,
            d: this._roundedPolyPath([
              { x: startX, y: startY },
              { x: startX, y: outGutterY },
              { x: laneX, y: outGutterY },
              { x: laneX, y: inGutterY },
              { x: endX, y: inGutterY },
              { x: endX, y: endY }
            ])
          };
        }

        const enterX = b.x - COL_GAP * 0.45;
        return {
          edge,
          d: this._roundedPolyPath([
            { x: startX, y: startY },
            { x: startX, y: outGutterY },
            { x: enterX, y: outGutterY },
            { x: enterX, y: b.y - 18 },
            { x: endX, y: b.y - 18 },
            { x: endX, y: endY }
          ])
        };
      })
      .filter(Boolean);
  }

  _getBadgeMeta(mov) {
    const isReg = ProgressionEngine.isRegressionMovement(mov.id);
    if (isReg) {
      return {
        label: 'SCALE-DOWN',
        cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      };
    }
    if (mov.difficulty === 'hard') {
      return {
        label: 'HARD',
        cls: 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
      };
    }
    if (mov.difficulty === 'easy') {
      return {
        label: 'EASY',
        cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      };
    }
    return {
      label: 'NORMAL',
      cls: 'bg-volt-600/10 text-volt-700 dark:bg-volt/15 dark:text-volt border-volt-600/30 dark:border-volt/30'
    };
  }

  _renderStackPills() {
    if (!this._stackBarEl) return;
    const eligible = this._getEligibleTrees();
    const hasSearch = this._searchMatchMovIds.size > 0;

    render(
      stackPillsTemplate(
        eligible.map((tree) => ({
          tree,
          isActive: tree.id === this._activeTreeId,
          matchCount: hasSearch
            ? tree.blocks.reduce(
                (sum, b) =>
                  sum + b.movements.filter((m) => this._searchMatchMovIds.has(m.id)).length,
                0
              )
            : 0
        }))
      ),
      this._stackBarEl
    );
  }

  _renderActiveTree() {
    if (!this._worldEl || !this._svgEl || !this._cardsLayerEl) return;
    const tree = this._treeById.get(this._activeTreeId) || this._trees[0];
    if (!tree) return;

    BiomechanicalStickAnimator.unregisterCanvasesIn(this._cardsLayerEl);

    this._worldEl.style.width = `${tree.width}px`;
    this._worldEl.style.height = `${tree.height}px`;
    this._svgEl.setAttribute('width', String(tree.width));
    this._svgEl.setAttribute('height', String(tree.height));
    this._svgEl.setAttribute('viewBox', `0 0 ${tree.width} ${tree.height}`);

    const focus = this._getFocusBlockSet(tree);
    const hasSearch = this._searchMatchMovIds.size > 0;
    const builtEdges = this._buildTreeEdgePaths(tree);

    const edges = builtEdges.map(({ edge: e, d }) => {
      const isFocusedEdge = focus
        ? e.source === focus.focusBlockId || e.target === focus.focusBlockId
        : false;
      const srcBlock = this._blockById.get(e.source);
      const tgtBlock = this._blockById.get(e.target);
      const isSearchEdge =
        hasSearch &&
        (srcBlock?.movements.some((m) => this._searchMatchMovIds.has(m.id)) ||
          tgtBlock?.movements.some((m) => this._searchMatchMovIds.has(m.id)));

      let opacity = 0.82;
      if (focus) opacity = isFocusedEdge ? 1 : 0.25;
      else if (hasSearch) opacity = isSearchEdge ? 0.95 : 0.25;

      return { source: e.source, target: e.target, d, opacity, focused: isFocusedEdge };
    });

    // Keyed per render: every render gets fresh nodes, as innerHTML did, so the
    // classes and attributes _updateHighlightStates() sets never go stale.
    this._renderGeneration += 1;
    render(keyed(this._renderGeneration, edgesTemplate(edges)), this._svgEl);
    render(
      keyed(
        this._renderGeneration,
        cardsTemplate(tree, {
          activeTreeId: this._activeTreeId,
          selectedId: this._selectedId,
          focus,
          searchMatchMovIds: this._searchMatchMovIds,
          equipmentStates: this._getEquipmentStates(),
          badgeMeta: (mov) => this._getBadgeMeta(mov),
          treeLabel: (treeId) => this._treeById.get(treeId)?.label
        })
      ),
      this._cardsLayerEl
    );
    this._cardsLayerEl.querySelectorAll('canvas[data-graph-pose]').forEach((canvas) => {
      BiomechanicalStickAnimator.registerCanvas(canvas, canvas.dataset.graphPose, {
        mode: 'static'
      });
    });
  }

  _updateHighlightStates() {
    if (!this._svgEl || !this._cardsLayerEl) return;
    const tree = this._treeById.get(this._activeTreeId);
    if (!tree) return;
    const focus = this._getFocusBlockSet(tree);
    const hasSearch = this._searchMatchMovIds.size > 0;

    this._svgEl.querySelectorAll('path[data-edge-src]').forEach((path) => {
      const src = path.dataset.edgeSrc;
      const tgt = path.dataset.edgeTgt;
      const isFocusedEdge = focus
        ? src === focus.focusBlockId || tgt === focus.focusBlockId
        : false;
      const srcBlock = this._blockById.get(src);
      const tgtBlock = this._blockById.get(tgt);
      const isSearchEdge =
        hasSearch &&
        (srcBlock?.movements.some((m) => this._searchMatchMovIds.has(m.id)) ||
          tgtBlock?.movements.some((m) => this._searchMatchMovIds.has(m.id)));

      let opacity = 0.82;
      if (focus) opacity = isFocusedEdge ? 1 : 0.25;
      else if (hasSearch) opacity = isSearchEdge ? 0.95 : 0.25;

      path.setAttribute('opacity', String(opacity));
      path.style.opacity = String(opacity);
      path.setAttribute('stroke-width', isFocusedEdge ? '2.6' : '2');
      path.setAttribute('marker-end', isFocusedEdge ? 'url(#blueArrowActive)' : 'url(#blueArrow)');
    });

    this._cardsLayerEl.querySelectorAll('[data-graph-block]').forEach((el) => {
      const id = el.dataset.graphBlock;
      const block = this._blockById.get(id);
      const isFocused = focus ? focus.neighborBlockIds.has(id) : false;
      const hasHit = hasSearch && block?.movements.some((m) => this._searchMatchMovIds.has(m.id));
      el.classList.remove('opacity-30', 'opacity-100');
      if (focus) el.classList.add(isFocused ? 'opacity-100' : 'opacity-30');
      else if (hasSearch) el.classList.add(hasHit ? 'opacity-100' : 'opacity-30');
      else el.classList.add('opacity-100');
    });

    this._cardsLayerEl.querySelectorAll('[data-graph-node]').forEach((el) => {
      const movId = el.dataset.graphNode;
      const block =
        this._blockByTreeAndMov.get(`${this._activeTreeId}:${movId}`) ||
        this._blockByMovId.get(movId);
      const isSel = movId === this._selectedId;
      if (isSel) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
      if (block?.type === 'single') {
        el.classList.toggle('border-blue-600', isSel);
        el.classList.toggle('dark:border-volt', isSel);
        el.classList.toggle('ring-2', isSel);
        el.classList.toggle('ring-blue-500/30', isSel);
        el.classList.toggle('dark:ring-volt/30', isSel);
      } else {
        el.classList.toggle('bg-blue-50', isSel);
        el.classList.toggle('dark:bg-volt/15', isSel);
        el.classList.toggle('border-blue-500', isSel);
        el.classList.toggle('dark:border-volt', isSel);
      }
    });
  }

  _fitActiveTree(animate = true) {
    const tree = this._treeById.get(this._activeTreeId) || this._trees[0];
    if (!tree || !this._viewportEl) return;
    const vw = this._viewportEl.clientWidth || 360;
    const vh = this._viewportEl.clientHeight || 300;
    const zoom = Math.min(1.05, Math.max(0.28, Math.min(vw / tree.width, vh / tree.height)));
    this._cam.zoom = zoom;
    this._cam.tx = vw / 2 - (tree.width / 2) * zoom;
    this._cam.ty = vh / 2 - (tree.height / 2) * zoom;
    this._applyTransform(animate);
  }

  _applyTransform(animate = false, durationMs = 200) {
    if (!this._worldEl) return;
    this._worldEl.style.transition = animate
      ? `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
      : 'none';
    this._worldEl.style.transform = `translate3d(${this._cam.tx}px, ${this._cam.ty}px, 0) scale(${this._cam.zoom})`;
  }

  _renderInspector() {}

  /** Select a movement and open its demo: what a tap, Enter or Space does. */
  _activateNode(movId) {
    this._selectedId = movId;
    this._updateHighlightStates();
    if (typeof this._onInspectMovement === 'function') {
      this._onInspectMovement(movId);
    }
  }

  /** Move keyboard focus to a movement's node, if it is drawn. */
  _focusNodeEl(movId) {
    const el = this._cardsLayerEl?.querySelector(`[data-graph-node="${movId}"]`);
    if (el) el.focus({ preventScroll: true });
  }

  /** Pan to a node that is outside the viewport. */
  _panToNodeIfHidden(movId) {
    const el = this._cardsLayerEl?.querySelector(`[data-graph-node="${movId}"]`);
    if (!el || !this._viewportEl) return;
    const vpRect = this._viewportEl.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const inside =
      r.left >= vpRect.left &&
      r.right <= vpRect.right &&
      r.top >= vpRect.top &&
      r.bottom <= vpRect.bottom;
    if (!inside) this.focusNode(movId, 240);
  }

  _bindEvents() {
    const vp = this._viewportEl;
    const rootEl = this._container ? this._container.firstElementChild : null;
    if (!vp || !rootEl) return;

    const getLocalPos = (e) => {
      const rect = vp.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    vp.addEventListener('pointerdown', (e) => {
      const isInteractiveTarget = Boolean(
        e.target.closest('[data-graph-action]') || e.target.closest('[data-portal-target]')
      );
      if (this._pointers.size === 0 && isInteractiveTarget) return;
      const pos = getLocalPos(e);
      const wasEmpty = this._pointers.size === 0;
      this._pointers.set(e.pointerId, pos);

      if (this._pointers.size === 1) {
        if (wasEmpty) {
          this._wasMultiTouch = false;
          this._dragMoved = false;
          const downCard = e.target.closest('[data-graph-node]');
          this._downNodeId = downCard ? downCard.dataset.graphNode : null;
        }
        this._panStart = { x: pos.x, y: pos.y, tx: this._cam.tx, ty: this._cam.ty };
      } else if (this._pointers.size >= 2) {
        this._wasMultiTouch = true;
        this._dragMoved = true;
        this._downNodeId = null;
        this._panStart = null;
        if (this._pointers.size === 2) {
          const pts = Array.from(this._pointers.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          this._pinchStart = {
            dist: Math.max(10, dist),
            zoom: this._cam.zoom,
            worldMidX: (midX - this._cam.tx) / this._cam.zoom,
            worldMidY: (midY - this._cam.ty) / this._cam.zoom
          };
        }
      }
    });

    vp.addEventListener('pointermove', (e) => {
      if (!this._pointers.has(e.pointerId)) return;
      const pos = getLocalPos(e);
      this._pointers.set(e.pointerId, pos);

      if (this._pointers.size === 2 && this._pinchStart) {
        this._dragMoved = true;
        const pts = Array.from(this._pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const nextZoom = Math.min(
          1.6,
          Math.max(0.28, this._pinchStart.zoom * (dist / this._pinchStart.dist))
        );
        this._cam.zoom = nextZoom;
        this._cam.tx = midX - this._pinchStart.worldMidX * nextZoom;
        this._cam.ty = midY - this._pinchStart.worldMidY * nextZoom;
        this._applyTransform(false);
        return;
      }

      if (this._panStart && this._pointers.size === 1) {
        const dx = pos.x - this._panStart.x;
        const dy = pos.y - this._panStart.y;
        if (!this._dragMoved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
          this._dragMoved = true;
          try {
            vp.setPointerCapture(e.pointerId);
          } catch {}
        }
        if (this._dragMoved) {
          this._cam.tx = this._panStart.tx + dx;
          this._cam.ty = this._panStart.ty + dy;
          this._applyTransform(false);
        }
      }
    });

    const onPointerEnd = (e) => {
      const hadPointer = this._pointers.has(e.pointerId);
      const wasTap =
        e.type === 'pointerup' &&
        hadPointer &&
        !this._dragMoved &&
        !this._wasMultiTouch &&
        this._pointers.size === 1;
      const downNodeId = this._downNodeId;
      this._pointers.delete(e.pointerId);
      if (this._pointers.size < 2) this._pinchStart = null;
      if (this._pointers.size === 1 && this._wasMultiTouch) {
        const [remPos] = Array.from(this._pointers.values());
        this._panStart = { x: remPos.x, y: remPos.y, tx: this._cam.tx, ty: this._cam.ty };
      }
      if (this._pointers.size === 0) {
        this._panStart = null;
        this._downNodeId = null;
        this._wasMultiTouch = false;
      }

      if (wasTap) {
        if (e.target.closest('[data-portal-target]') || e.target.closest('[data-graph-action]'))
          return;
        const movId = e.target.closest('[data-graph-node]')?.dataset.graphNode || downNodeId;
        if (movId) {
          this._activateNode(movId);
        } else {
          this._selectedId = null;
          this._updateHighlightStates();
        }
      }
    };

    vp.addEventListener('pointerup', onPointerEnd);
    vp.addEventListener('pointercancel', onPointerEnd);

    if (typeof ResizeObserver !== 'undefined') {
      this._lastViewportSize = { w: vp.clientWidth, h: vp.clientHeight };
      this._resizeObserver = new ResizeObserver(() => {
        if (!this._viewportEl) return;
        const vw = this._viewportEl.clientWidth;
        const vh = this._viewportEl.clientHeight;
        if (vw <= 0 || vh <= 0) return;
        const prev = this._lastViewportSize;
        const widthChanged = Math.abs(vw - prev.w) > 40;
        const becameVisible = prev.w === 0 || prev.h === 0;
        this._lastViewportSize = { w: vw, h: vh };
        if (becameVisible || widthChanged) {
          this._fitActiveTree(false);
        }
      });
      this._resizeObserver.observe(vp);
    }

    vp.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const pos = getLocalPos(e);
        const wx = (pos.x - this._cam.tx) / this._cam.zoom;
        const wy = (pos.y - this._cam.ty) / this._cam.zoom;
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const nextZoom = Math.min(1.6, Math.max(0.28, this._cam.zoom * factor));
        this._cam.zoom = nextZoom;
        this._cam.tx = pos.x - wx * nextZoom;
        this._cam.ty = pos.y - wy * nextZoom;
        this._applyTransform(false);
      },
      { passive: false }
    );

    // Keyboard: Enter or Space on a focused movement does what a tap does.
    this._cardsLayerEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const node = e.target.closest('[data-graph-node]');
      if (!node || e.target !== node) return;
      e.preventDefault();
      this._activateNode(node.dataset.graphNode);
    });

    // Focus can scroll the overflow-hidden viewport (the camera is a transform,
    // not a scroll), so undo that, and pan the camera to a node focused from the
    // keyboard so it is on screen.
    this._cardsLayerEl.addEventListener('focusin', (e) => {
      vp.scrollTop = 0;
      vp.scrollLeft = 0;
      const node = e.target.closest('[data-graph-node]');
      if (node && isFocusVisible(node)) this._panToNodeIfHidden(node.dataset.graphNode);
    });

    rootEl.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-graph-action]');
      if (actionBtn) {
        const act = actionBtn.dataset.graphAction;
        const vw = vp.clientWidth || 360;
        const vh = vp.clientHeight || 300;
        const cx = vw / 2;
        const cy = vh / 2;
        const wx = (cx - this._cam.tx) / this._cam.zoom;
        const wy = (cy - this._cam.ty) / this._cam.zoom;
        if (act === 'zoom-in') {
          this._cam.zoom = Math.min(1.6, this._cam.zoom * 1.25);
          this._cam.tx = cx - wx * this._cam.zoom;
          this._cam.ty = cy - wy * this._cam.zoom;
          this._applyTransform(true);
        } else if (act === 'zoom-out') {
          this._cam.zoom = Math.max(0.28, this._cam.zoom * 0.8);
          this._cam.tx = cx - wx * this._cam.zoom;
          this._cam.ty = cy - wy * this._cam.zoom;
          this._applyTransform(true);
        } else if (act === 'fit') {
          this._fitActiveTree();
        }
        return;
      }

      const portalBtn = e.target.closest('[data-portal-target]');
      if (portalBtn) {
        e.stopPropagation();
        this.selectNode(portalBtn.dataset.portalTarget, true);
        return;
      }

      const stackBtn = e.target.closest('[data-stack-jump]');
      if (stackBtn) {
        this.switchTree(stackBtn.dataset.stackJump);
        return;
      }

      const focusBtn = e.target.closest('[data-graph-focus]');
      if (focusBtn) {
        this.selectNode(focusBtn.dataset.graphFocus, false);
        return;
      }

      const inspectBtn = e.target.closest('[data-graph-inspect]');
      if (inspectBtn && typeof this._onInspectMovement === 'function') {
        this._onInspectMovement(inspectBtn.dataset.graphInspect);
      }
    });

    this._keyHandler = (e) => {
      if (!this._selectedId || !this._viewportEl || this._viewportEl.offsetParent === null) return;
      const nodeHadFocus = Boolean(this._cardsLayerEl?.contains(document.activeElement));
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName))
        return;

      if (e.key === 'ArrowDown') {
        const next = this._adjScaleOut.get(this._selectedId);
        if (next) {
          e.preventDefault();
          this.selectNode(next, false);
        }
      } else if (e.key === 'ArrowUp') {
        const parents = this._adjScaleIn.get(this._selectedId) || [];
        if (parents.length > 0) {
          e.preventDefault();
          this.selectNode(parents[0], false);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const peers = this._adjPeers.get(this._selectedId) || [];
        if (peers.length > 0) {
          e.preventDefault();
          const allPeers = [...peers, this._selectedId];
          const idx = allPeers.indexOf(this._selectedId);
          const step = e.key === 'ArrowRight' ? 1 : -1;
          const nextId = allPeers[(idx + step + allPeers.length) % allPeers.length];
          if (nextId && nextId !== this._selectedId) {
            this.selectNode(nextId, false);
          }
        }
      }
      if (nodeHadFocus && e.defaultPrevented) this._focusNodeEl(this._selectedId);
    };
    window.addEventListener('keydown', this._keyHandler);
  }
}

const graphViewInstance = new ProgressionGraphView();
export { ProgressionGraphView, graphViewInstance };
