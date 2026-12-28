import {
  EQUIPMENT_CATALOG,
  EQUIPMENT_PRESETS,
  MOVEMENTS_DB,
  DEFAULT_EQUIPMENT_STATES
} from '../data/index.js';
import { nameText } from '../generator/workout-names.js';
import { SelectionQueries } from './selection-queries.js';

const STORAGE_KEY = 'wodroll_local_prefs_v3';
const LEGACY_STORAGE_KEY = 'wodforge_local_prefs_v3';

// Allowed values for settings read from localStorage or a ?cfg= link.
const VALID_THEMES = ['system', 'light', 'dark'];
const VALID_MODES = ['smart', 'algorithmic', 'benchmark'];
const VALID_FORMATS = ['ANY', 'AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS'];
const VALID_DURATIONS = ['short', 'medium', 'long'];
const VALID_EQUIPMENT_STATES = ['available', 'optional', 'off'];
const MAX_RECENT_WORKOUTS = 25;
const MAX_RECENT_NAMES = 20;

// Saved with the preferences. Version 2 made the pull-up bar optional in Minimal;
// version 3 added the bench to Full gym.
const PRESET_VERSION = 3;

/** True for equipment saved as the Minimal preset before version 2. */
const isOldMinimal = (states) =>
  EQUIPMENT_CATALOG.every(({ id }) => {
    const expected = id === 'pullup_bar' ? 'available' : EQUIPMENT_PRESETS.minimal[id] || 'off';
    return (states[id] || 'off') === expected;
  });

/** True for equipment saved as the Full gym preset before version 3. */
const isOldFullGym = (states) =>
  EQUIPMENT_CATALOG.every(({ id }) => id === 'bench' || states[id] === 'available');

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Set);

/**
 * Keep only known equipment IDs with a valid state. The pre-split `rings_dips`
 * key is mapped to `gym_rings` / `parallel_bars` unless those are given.
 */
function sanitizeEquipmentStates(raw) {
  const catalog = EQUIPMENT_CATALOG;
  const knownIds = new Set(catalog.map((e) => e.id));
  const valid = (v) => VALID_EQUIPMENT_STATES.includes(v);
  const clean = {};
  for (const [id, state] of Object.entries(raw)) {
    if (knownIds.has(id) && valid(state)) clean[id] = state;
  }
  if (valid(raw.rings_dips)) {
    if (!('gym_rings' in raw)) clean.gym_rings = raw.rings_dips;
    if (!('parallel_bars' in raw)) clean.parallel_bars = raw.rings_dips;
  }
  return clean;
}

/** Keep only string movement IDs that exist in MOVEMENTS_DB. */
function sanitizeMovementIds(raw) {
  const db = MOVEMENTS_DB;
  const knownIds = new Set(db.map((m) => m.id));
  return Array.from(raw).filter((id) => typeof id === 'string' && knownIds.has(id));
}

/**
 * Validate saved or shared settings. Returns an object holding only the fields
 * that are present and valid, so each invalid field is skipped on its own and
 * keeps its current value (the default, unless the user saved another one).
 */
function sanitizePrefs(raw) {
  if (!isPlainObject(raw)) return {};
  const clean = {};
  if (VALID_THEMES.includes(raw.theme)) clean.theme = raw.theme;
  if (VALID_MODES.includes(raw.mode)) clean.mode = raw.mode;
  if (VALID_FORMATS.includes(raw.format)) clean.format = raw.format;
  if (VALID_DURATIONS.includes(raw.duration)) clean.duration = raw.duration;
  if (typeof raw.includeHardMovements === 'boolean') {
    clean.includeHardMovements = raw.includeHardMovements;
  }
  if (isPlainObject(raw.equipmentStates)) {
    clean.equipmentStates = sanitizeEquipmentStates(raw.equipmentStates);
  }
  if (Array.isArray(raw.excludedMovements) || raw.excludedMovements instanceof Set) {
    clean.excludedMovements = sanitizeMovementIds(raw.excludedMovements);
  }
  if (Array.isArray(raw.recentWorkoutSignatures)) {
    clean.recentWorkoutSignatures = raw.recentWorkoutSignatures
      .filter((sig) => typeof sig === 'string' && sig.length > 0)
      .slice(-MAX_RECENT_WORKOUTS);
  }
  if (Array.isArray(raw.recentNames)) {
    clean.recentNames = raw.recentNames
      .filter((n, i, all) => nameText(n) !== null && all.lastIndexOf(n) === i)
      .slice(-MAX_RECENT_NAMES);
  }
  return clean;
}

