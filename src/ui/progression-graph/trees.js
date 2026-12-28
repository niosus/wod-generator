// Layout constants and the stack trees the progression graph draws.
/**
 * Single-Stack Progression Tree View + Cross-Stack Portals
 *
 * - Displays ONE focused stack tree at a time (6–13 blocks), fitted cleanly to the viewport.
 * - Equipment-equivalent movements are grouped into dashed Peer Blocks (`↔`).
 * - Blue directed SVG arrows only connect blocks within the active tree (zero cross-map wires).
 * - Cross-stack scale-downs render as clickable Portal Pills (`↓ Target ↗`) that jump to the target tree.
 */

export const BLOCK_W = 192;
export const SINGLE_H = 102;
export const GROUP_HEADER_H = 26;
export const GROUP_ITEM_H = 34;
export const GROUP_PAD_BOTTOM = 8;
export const PORTAL_H = 28;
export const COL_GAP = 42;
export const ROW_GAP = 54;
export const WORLD_PAD_X = 48;
export const WORLD_PAD_Y = 54;

export const GROUP_BLOCKS = {
  // Push
  dips: { label: 'Supported Dips', movementIds: ['ring_dips', 'parallel_bar_dips'] },
  bench_dips: {
    label: 'Box / Couch / Bench Dips',
    movementIds: ['box_dips', 'couch_dips', 'bench_dips']
  },
  lying_press: {
    label: 'Bench & Floor Press',
    movementIds: [
      'bb_bench_press',
      'db_bench_press',
      'bb_floor_press',
      'db_floor_press',
      'kb_floor_press'
    ]
  },
  elevated_pike_pushup: {
    label: 'Elevated Pike Push-Ups',
    movementIds: ['box_pike_pushups', 'couch_pike_pushups']
  },
  elevated_pushup: {
    label: 'Elevated Push-Ups',
    movementIds: ['ring_pushups', 'pbar_pushups', 'box_decline_pushups', 'bench_decline_pushups']
  },
  pushup_var: {
    label: 'Push-Up Variations',
    movementIds: ['diamond_pushups', 'hand_release_pushups', 'pushups']
  },
  push_jerk: { label: 'Push Jerk', movementIds: ['bb_push_jerk', 'db_push_jerk', 'kb_push_jerk'] },
  strict_press: {
    label: 'Strict Press',
    movementIds: ['bb_strict_press', 'db_strict_press', 'kb_strict_press']
  },
  push_press: {
    label: 'Push Press',
    movementIds: ['bb_push_press', 'db_push_press', 'kb_push_press']
  },
  // Pull
  muscle_up: { label: 'Muscle-Up', movementIds: ['ring_muscle_up', 'bar_muscle_up'] },
  vertical_pull: {
    label: 'Pull-Ups & Chin-Ups',
    movementIds: ['ring_pullups', 'pullups', 'chin_ups']
  },
  bar_hang: { label: 'Bar Hangs', movementIds: ['active_bar_hang', 'bar_hang'] },
  inverted_row: {
    label: 'Inverted Rows',
    movementIds: ['ring_rows', 'bar_inverted_rows', 'table_rows']
  },
  bent_row: {
    label: 'Bent-Over Rows',
    movementIds: ['bb_bent_row', 'db_renegade_row', 'kb_bent_row']
  },
  // Squat
  overhead_squat: {
    label: 'Overhead Squat',
    movementIds: ['bb_overhead_squat', 'db_overhead_squat', 'kb_overhead_squat']
  },
  loaded_squat: {
    label: 'Loaded Squat',
    movementIds: ['bb_front_squats', 'bb_back_squat', 'db_front_squats', 'goblet_squats']
  },
  loaded_lunge: {
    label: 'Loaded Lunge',
    movementIds: ['bb_front_rack_lunges', 'kb_rack_lunges', 'db_walking_lunges']
  },
  loaded_split_squat: {
    label: 'Loaded Split Squat',
    movementIds: [
      'bb_bulgarian_split_squats',
      'db_bulgarian_split_squats',
      'kb_bulgarian_split_squats'
    ]
  },
  // Hinge & Olympic
  clean_and_jerk: {
    label: 'Clean & Jerk',
    movementIds: ['bb_clean_and_jerk', 'db_clean_and_jerk', 'kb_clean_and_jerk']
  },
  power_clean: {
    label: 'Power Clean',
    movementIds: ['bb_power_clean', 'db_power_clean', 'kb_clean']
  },
  hang_power_clean: {
    label: 'Hang Power Clean',
    movementIds: ['bb_hang_power_clean', 'db_hang_power_clean', 'kb_hang_power_clean']
  },
  deadlift: { label: 'Deadlift', movementIds: ['bb_deadlifts', 'db_deadlifts', 'kb_deadlifts'] },
  rdl: { label: 'Romanian Deadlift', movementIds: ['bb_rdl', 'db_rdl', 'kb_rdl'] },
  rfe_rdl: { label: 'RFE Single-Leg RDL', movementIds: ['bb_rfe_rdl', 'db_rfe_rdl', 'kb_rfe_rdl'] },
  turkish_getup: { label: 'Turkish Get-Up', movementIds: ['kb_turkish_getup', 'db_turkish_getup'] },
  snatch: { label: 'Snatch', movementIds: ['bb_power_snatch', 'db_snatch', 'kb_snatch'] },
  thruster: { label: 'Thruster', movementIds: ['bb_thrusters', 'db_thrusters', 'kb_thrusters'] },
  sdhp: { label: 'Sumo Deadlift High Pull', movementIds: ['bb_sdhp', 'kb_sdhp'] },
  // Core & Plank
  l_sit: { label: 'L-Sit Hold', movementIds: ['pbar_l_sit', 'l_sit'] },
  leg_raise: {
    label: 'Suspended Leg Raises',
    movementIds: ['ring_leg_raises', 'hanging_leg_raises', 'pbar_leg_raises']
  },
  knee_raise: {
    label: 'Suspended Knee Raises',
    movementIds: ['ring_knee_raises', 'pbar_knee_raises', 'hanging_knee_raises']
  },
  twists: { label: 'Twists', movementIds: ['kb_twists', 'db_twists', 'med_ball_twists', 'twists'] },
  situp: { label: 'Sit-Ups', movementIds: ['med_ball_situps', 'situps'] },
  plank_var: {
    label: 'Plank Variations',
    movementIds: ['plank_up_downs', 'plank_shoulder_taps', 'straight_arm_plank', 'side_plank']
  },
  support_hold: { label: 'Support Hold', movementIds: ['ring_support_hold', 'pbar_support_hold'] },
  overhead_carry: {
    label: 'Overhead Carry / March',
    movementIds: ['kb_overhead_carry', 'db_overhead_carry']
  },
  farmers_carry: {
    label: "Farmer's Carry / March",
    movementIds: ['db_farmers_carry', 'kb_farmers_carry']
  },
  suitcase_carry: {
    label: 'Suitcase Carry / March',
    movementIds: ['kb_suitcase_carry', 'db_suitcase_carry']
  },
  // Cardio
  erg_cal: { label: 'Erg Calories', movementIds: ['bike_erg_cal', 'row_erg_cal', 'ski_erg_cal'] },
  erg_meters: {
    label: 'Run & Erg Distance',
    movementIds: ['row_erg_meters', 'ski_erg_meters', 'run', 'bike_erg_meters']
  }
};

