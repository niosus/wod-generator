// Advanced modal, equipment tab: one card per equipment type with a
// Have / Optional / Off switch.
import { html, nothing } from 'lit-html';
import { EQUIPMENT_CATALOG } from '../../core/index.js';
import { segmentClass } from '../control-classes.js';
import { icon } from '../icon.js';
import { renderOwned } from '../render-owned.js';

const STATE_BUTTONS = [
  { state: 'available', label: 'Have' },
  {
    state: 'optional',
    label: 'Optional',
    title: 'Used in workouts, with a swap offered on the card',
    // Orange, like optional gear on the workout card.
    selectedBg: 'bg-orange-300 dark:bg-orange-500/50'
  },
  { state: 'off', label: 'Off' }
];

const equipmentCard = (eq, state) => html`
  <div role="group" aria-label=${eq.name} class="space-y-2">
    <div class="flex items-center gap-2 min-w-0 ${
      state === 'off' ? 'text-zinc-600 dark:text-zinc-400' : 'text-zinc-950 dark:text-zinc-50'
    }">
      ${icon(eq.icon, 'w-4 h-4 shrink-0')}
      <span class="text-sm font-semibold">${eq.name}</span>
    </div>
    <div class="grid grid-cols-3 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">
      ${STATE_BUTTONS.map(
        (b) => html`<button
          type="button"
          data-eq-id=${eq.id}
          data-eq-state=${b.state}
          aria-pressed=${state === b.state ? 'true' : 'false'}
          title=${b.title ?? nothing}
          class="eq-state-btn ${segmentClass(state === b.state, b.selectedBg)}"
        >${b.label}</button>`
      )}
    </div>
  </div>
`;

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
 * Wire the Have / Optional / Off buttons.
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
