// The list of gear: a Have / Opt / Off switch for each. It is in the Equipment panel beside
// Setup, or on Setup's equipment page on a phone. The icons are only in the panel, which has
// the room.
import { html } from 'lit-html';
import { EQUIPMENT_CATALOG } from '../../core/index.js';
import { icon } from '../icon.js';
import { shortGearName } from '../labels.js';
import { segmented } from '../segmented.js';

/** By the ids of the catalog. */
const GEAR_ICONS = {
  bodyweight: 'person-standing',
  running_area: 'footprints',
  pullup_bar: 'pullup-bar',
  gym_rings: 'gym-rings',
  parallel_bars: 'dip-bars',
  kettlebell: 'kettlebell',
  dumbbell: 'dumbbell',
  barbell: 'barbell',
  bike_erg: 'bike',
  row_erg: 'waves',
  ski_erg: 'mountain-snow',
  jump_rope: 'jump-rope',
  plyo_box: 'box',
  wall_ball: 'target',
  bench: 'bench'
};

const STATE_OPTIONS = [
  { value: 'available', label: 'Have' },
  {
    value: 'optional',
    label: 'Opt',
    fullLabel: 'Optional',
    rest: 'ional',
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

/**
 * A row for each piece of gear. Room is short next to the switch, which has the full name
 * for screen readers.
 * @param {Record<string, string>} equipmentStates id → available | optional | off
 */
export const equipmentList = (equipmentStates) =>
  EQUIPMENT_CATALOG.map((eq) => {
    const state = equipmentStates[eq.id] || 'off';
    return html`
      <div class="gear-row surface-row" data-state=${state}>
        ${icon(GEAR_ICONS[eq.id], 'gear-icon')}
        <span class="gear-name" title=${eq.name}>${shortGearName(eq)}</span>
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
