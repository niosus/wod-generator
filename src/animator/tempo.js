/**
 * Lifting tempo: strength movements lower under control and lift faster.
 *
 * The pose handlers draw both halves of a rep at the same speed. This table lists
 * the movements where that looks wrong, and `withTempo` bends time so that lowering
 * takes LOWERING_SHARE of the rep. The loop keeps its length. Swings, jumps, throws,
 * twists, holds and cardio aren't listed: they keep an even rhythm.
 */
const LOWERING_SHARE = 0.64;
const REP_MS = 2400;

// Movements whose handler starts at the top, so the first half of the rep lowers
const LOWERS_FIRST = [
  'pushup',
  'knee_pushup',
  'diamond_pushup',
  'ring_pushup',
  'pbar_pushup',
  'box_decline_pushup',
  'incline_pushup',
  'bench_decline_pushup',
  'bench_dip',
  'ring_fallout',
  'pike_pushup',
  'box_pike_pushup',
  'couch_pike_pushup',
  'hspu',
  'ring_dip',
  'parallel_bar_dip',
  'box_dip',
  'couch_dip',
  'squat',
  'goblet_squat',
  'db_front_squat',
  'bb_front_squat',
  'bb_back_squat',
  'bb_overhead_squat',
  'db_overhead_squat',
  'kb_overhead_squat',
  'bulgarian_split_squat',
  'kb_bulgarian_split_squat',
  'db_bulgarian_split_squat',
  'bb_bulgarian_split_squat',
  'kb_rdl',
  'db_rdl',
  'bb_rdl',
  'rfe_rdl',
  'kb_rfe_rdl',
  'db_rfe_rdl',
  'bb_rfe_rdl',
  'bb_good_morning'
];

// Movements whose handler starts at the bottom, so the second half lowers
const LIFTS_FIRST = [
  'kb_strict_press',
  'db_strict_press',
  'bb_strict_press',
  'overhead_press',
  'bb_push_press',
  'db_thruster',
  'thruster',
  'pullup_front',
  'chin_up_front',
  'chest_to_bar_front',
  'ring_pullup',
  'inverted_row_side',
  'bar_row_side',
  'table_row_side',
  'towel_row_side',
  'superman_pull_side',
  'kb_bent_row',
  'bb_bent_row',
  'kb_sdhp',
  'bb_sdhp',
  'kb_deadlift',
  'db_deadlift',
  'deadlift_row',
  'glute_bridge',
  'bb_hip_thrust',
  'back_extension',
  'situp',
  'med_ball_situp',
  'vup',
  'tuck_up',
  'knee_raise_side',
  'knees_to_elbows_side',
  'toes_to_bar_side',
  'hanging_leg_raise',
  'ring_knee_raise',
  'ring_leg_raise',
  'pbar_knee_raise',
  'pbar_leg_raise'
];

const TEMPO = new Map([
  ...LOWERS_FIRST.map((type) => [type, { firstShare: LOWERING_SHARE, repMs: REP_MS }]),
  ...LIFTS_FIRST.map((type) => [type, { firstShare: 1 - LOWERING_SHARE, repMs: REP_MS }]),
  // One rep per side. Walking lunges stand still for a moment before the other leg steps.
  ['pistol_squat', { firstShare: LOWERING_SHARE, repMs: 1900 }],
  ['cossack_squat', { firstShare: LOWERING_SHARE, repMs: 1900 }],
  ['db_walking_lunge', { firstShare: LOWERING_SHARE, repMs: 1900, pauseMs: 220 }],
  ['kb_rack_lunge', { firstShare: LOWERING_SHARE, repMs: 1900, pauseMs: 220 }],
  ['bb_front_rack_lunge', { firstShare: LOWERING_SHARE, repMs: 1900, pauseMs: 220 }],
  ['db_plank_renegade_row', { firstShare: 1 - LOWERING_SHARE, repMs: 1900 }]
]);

/**
 * Bends time within each rep so that its first half takes `firstShare` of `repMs`. The
 * turning point stays halfway through the rep, where the still preview frame is taken.
 * The speed never changes abruptly, and it is zero around a pause between reps.
 */
function bendRep(timestamp, { repMs, firstShare, pauseMs = 0 }) {
  const totalMs = repMs + pauseMs;
  const firstMs = firstShare * repMs;
  const start = repMs / 2 - firstMs - pauseMs / 2;
  const rep = Math.floor((timestamp - start) / totalMs);
  const ms = timestamp - start - rep * totalMs - pauseMs / 2;
  const isFirst = ms < firstMs;
  const spanMs = isFirst ? firstMs : repMs - firstMs;
  const t = Math.max(0, Math.min(1, (isFirst ? ms : ms - firstMs) / spanMs));
  const restSpeed = pauseMs ? 0 : 1;
  const [startSpeed, endSpeed] = isFirst ? [restSpeed, 1] : [1, restSpeed];
  const half =
    0.5 * t * t * (3 - 2 * t) +
    (spanMs / repMs) * t * (1 - t) * (startSpeed * (1 - t) - endSpeed * t);
  return (rep + (isFirst ? 0 : 0.5) + half) * repMs;
}

/** Time to draw `poseType` at so that its rep has a slower lowering half. */
export function withTempo(poseType, timestamp) {
  const tempo = TEMPO.get(poseType);
  return tempo ? bendRep(timestamp, tempo) : timestamp;
}
