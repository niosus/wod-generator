// Advanced modal, equipment tab: one card per equipment type with a
// HAVE / OPT / OFF switch.
import { html } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import { EQUIPMENT_CATALOG } from '../../core/index.js';
import { icon } from '../icon.js';
import { renderOwned } from '../render-owned.js';

const CARD_CLASS = {
  off: 'bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400',
  available:
    'bg-white dark:bg-zinc-900 border-zinc-950 dark:border-volt/60 text-zinc-950 dark:text-white shadow-sm',
  optional:
    'bg-amber-50/80 dark:bg-amber-500/10 border-amber-600/70 dark:border-amber-400/70 border-dashed text-amber-950 dark:text-amber-100'
};

const ICON_CLASS = {
  off: 'text-zinc-400 dark:text-zinc-500',
  available: 'text-zinc-950 dark:text-volt',
  optional: 'text-amber-700 dark:text-amber-300'
};

const STATE_BUTTONS = [
  {
    state: 'available',
    label: 'HAVE',
    active: 'bg-zinc-950 text-white dark:bg-volt dark:text-zinc-950 shadow-sm',
    idle: 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
  },
  {
    state: 'optional',
    label: 'OPT',
    active: 'bg-amber-600 text-white dark:bg-amber-400 dark:text-zinc-950 shadow-sm',
    idle: 'text-zinc-500 dark:text-zinc-400 hover:text-amber-700 dark:hover:text-amber-300'
  },
  {
    state: 'off',
    label: 'OFF',
    active: 'bg-zinc-300 dark:bg-zinc-700 text-zinc-950 dark:text-white',
    idle: 'text-zinc-500 dark:text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
  }
];

const equipmentCard = (eq, state) => {
  const cardKey = CARD_CLASS[state] ? state : 'off';
  const iconClass = `w-4 h-4 shrink-0 ${ICON_CLASS[cardKey]}`;
  // lucide.createIcons() swaps every [data-lucide] svg for a copy, after which
  // lit would update a detached node. Keying on the class makes a state change
  // draw a fresh icon instead.
  return html`
          <div class="rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition ${CARD_CLASS[cardKey]}">
            <div class="flex items-center gap-2 min-w-0">
              ${keyed(iconClass, icon(eq.icon, iconClass))}
              <span class="text-xs font-bold truncate">${eq.name}</span>
            </div>

            <div class="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-zinc-950 p-1 rounded-lg border border-zinc-200/80 dark:border-zinc-800">
              ${STATE_BUTTONS.map(
                (b) => html`<button
                data-eq-id=${eq.id}
                data-eq-state=${b.state}
                class="eq-state-btn py-1 rounded text-[10px] font-mono font-bold uppercase transition ${
                  state === b.state ? b.active : b.idle
                }"
              >${b.label}</button>`
              )}
            </div>
          </div>
        `;
};

/**
 * Draw the equipment cards for `equipmentStates` (id → available | optional | off).
 * @param {Record<string, string>} equipmentStates
 */
export function renderEquipmentGrid(equipmentStates) {
  const container = document.getElementById('equipmentGrid');
  if (!container) return;
  renderOwned(
    EQUIPMENT_CATALOG.map((eq) => equipmentCard(eq, equipmentStates[eq.id] || 'off')),
    container
  );
}

/**
 * Wire the HAVE / OPT / OFF buttons.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {() => object} deps.getState returns AppState
 */
export function bindEquipmentGrid({ ui, getState }) {
  document.getElementById('equipmentGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.eq-state-btn');
    if (!btn) return;
    const state = getState();
    const eqId = btn.dataset.eqId;
    const newState = btn.dataset.eqState;

    state.equipmentStates[eqId] = newState;
    const anyUsable = Object.values(state.equipmentStates).some(
      (s) => s === 'available' || s === 'optional'
    );
    if (!anyUsable) {
      state.equipmentStates.bodyweight = 'available';
    }

    state.saveToStorage();
    ui.renderEquipmentGrid();
    ui.renderMovementMatrix();
    ui.markWodOutdated(true);
  });
}
