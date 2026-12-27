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
    return limb;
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

/** Time a figure takes to turn around on the spot between two reps. */
export const TURN_MS = 420;

/**
 * Timing of a two-rep cycle that travels right, turns, travels back and turns.
 * `u` is the 0..1 position in the rep; `turn` is the 0..1 position in the turn after it.
 */
export function repWithTurn(timestamp, repMs) {
  const halfMs = repMs + TURN_MS;
  const cycleMs = halfMs * 2;
  const t = ((timestamp % cycleMs) + cycleMs) % cycleMs;
  const isRep2 = t >= halfMs;
  const local = isRep2 ? t - halfMs : t;
  return {
    isRep2,
    u: Math.min(1, local / repMs),
    turn: Math.max(0, (local - repMs) / TURN_MS)
  };
}

/** How far each foot lifts while the figure steps around: first the near foot, then the far one. */
export function turnStepLift(turn) {
  const lift = (t) => (t > 0 && t < 1 ? 4 * Math.sin(Math.PI * t) ** 2 : 0);
  return { front: lift(turn / 0.6), back: lift((turn - 0.4) / 0.6) };
}

/**
 * Rotates a finished side-view frame about the vertical line x = `axisX`, so the
 * figure turns through the camera to face the other way. Depth goes into the z
 * fields, so every segment keeps its length in 3D.
 */
export function turnInPlace(frame, axisX, turn) {
  if (turn <= 0) return;
  const eased = turn * turn * (3 - 2 * turn);
  const cos = Math.cos(eased * Math.PI);
  const sin = Math.sin(eased * Math.PI);
  const HALF_SHOULDER = 6;
  const HALF_HIP = 4;

  const torso = frame.torso;
  for (const part of ['hip', 'shoulder', 'head']) {
    const dx = torso[`${part}X`] - axisX;
    torso[`${part}X`] = axisX + dx * cos;
    torso[`${part}Z`] = dx * sin;
  }

  // The far arm hides exactly behind the near one in side view; it only shows mid-turn.
  const arm = frame.limbs.find((l) => l.name === 'arm');
  frame.limbs.push({ ...arm, name: 'armB' });
  const side = torso.facingDir;
  for (const limb of frame.limbs) {
    const half = limb.kind === 'arm' ? HALF_SHOULDER : HALF_HIP;
    const depth = (limb.name.endsWith('B') ? -half : half) * side;
    for (const [x, z] of [
      ['x1', 'z1'],
      ['jx', 'jz'],
      ['x2', 'z2']
    ]) {
      const dx = limb[x] - axisX;
      limb[x] = axisX + dx * cos - depth * sin;
      limb[z] = dx * sin;
    }
    if (limb.endType === 'foot') limb.footDir *= cos;
  }
  torso.facingDir *= cos;
}

/**
 * Smooth motion through keyframes `[{ t, a, b, ... }]` at time `t` (monotone cubic).
 * Unlike per-segment smoothstep it doesn't stop at every key, and it never
 * overshoots one. A key may set a value's speed with `v: { a: unitsPerMs }`.
 */
export function sampleMotion(keys, t) {
  const last = keys.length - 1;
  const at = Math.max(keys[0].t, Math.min(keys[last].t, t));
  let i = 0;
  while (i < last - 1 && at >= keys[i + 1].t) i++;
  const k0 = keys[i];
  const k1 = keys[i + 1];
  const slope = (j, name) => (keys[j + 1][name] - keys[j][name]) / (keys[j + 1].t - keys[j].t);
  const speed = (j, name) => {
    if (keys[j].v?.[name] !== undefined) return keys[j].v[name];
    if (j === 0 || j === last) return 0;
    const before = slope(j - 1, name);
    const after = slope(j, name);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const dt = k1.t - k0.t;
  const u = (at - k0.t) / dt;
  const u2 = u * u;
  const u3 = u2 * u;
  const out = {};
  for (const name of Object.keys(k0)) {
    if (name === 't' || name === 'v') continue;
    out[name] =
      (2 * u3 - 3 * u2 + 1) * k0[name] +
      (u3 - 2 * u2 + u) * dt * speed(i, name) +
      (3 * u2 - 2 * u3) * k1[name] +
      (u3 - u2) * dt * speed(i + 1, name);
  }
  return out;
}
