// Advanced modal, equipment tab: one card per equipment type with a
// Have / Optional / Off switch.
import { html } from 'lit-html';
import { EQUIPMENT_CATALOG } from '../../core/index.js';
import { icon } from '../icon.js';
import { renderOwned } from '../render-owned.js';
import { segmented } from '../segmented.js';

const STATE_OPTIONS = [
  { value: 'available', label: 'Have' },
  {
    value: 'optional',
    label: 'Opt',
    fullLabel: 'Optional',
    tone: 'optional',
    title: 'Used in workouts, with a swap offered on the card'
  },
  { value: 'off', label: 'Off', tone: 'off' }
];

const stateOptions = (eqId) =>
  STATE_OPTIONS.map(({ title, ...option }) => ({
    ...option,
    attrs: {
      class: 'eq-state-btn',
      'data-eq-id': eqId,
      'data-eq-state': option.value,
      ...(title && { title })
    }
  }));

const equipmentCard = (eq, state) => html`
  <div class="space-y-2">
    <div class="flex items-center gap-2 min-w-0 transition-colors ${
      state === 'off' ? 'text-sub' : 'text-ink'
    }">
      ${icon(eq.icon, 'w-4 h-4 shrink-0')}
      <span class="text-sm font-semibold">${eq.name}</span>
    </div>
    ${segmented({
      name: `equipment-${eq.id}`,
      label: eq.name,
      value: state,
      options: stateOptions(eq.id)
    })}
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
