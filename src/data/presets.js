/**
 * Default Equipment States & Equipment Presets
 */
const DEFAULT_EQUIPMENT_STATES = {
  bodyweight: 'available',
  running_area: 'optional',
  pullup_bar: 'optional',
  gym_rings: 'optional',
  parallel_bars: 'optional',
  kettlebell: 'optional',
  dumbbell: 'off',
  barbell: 'off',
  bike_erg: 'optional',
  row_erg: 'off',
  ski_erg: 'off',
  jump_rope: 'optional',
  plyo_box: 'off',
  wall_ball: 'off',
  bench: 'off'
};

const EQUIPMENT_PRESETS = {
  bodyweight: {
    bodyweight: 'available'
  },
  minimal: {
    bodyweight: 'available',
    running_area: 'optional',
    pullup_bar: 'optional',
    gym_rings: 'optional',
    parallel_bars: 'optional',
    kettlebell: 'optional',
    bike_erg: 'optional',
    jump_rope: 'optional'
  },
  full: 'all_available'
};

export { DEFAULT_EQUIPMENT_STATES, EQUIPMENT_PRESETS };
