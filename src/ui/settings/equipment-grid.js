// The list of gear on Setup's equipment page: a Have / Opt / Off switch for each.
import { html } from 'lit-html';
import { EQUIPMENT_CATALOG } from '../../core/index.js';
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

// Room is short next to the switch, which has the full name for screen readers.
const shortName = ({ id, name }) => (id === 'parallel_bars' ? 'Dip Bars' : name.split(' / ')[0]);

/**
 * A row for each piece of gear.
 * @param {Record<string, string>} equipmentStates id → available | optional | off
 */
export const equipmentList = (equipmentStates) =>
  EQUIPMENT_CATALOG.map((eq) => {
    const state = equipmentStates[eq.id] || 'off';
    return html`
      <div class="gear-row surface-row">
        <span class="gear-name" data-state=${state} title=${eq.name}>${shortName(eq)}</span>
        ${segmented({
          name: `equipment-${eq.id}`,
          label: eq.name,
          value: state,
          options: stateOptions(eq.id)
        })}
      </div>
    `;
  });

/**
 * Wire the Have / Opt / Off buttons.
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
    if (state.equipmentStates[eqId] === newState) return;

    state.equipmentStates[eqId] = newState;
    const anyUsable = Object.values(state.equipmentStates).some(
      (s) => s === 'available' || s === 'optional'
    );
    if (!anyUsable) {
      state.equipmentStates.bodyweight = 'available';
    }

    state.saveToStorage();
    ui.renderMovementMatrix();
    ui.markWodOutdated(true);
  });
}
