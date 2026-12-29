// Setup: every setting in one panel (#setupPanel). On a phone the equipment list is on a
// second page that slides in, on a wide screen in a panel beside it
// (modals/equipment-panel.js). It also keeps whether the workout on screen still matches the
// settings, and what the roll buttons say. The panel doesn't know where it is: it fills its
// container, or is as tall as the page it shows.
import { html, nothing } from 'lit-html';
import { BiomechanicalStickAnimator, MOVEMENTS_DB } from '../../core/index.js';
import { icon } from '../icon.js';
import { lucide } from '../lucide-icons.js';
import { openMenu } from '../menu.js';
import { isEquipmentOpen } from '../modals/equipment-panel.js';
import { animateHeight, MS, play } from '../motion.js';
import { renderOwned } from '../render-owned.js';
import { segmented } from '../segmented.js';
import { isWide } from '../wide-screen.js';
import { equipmentList } from './equipment-grid.js';

/** How long the row says that the setup link was copied, as long as a toast. */
const COPIED_MS = 3200;

const GEAR = [
  { value: 'bodyweight', label: 'Bodyweight' },
  {
    value: 'minimal',
    label: 'Minimal',
    attrs: {
      title:
        'Bodyweight, with optional pull-up bar, rings, dip bars, kettlebell, bike, rope and running'
    }
  },
  { value: 'full', label: 'Full gym' }
];

const LENGTHS = [
  { value: 'short', label: '10 min', attrs: { title: '8 to 12 minutes' } },
  { value: 'medium', label: '15 min', attrs: { title: '14 to 20 minutes' } },
  { value: 'long', label: '25+ min', attrs: { title: '24 to 40 minutes' } }
];

// The rows with a menu, by the AppState field they set.
const MENUS = {
  format: {
    label: 'Format',
    options: [
      { value: 'ANY', label: 'Any' },
      { value: 'AMRAP', label: 'AMRAP' },
      { value: 'EMOM', label: 'EMOM' },
      { value: 'FOR_TIME', label: 'For time' },
      { value: 'INTERVALS', label: 'Tabata' }
    ]
  },
  mode: {
    label: 'Workouts',
    options: [
      { value: 'smart', label: 'Mixed' },
      { value: 'algorithmic', label: 'Generated' },
      { value: 'benchmark', label: 'Benchmarks' }
    ]
  },
  theme: {
    label: 'Appearance',
    options: [
      { value: 'system', label: 'Automatic' },
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' }
    ]
  }
};

/**
 * What gear there is, such as "1 on, 7 optional". The floor is not counted:
 * everybody has one.
 * @param {Record<string, string>} states id → available | optional | off
 */