export const STACK_TREES = [
  {
    id: 'push',
    label: 'Push & Press',
    pattern: 'PUSH',
    columns: [
      { 0: 'hspu', 1: 'group:elevated_pike_pushup', 2: 'group:elevated_pushup' },
      {
        1: 'handstand_hold',
        2: 'pike_pushups',
        3: 'group:pushup_var',
        4: 'incline_pushups',
        5: 'knee_pushups'
      },
      { 1: 'group:push_jerk', 2: 'group:dips', 3: 'group:bench_dips' },
      { 1: 'group:strict_press' },
      { 1: 'group:push_press', 2: 'group:lying_press' }
    ]
  },
  {
    id: 'pull',
    label: 'Pull-Ups & Rows',
    pattern: 'PULL',
    columns: [
      {
        0: 'group:muscle_up',
        1: 'chest_to_bar',
        2: 'group:vertical_pull',
        3: 'group:inverted_row',
        4: 'doorway_towel_rows',
        5: 'superman_pulls'
      },
      { 2: 'db_plank_renegade_row', 3: 'group:bent_row' },
      { 2: 'group:bar_hang', 3: 'db_bench_row' }
    ]
  },
  {
    id: 'squat',
    label: 'Squats & Lunges',
    pattern: 'SQUAT',
    columns: [
      { 2: 'broad_jumps', 3: 'jump_squats', 4: 'lateral_lunges' },
      {
        0: 'pistol_squats',
        1: 'jumping_lunges',
        2: 'walking_lunges',
        3: 'step_back_lunges',
        4: 'air_squats'
      },
      { 2: 'bulgarian_split_squats', 3: 'cossack_squats', 4: 'wall_sit' },
      { 0: 'group:thruster', 1: 'group:overhead_squat', 2: 'group:loaded_squat' },
      { 0: 'db_step_ups', 1: 'group:loaded_lunge', 2: 'group:loaded_split_squat' }
    ]
  },
  {
    id: 'olympic',
    label: 'Olympic & Explosive',
    pattern: 'FULL_BODY',
    columns: [
      { 0: 'bb_squat_snatch', 1: 'group:snatch', 2: 'group:sdhp' },
      { 0: 'group:clean_and_jerk', 1: 'group:power_clean', 2: 'group:hang_power_clean' },
      { 0: 'bb_squat_clean', 2: 'kb_swings' }
    ]
  },
  {
    id: 'hinge',
    label: 'Deadlift & Hinge',
    pattern: 'HINGE_CORE',
    columns: [
      { 1: 'bench_hip_thrusts' },
      { 0: 'bb_hip_thrust', 1: 'single_leg_bridges', 2: 'glute_bridges' },
      { 0: 'group:rfe_rdl', 1: 'rfe_rdl', 2: 'back_extensions' },
      { 0: 'bb_good_morning', 1: 'group:rdl', 2: 'group:deadlift' }
    ]
  },
  {
    id: 'core',
    label: 'Core & Planks',
    pattern: 'HINGE_CORE',
    columns: [
      {
        0: 'toes_to_bar',
        1: 'knees_to_elbows',
        2: 'group:knee_raise',
        3: 'v_ups',
        4: 'tuck_ups',
        5: 'group:situp'
      },
      {
        0: 'group:l_sit',
        1: 'group:leg_raise',
        3: 'hollow_rocks',
        4: 'hollow_hold',
        5: 'dead_bugs'
      },
      { 0: 'ring_fallouts', 3: 'plank', 4: 'knee_plank', 5: 'group:twists' },
      { 1: 'group:support_hold', 2: 'group:plank_var', 3: 'bear_crawls' },
      { 0: 'group:overhead_carry', 1: 'group:farmers_carry', 2: 'group:suitcase_carry' }
    ]
  },
  {
    id: 'full_body',
    label: 'Full-Body Conditioning',
    pattern: 'FULL_BODY',
    columns: [
      { 0: 'burpee_box_jump_overs', 1: 'box_jump_overs', 2: 'box_jumps', 3: 'box_step_ups' },
      { 0: 'bar_facing_burpees', 1: 'burpees', 2: 'athletic_up_downs' },
      { 0: 'wall_walks', 1: 'med_ball_slams', 2: 'wall_balls' },
      { 0: 'man_makers', 2: 'med_ball_cleans' },
      { 0: 'devil_press', 1: 'group:turkish_getup' }
    ]
  },
  {
    id: 'cardio',
    label: 'Cardio & Jump Rope',
    pattern: 'CARDIO',
    columns: [
      { 0: 'double_unders', 1: 'single_unders', 2: 'jumping_jacks' },
      { 0: 'mountain_climbers', 1: 'high_knees' },
      { 0: 'shuttle_runs', 1: 'skater_hops' },
      { 0: 'group:erg_cal', 1: 'group:erg_meters' }
    ]
  }
];
