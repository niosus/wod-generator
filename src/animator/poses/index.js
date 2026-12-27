/**
 * Pose registry: poseType -> handler. Assembled from the per-pattern modules;
 * a poseType listed twice is a bug and fails at load time.
 */
import { AGILITY_POSES } from './agility.js';
import { BENCH_AND_FLOOR_POSES } from './bench-and-floor.js';
import { CORE_POSES } from './core.js';
import { ERG_POSES } from './erg.js';
import { HINGE_POSES } from './hinge.js';
import { LOCOMOTION_POSES } from './locomotion.js';
import { MISC_POSES } from './misc.js';
import { PULL_POSES } from './pull.js';
import { PUSH_POSES } from './push.js';
import { SQUAT_POSES } from './squat.js';

const MODULES = [
  AGILITY_POSES,
  BENCH_AND_FLOOR_POSES,
  CORE_POSES,
  ERG_POSES,
  HINGE_POSES,
  LOCOMOTION_POSES,
  MISC_POSES,
  PULL_POSES,
  PUSH_POSES,
  SQUAT_POSES
];

/** @type {Map<string, (ctx: object) => (object | undefined)>} */
export const POSES = new Map();
for (const module of MODULES) {
  for (const [poseType, handler] of Object.entries(module)) {
    if (POSES.has(poseType)) throw new Error(`Duplicate pose handler for "${poseType}"`);
    POSES.set(poseType, handler);
  }
}