export function equipmentSummary(states) {
  const count = (wanted) =>
    Object.entries(states).filter(([id, state]) => id !== 'bodyweight' && state === wanted).length;
  const on = count('available');
  const optional = count('optional');
  return (
    [on && `${on} on`, optional && `${optional} optional`].filter(Boolean).join(', ') || 'None'
  );
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

const menuRow = (key, value, className = '') => {
  const { label, options } = MENUS[key];
  return html`
    <button
      type="button"
      class="setup-row surface-row surface-tap ${className}"
      data-setup-row=${key}
      data-setup-menu=${key}
      aria-haspopup="menu"
      aria-expanded="false"
    >
      <span class="setup-text">
        <span>${label}</span>
        <span class="setup-value">${options.find((o) => o.value === value)?.label}</span>
      </span>
      ${icon('chevrons-up-down', 'setup-chevron')}
    </button>
  `;
};

const rootPage = (state) => {
  const changed = state.getChangedMovementsCount();
  return html`
    <div class="setup-page" data-setup-page="root">
      <div class="setup-scroll">
        <p class="setup-heading">Gear</p>
        ${segmented({
          name: 'gear',
          label: 'Gear',
          value: state.getActiveEquipmentPreset(),
          options: GEAR
        })}
        <p class="setup-heading">Length</p>
        ${segmented({
          name: 'duration',
          label: 'Length',
          value: state.duration,
          options: LENGTHS
        })}

        <div class="surface-group setup-group">
          ${menuRow('format', state.format)} ${menuRow('mode', state.mode)}
          <button
            type="button"
            id="toggleHardSwitch"
            class="setup-row surface-row surface-tap"
            role="switch"
            aria-checked=${state.includeHardMovements ? 'true' : 'false'}
            title="Muscle-ups, handstand push-ups, pistol squats, squat snatch, devil press, double-unders, toes-to-bar"
          >
            <span class="setup-text">Hard movements</span>
            <span class="switch" aria-hidden="true"></span>
          </button>
        </div>

        <div class="surface-group setup-group">
          <button
            type="button"
            class="setup-row surface-row surface-tap"
            data-setup-row="equipment"
          >
            <span class="setup-text">
              <span>Equipment</span>
              <span class="setup-value">${equipmentSummary(state.equipmentStates)}</span>
            </span>
            ${icon('chevron-right', 'setup-chevron')}
          </button>
          <button
            type="button"
            id="openAdvancedModalBtn"
            class="setup-row surface-row surface-tap"
            data-setup-row="movements"
            aria-haspopup="dialog"
            aria-controls="advancedModal"
          >
            <span class="setup-text">
              <span>Movements</span>
              <span class="setup-value">${changed > 0 ? `${changed} changed` : nothing}</span>
            </span>
            ${icon('chevron-right', 'setup-chevron')}
          </button>
        </div>
        <p id="setupPoolText" class="setup-pool" role="status"></p>

        <div class="surface-group setup-group">
          ${menuRow('theme', state.theme, 'app-only')}
          <button
            type="button"
            id="copyConfigModalBtn"
            class="setup-row surface-row surface-tap"
          >
            <span class="setup-text">
              <span>Copy setup link</span>
              <span class="setup-value hidden" data-setup-copied aria-hidden="true"
                >${icon('check')}Copied</span
              >
            </span>
          </button>
          <button type="button" id="resetPrefsBtn" class="setup-row surface-row surface-tap">
            <span class="setup-text text-rose">Reset settings</span>
          </button>
        </div>
        <p id="setupLinkStatus" class="sr-only" role="status"></p>
      </div>
    </div>
  `;
};

// Only on a phone. page-frame.js puts the list (#equipmentGrid) into its place. `inert` is set
// by showSetupPage(), not by lit.
const equipmentPage = () => html`
  <div class="setup-page" data-setup-page="equipment" inert>
    <div class="setup-bar">
      <div class="setup-bar-side">
        <button type="button" class="setup-back press" data-setup-back>
          ${icon('chevron-left')}Setup
        </button>
      </div>
      <h2 class="setup-title">Equipment</h2>
    </div>
    <div class="setup-scroll">
      <div data-equipment-place></div>
      <p data-pool-warning class="pool-warning" role="status"></p>
    </div>
  </div>
`;

const rollLabel = (outdated) => (outdated ? 'Update' : 'Roll');

/**
 * Draw the panel for `state`. The number of matching workouts is drawn by
 * pool-summary.js.
 * @param {object} state AppState
 * @param {{ outdated: boolean }} opts whether the workout no longer matches the settings
 */
export function renderSetupPanel(state, { outdated }) {
  const panel = document.getElementById('setupPanel');
  if (!panel) return;
  renderOwned(
    html`
      <div class="setup-viewport">${rootPage(state)}${equipmentPage()}</div>
      <div class="setup-footer">
        <button type="button" id="generateWodBtn" class="roll-button press">
          <span data-roll-icon>${icon('refresh-cw')}</span><span data-roll-label .textContent=${rollLabel(outdated)}></span>
        </button>
      </div>
    `,
    panel
  );
  renderOwned(equipmentList(state.equipmentStates), document.getElementById('equipmentGrid'));
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

/**
 * Slide to `page`. It can be called while the pages still move. A focus on the
 * page that leaves goes to the back button, or back to the Equipment row.
 * @param {'root' | 'equipment'} page
 */
export function showSetupPage(page) {
  const viewport = document.querySelector('#setupPanel .setup-viewport');
  const next = viewport?.querySelector(`[data-setup-page="${page}"]`);
  const shown = viewport?.querySelector('[data-setup-page]:not([inert])');
  if (!next || next === shown) return;

  // Safari doesn't focus a button that is clicked, so the focus may be nowhere.
  const { activeElement, body } = document;
  const takesFocus = !activeElement || activeElement === body || shown.contains(activeElement);
  animateHeight(viewport, () => {
    shown.toggleAttribute('inert', true);
    next.toggleAttribute('inert', false);
  });
  if (page === 'equipment') next.querySelector('.setup-scroll').scrollTop = 0;
  if (!takesFocus) return;
  const target = next.querySelector(
    page === 'equipment' ? '[data-setup-back]' : '[data-setup-row="equipment"]'
  );
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest' });
}

let copiedTimer = null;

/** Say in the panel that the setup link was copied, where it covers nothing. */
export function confirmLinkCopied() {
  const copied = document.querySelector('[data-setup-copied]');
  const status = document.getElementById('setupLinkStatus');
  copied.classList.remove('hidden');
  play(copied, [{ opacity: 0 }, { opacity: 1 }], { ms: MS.quick, key: 'copied' });
  status.textContent = 'Setup link copied. It opens WODROLL with your equipment and settings.';
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => {
    copied.classList.add('hidden');
    status.textContent = '';
  }, COPIED_MS);
}

// ---------------------------------------------------------------------------
// Settings and the workout on screen
// ---------------------------------------------------------------------------

let wodOutdated = false;

export const isWodOutdated = () => wodOutdated;

/**
 * Show or clear the "settings changed" state on the workout card, the roll buttons and
 * the start buttons. The timer-reset guard runs in the facade before this is called.
 * @param {boolean} isOutdated
 * @param {object} [hooks]
 * @param {() => void} [hooks.onOutdated] runs first when the workout goes out of date
 */
export function markWodOutdated(isOutdated, { onOutdated } = {}) {
  const isChange = wodOutdated !== isOutdated;
  wodOutdated = isOutdated;
  if (isOutdated && onOutdated) onOutdated();
  document.getElementById('wodCardContainer')?.classList.toggle('wod-outdated', isOutdated);

  for (const button of document.querySelectorAll('[data-start-timer]'))
    button.disabled = isOutdated;

  for (const label of document.querySelectorAll('[data-roll-label]')) {
    label.textContent = rollLabel(isOutdated);
    if (isChange) play(label, [{ opacity: 0.2 }, { opacity: 1 }], { ms: MS.quick, key: 'text' });
  }
  lucide.createIcons();
  BiomechanicalStickAnimator.notifyStateChange();
}

/**
 * Flip hard movements on or off and include or exclude every one to match.
 * @param {object} state AppState
 */
export function toggleHardMovements(state) {
  state.includeHardMovements = !state.includeHardMovements;
  MOVEMENTS_DB.forEach((m) => {
    if (m.difficulty === 'hard') {
      if (state.includeHardMovements) state.excludedMovements.delete(m.id);
      else state.excludedMovements.add(m.id);
    }
  });
  state.saveToStorage();
}

/**
 * Wire the panel. Copy, Reset and Roll are wired in actions/workout-actions.js,
 * the equipment list in equipment-grid.js.
 * @param {object} deps
 * @param {object} deps.ui the UI facade
 * @param {() => object} deps.getState returns AppState
 */
export function bindSetupPanel({ ui, getState }) {
  const setPreset = (preset) => {
    const state = getState();
    if (state.getActiveEquipmentPreset() === preset) return;
    state.applyEquipmentPreset(preset);
    state.saveToStorage();
    ui.renderMovementMatrix();
    ui.markWodOutdated(true);
  };
  const setRule = (key, value) => {
    const state = getState();
    if (state[key] === value) return;
    state[key] = value;
    state.saveToStorage();
    ui.renderParameterControls();
    ui.markWodOutdated(true);
  };
  const setHardMovements = () => {
    toggleHardMovements(getState());
    ui.renderMovementMatrix();
    ui.markWodOutdated(true);
  };
  const openRowMenu = (row) => {
    const key = row.dataset.setupMenu;
    openMenu(row, {
      ...MENUS[key],
      value: getState()[key],
      onPick: (value) => (key === 'theme' ? ui.setTheme(value) : setRule(key, value))
    });
  };

  // On a wide screen the row is still in reach while they are open.
  const toggleMovements = (row) => {
    if (!ui._isAdvancedModalOpen) {
      ui.openAdvancedModal('movements');
      return;
    }
    ui.closeAdvancedModal();
    row.focus({ preventScroll: true });
  };

  // The same, but on a phone it is Setup's other page.
  const toggleEquipment = (row) => {
    if (!isWide()) showSetupPage('equipment');
    else if (!isEquipmentOpen()) ui.openSetup('equipment');
    else {
      ui.closeEquipment();
      row.focus({ preventScroll: true });
    }
  };

  const onTap = {
    '[data-segmented="gear"] button': (button) => setPreset(button.dataset.value),
    '[data-segmented="duration"] button': (button) => setRule('duration', button.dataset.value),
    '[data-setup-menu]': openRowMenu,
    '[role="switch"]': setHardMovements,
    '[data-setup-row="equipment"]': toggleEquipment,
    '[data-setup-row="movements"]': toggleMovements,
    '[data-setup-back]': () => showSetupPage('root')
  };
  document.getElementById('setupPanel').addEventListener('click', (e) => {
    for (const [selector, run] of Object.entries(onTap)) {
      const target = e.target.closest(selector);
      if (target) {
        run(target);
        return;
      }
    }
  });
}