const AppState = {
  // 3-state equipment map: 'available' | 'optional' | 'off'
  equipmentStates: { ...DEFAULT_EQUIPMENT_STATES },
  includeHardMovements: false,
  excludedMovements: new Set(),
  activeMatrixCategory: 'ALL',
  activeDiffFilter: 'ALL',
  theme: 'system',
  mode: 'smart',
  format: 'ANY',
  duration: 'medium',
  currentWod: null,
  recentWorkoutSignatures: [],
  recentNames: [], // numbers of the last names shown, oldest first

  initDefaultExclusions() {
    this.excludedMovements.clear();
    if (!this.includeHardMovements) {
      MOVEMENTS_DB.forEach((m) => {
        if (m.difficulty === 'hard') this.excludedMovements.add(m.id);
      });
    }
  },

  addHardExclusions() {
    if (this.includeHardMovements) return;
    MOVEMENTS_DB.forEach((m) => {
      if (m.difficulty === 'hard') this.excludedMovements.add(m.id);
    });
  },

  loadFromStorage() {
    this.initDefaultExclusions();
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        raw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (raw) {
          try {
            localStorage.setItem(STORAGE_KEY, raw);
          } catch {}
        }
      }
    } catch (e) {
      console.warn('Could not read local preferences:', e);
      return;
    }
    if (!raw) return;

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      console.warn('Ignoring corrupt local preferences:', e);
      return;
    }
    const prefs = sanitizePrefs(parsed);

    if (prefs.equipmentStates) {
      this.equipmentStates = { ...this.equipmentStates, ...prefs.equipmentStates };
      // Preferences saved before running_area existed: enable it only if
      // the user had other gear besides bodyweight.
      if (!('running_area' in parsed.equipmentStates)) {
        const hadOtherGear = Object.entries(parsed.equipmentStates).some(
          ([k, v]) => k !== 'bodyweight' && (v === 'available' || v === 'optional')
        );
        this.equipmentStates.running_area = hadOtherGear ? 'optional' : 'off';
      }
      const savedVersion = Number(parsed.presetVersion) || 1;
      if (savedVersion < 2 && isOldMinimal(this.equipmentStates)) {
        this.equipmentStates.pullup_bar = 'optional';
      }
      if (savedVersion < 3 && isOldFullGym(this.equipmentStates)) {
        this.equipmentStates.bench = 'available';
      }
    }
    if ('includeHardMovements' in prefs) {
      this.includeHardMovements = prefs.includeHardMovements;
    }
    if (prefs.excludedMovements) {
      this.excludedMovements = new Set(prefs.excludedMovements);
    }
    this.addHardExclusions();
    if (prefs.theme) this.theme = prefs.theme;
    if (prefs.mode) this.mode = prefs.mode;
    if (prefs.format) this.format = prefs.format;
    if (prefs.duration) this.duration = prefs.duration;
    if (prefs.recentWorkoutSignatures) {
      this.recentWorkoutSignatures = prefs.recentWorkoutSignatures;
    }
    if (prefs.recentNames) this.recentNames = prefs.recentNames;
  },

  saveToStorage() {
    try {
      const payload = {
        theme: this.theme,
        equipmentStates: this.equipmentStates,
        presetVersion: PRESET_VERSION,
        includeHardMovements: this.includeHardMovements,
        excludedMovements: Array.from(this.excludedMovements),
        mode: this.mode,
        format: this.format,
        duration: this.duration,
        recentWorkoutSignatures: this.recentWorkoutSignatures,
        recentNames: this.recentNames
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  },

  applyEquipmentPreset(presetName) {
    const catalog = EQUIPMENT_CATALOG;
    const presets = EQUIPMENT_PRESETS;
    catalog.forEach((e) => {
      this.equipmentStates[e.id] = 'off';
    });

    if (presetName === 'full' || presets[presetName] === 'all_available') {
      catalog.forEach((e) => {
        this.equipmentStates[e.id] = 'available';
      });
    } else if (presets[presetName] && typeof presets[presetName] === 'object') {
      Object.entries(presets[presetName]).forEach(([k, v]) => {
        this.equipmentStates[k] = v;
      });
    } else {
      this.equipmentStates.bodyweight = 'available';
    }
  },

  getActiveEquipmentPreset() {
    const catalog = EQUIPMENT_CATALOG;
    const presets = EQUIPMENT_PRESETS;
    const presetNames = ['bodyweight', 'minimal', 'full'];

    for (const name of presetNames) {
      const def = presets[name];
      const matches = catalog.every((eq) => {
        const expected = def === 'all_available' ? 'available' : (def && def[eq.id]) || 'off';
        return (this.equipmentStates[eq.id] || 'off') === expected;
      });
      if (matches) return name;
    }
    return 'custom';
  },

  hasCustomMovementExclusions() {
    const db = MOVEMENTS_DB;
    return db.some((m) => {
      const shouldBeExcluded = !this.includeHardMovements && m.difficulty === 'hard';
      return this.excludedMovements.has(m.id) !== shouldBeExcluded;
    });
  },

  getCustomOverridesCount() {
    let count = 0;
    if (this.getActiveEquipmentPreset() === 'custom') count++;
    if (this.format && this.format !== 'ANY') count++;
    if (this.hasCustomMovementExclusions()) count++;
    return count;
  },

  applyConfig(cfg) {
    if (!isPlainObject(cfg)) return;
    const prefs = sanitizePrefs(cfg);
    if (prefs.theme) this.theme = prefs.theme;
    if (prefs.duration) this.duration = prefs.duration;
    if ('includeHardMovements' in prefs) {
      this.includeHardMovements = prefs.includeHardMovements;
    }
    if (prefs.mode) this.mode = prefs.mode;
    if (prefs.format) this.format = prefs.format;
    if (prefs.equipmentStates) {
      this.equipmentStates = { ...this.equipmentStates, ...prefs.equipmentStates };
    }
    if (prefs.excludedMovements) {
      this.excludedMovements = new Set(prefs.excludedMovements);
    } else {
      this.initDefaultExclusions();
    }
    this.addHardExclusions();
  },

  /** Remember a workout that was shown, and its name if it has a number. */
  addRecentWorkout(sig, nameId) {
    if (!sig) return;
    if (nameId !== undefined) {
      this.recentNames = [...this.recentNames.filter((n) => n !== nameId), nameId].slice(
        -MAX_RECENT_NAMES
      );
    }
    this.recentWorkoutSignatures = this.recentWorkoutSignatures.filter((s) => s !== sig);
    this.recentWorkoutSignatures.push(sig);
    if (this.recentWorkoutSignatures.length > 25) {
      this.recentWorkoutSignatures = this.recentWorkoutSignatures.slice(-25);
    }
    this.saveToStorage();
  },

  // Live movement list read by SelectionQueries.
  get movementsDb() {
    return MOVEMENTS_DB;
  },

  ...SelectionQueries
};

export { STORAGE_KEY, LEGACY_STORAGE_KEY, AppState, sanitizePrefs };
