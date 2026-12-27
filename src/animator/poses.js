/**
 * Pure 2D Skeletal Kinematics Pose Computation
 * Computes pure skeleton frames for all WODROLL movements.
 *
 * The per-movement kinematics live in `./poses/` as a registry of handlers
 * keyed by poseType (see `./poses/index.js`). This module is the shared
 * entry point: it builds the pose context, dispatches to the handler and
 * falls back to the running pose for any unknown poseType.
 */
import { KinematicMath } from './math.js';
import { createPoseContext } from './poses/helpers.js';
import { POSES } from './poses/index.js';
import { run } from './poses/locomotion.js';
import { withTempo } from './tempo.js';

function _computePose(poseType, timestamp, options = null) {
  const ctx = createPoseContext(poseType, withTempo(poseType, timestamp), options);

  const handler = POSES.get(poseType);
  if (handler) {
    const result = handler.call(this, ctx);
    // A handler may leave a poseType unhandled (e.g. a sub-variant it does
    // not cover); the frame it touched carries over into the default pose.
    if (result !== undefined) return result;
  }

  // Default / unknown poseType: athletic running.
  return run.call(this, ctx);
}

function computePose(poseType, timestamp, options = null) {
  const context = this && typeof this.lerp === 'function' ? this : KinematicMath;
  return _computePose.call(context, poseType, timestamp, options);
}
export { computePose };
