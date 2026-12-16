/**
 * Shared per-call context for every pose handler: the timing values, the frame
 * being built and the `addLimb` helper.
 */

/** Builds the empty frame that a pose handler fills in. */
function createFrame(poseType) {
  return {
    poseType,
    view: 'side',
    floorY: 170,
    torso: null, // { hipX, hipY, shoulderX, shoulderY, headX, headY, facingDir }
    frontTorso: null, // { leftShoulderX, rightShoulderX, shoulderY, leftHipX, rightHipX, hipY, headX, headY }
    limbs: [], // { name, kind: 'leg'|'arm', x1, y1, jx, jy, x2, y2, color1, color2, width, endType, footDir, surfaceY }
    props: [] // custom equipment / environment primitives to render
  };
}

/** Returns `addLimb(...)`, which appends a limb record to `frame.limbs`. */
function makeAddLimb(frame) {
  return (
    name,
    kind,
    x1,
    y1,
    jx,
    jy,
    x2,
    y2,
    color1,
    color2,
    width,
    endType = 'hand',
    footDir = 1,
    surfaceY = null,
    z1 = 0,
    jz = 0,
    z2 = 0,
    zOrder = 0,
    soleAngle = null
  ) => {
    const limb = {
      name,
      kind,
      x1,
      y1,
      jx,
      jy,
      x2,
      y2,
      color1,
      color2,
      width,
      endType,
      footDir,
      surfaceY: surfaceY ?? frame.floorY,
      z1,
      jz,
      z2,
      zOrder
    };
    if (soleAngle !== null) limb.soleAngle = soleAngle;
    frame.limbs.push(limb);
  };
}

const PERIOD_MS = 2400;

/**
 * Everything a pose handler may read: `poseType`, `timestamp`, `options`,
 * `periodMs`, `normT` (0..1 position in the cycle), `theta`, `p` (0 -> 1 -> 0
 * cosine wave), `wantLeft`, the `frame` under construction and `addLimb`.
 */
export function createPoseContext(poseType, timestamp, options) {
  const periodMs = PERIOD_MS;
  const normT = (((timestamp % periodMs) + periodMs) % periodMs) / periodMs;
  const theta = normT * Math.PI * 2;
  const p = 0.5 - 0.5 * Math.cos(theta); // 0 -> 1 -> 0 smooth cosine wave
  const wantLeft = Boolean(options && options.side === 'left');
  const frame = createFrame(poseType);
  const addLimb = makeAddLimb(frame);
  return { poseType, timestamp, options, periodMs, normT, theta, p, wantLeft, frame, addLimb };
}
