/**
 * Pose handlers: misc.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM, L_NECK } from '../constants.js';
import { sampleMotion, repWithTurn, turnInPlace, turnStepLift } from './helpers.js';

// Devil press and man maker: hips, feet and hands each run on their own keys. One part starts
// while another is still finishing, so the body never stops between two phases.
const PASS_HIPS = { hx: 96, hy: 107, spine: -1.42, v: { hx: -0.008, hy: 0.05, spine: 0.0018 } };
const PASS_HANDS = { x: 124, y: 94, v: { x: 0.02, y: 0.16 } };
const STAND = { hx: 96, hy: 104, spine: -1.55 };
const ON_FLOOR = { x: 136, y: 164 };
const FEET = { ax: 96, ay: 166 };
const FEET_BACK = { ax: 35, ay: 164 };
const PLANK = { hx: 92, hy: 138, spine: -0.42 };
const HIPS_TO_PLANK = [
  { t: 0, ...PASS_HIPS },
  { t: 440, hx: 86, hy: 135, spine: -0.38 },
  { t: 600, hx: 89, hy: 133.5, spine: -0.38 },
  { t: 760, ...PLANK },
  // Chest all the way down between the dumbbells
  { t: 1200, hx: 90, hy: 158.5, spine: -0.03 },
  { t: 1640, ...PLANK }
];
const FEET_TO_PLANK = [
  { t: 0, ...FEET },
  { t: 400, ...FEET },
  { t: 570, ax: 66, ay: 157 },
  { t: 740, ...FEET_BACK },
  { t: 1200, ax: 28, ay: 164 },
  { t: 1640, ...FEET_BACK }
];

// Feet jump in, then the dumbbells swing back between the legs to load the hips
const HIKE_MS = 660;
const HIKE = { x: 88, y: 144 };
const hipsHike = (t) => [
  { t: t + 220, hx: 90, hy: 130, spine: -0.3 },
  { t: t + 420, hx: 84, hy: 133, spine: -0.38 },
  { t: t + HIKE_MS, hx: 78, hy: 128, spine: -0.42 }
];
const feetHike = (t) => [
  { t: t + 220, ax: 66, ay: 152 },
  { t: t + 410, ...FEET }
];
// From here the arms move around the shoulder: the hips throw the dumbbells, the arms follow
const HIKE_ARM = { angle: 2.315, len: 47.25 };
// Dumbbells at the shoulders, as in the thruster
const RACK_ARM = { angle: -0.675, len: 12.8 };
const OVERHEAD_ARM = { angle: -1.3846, len: 48.85 };
const OVERHEAD = { x: 106, y: 10 };
const LOWERING = { x: 113, y: 46 };

const DEVIL_PRESS_MS = 4100;
const DEVIL_PRESS = {
  hips: [
    ...HIPS_TO_PLANK,
    ...hipsHike(1640),
    { t: 2530, hx: 97, hy: 103, spine: -1.58 },
    // Knees give as the dumbbells land on the shoulders, then drive them up into the press
    { t: 2850, hx: 90, hy: 114, spine: -1.46 },
    { t: 3090, hx: 97, hy: 103, spine: -1.58 },
    { t: 3280, ...STAND },
    { t: 3760, ...STAND },
    { t: DEVIL_PRESS_MS, ...PASS_HIPS }
  ],
  feet: [...FEET_TO_PLANK, ...feetHike(1640), { t: DEVIL_PRESS_MS, ...FEET }],
  hands: [
    { t: 0, ...PASS_HANDS },
    { t: 440, ...ON_FLOOR },
    { t: 2030, ...ON_FLOOR },
    { t: 1640 + HIKE_MS, ...HIKE },
    { t: 3270, ...OVERHEAD },
    { t: 3390, ...OVERHEAD },
    { t: 3790, ...LOWERING },
    { t: DEVIL_PRESS_MS, ...PASS_HANDS }
  ],
  swing: [
    { t: 1640 + HIKE_MS, ...HIKE_ARM },
    { t: 2480, angle: 1.3, len: 47 },
    { t: 2620, angle: 0.5, len: 33 },
    { t: 2770, ...RACK_ARM },
    { t: 2960, ...RACK_ARM },
    { t: 3110, angle: -1.08, len: 34 },
    { t: 3270, ...OVERHEAD_ARM }
  ]
};

const MAN_MAKER_MS = 5500;
const MAN_MAKER = {
  hips: [
    ...HIPS_TO_PLANK,
    { t: 2920, ...PLANK },
    ...hipsHike(2920),
    // Hips snap open, then drop under the dumbbells and drive straight up again
    { t: 3810, hx: 95, hy: 106, spine: -1.5 },
    { t: 4110, hx: 72, hy: 139, spine: -1.24 },
    { t: 4390, hx: 96.5, hy: 103, spine: -1.57 },
    { t: 4600, ...STAND },
    { t: 5160, ...STAND },
    { t: 5500, ...PASS_HIPS }
  ],
  feet: [...FEET_TO_PLANK, { t: 2920, ...FEET_BACK }, ...feetHike(2920), { t: 5500, ...FEET }],
  // The two arms take turns rowing; everything else they do together
  near: [
    { t: 1620, ...ON_FLOOR },
    { t: 1960, x: 102, y: 124 },
    { t: 2320, ...ON_FLOOR }
  ],
  far: [
    { t: 2240, ...ON_FLOOR },
    { t: 2580, x: 102, y: 124 },
    { t: 2940, ...ON_FLOOR }
  ],
  hands: [
    { t: 0, ...PASS_HANDS },
    { t: 440, ...ON_FLOOR },
    { t: 3310, ...ON_FLOOR },
    { t: 2920 + HIKE_MS, ...HIKE },
    { t: 4560, ...OVERHEAD },
    { t: 4700, ...OVERHEAD },
    { t: 5120, ...LOWERING },
    { t: 5500, ...PASS_HANDS }
  ],
  swing: [
    { t: 2920 + HIKE_MS, ...HIKE_ARM },
    { t: 3760, angle: 1.3, len: 47 },
    { t: 3910, angle: 0.5, len: 33 },
    { t: 4070, ...RACK_ARM },
    // The dumbbells ride up on the shoulders until the legs have done their work
    { t: 4240, ...RACK_ARM },
    { t: 4400, angle: -1.08, len: 34 },
    { t: 4560, ...OVERHEAD_ARM }
  ]
};

const bodyAt = (move, t) => ({ ...sampleMotion(move.hips, t), ...sampleMotion(move.feet, t) });
const handAt = (move, t, shoulderX, shoulderY) => {
  const { swing, hands } = move;
  if (t < swing[0].t || t > swing[swing.length - 1].t) return sampleMotion(hands, t);
  const { angle, len } = sampleMotion(swing, t);
  return { x: shoulderX + Math.cos(angle) * len, y: shoulderY + Math.sin(angle) * len };
};
const loopTime = (timestamp, period) => ((timestamp % period) + period) % period;

// ===========================================================================
// 14. BURPEES, DEVIL PRESS, MAN MAKERS & ATHLETIC UP-DOWNS (NO PUSH-UP)
//     Every keyframe uses (hx, hy, spine) so torso length is strictly 46.0px!
// ===========================================================================
export function burpee(ctx) {
  const { poseType, timestamp, frame, addLimb } = ctx;
  frame.floorY = 170;

  // A dumbbell turns with the hand, but lies flat while it is planted on the floor
  const dumbbellAngle = (arm) => {
    const offFloor = this.smoothstep(this.clamp((162 - arm.ey) / 26, 0, 1));
    return offFloor * (Math.atan2(arm.ey - arm.jy, arm.ex - arm.jx) - Math.PI / 2);
  };

  if (poseType === 'man_maker') {
    const t = loopTime(timestamp, MAN_MAKER_MS);
    const st = bodyAt(MAN_MAKER, t);
    frame.torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0);
    const { shoulderX, shoulderY } = frame.torso;
    const rowing = t > 1620 && t < 2940;
    const near = rowing
      ? sampleMotion(MAN_MAKER.near, t)
      : handAt(MAN_MAKER, t, shoulderX, shoulderY);
    const far = rowing ? sampleMotion(MAN_MAKER.far, t) : near;

    const legBack = this.solveIK(st.hx - 2, st.hy, st.ax - 3, st.ay, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(st.hx, st.hy, st.ax, st.ay, L_THIGH, L_SHIN, -1);
    const armBack = this.solveIK(
      shoulderX - 2,
      shoulderY,
      far.x - 2,
      far.y,
      L_UPPER_ARM,
      L_FOREARM,
      1
    );
    const armFront = this.solveIK(shoulderX, shoulderY, near.x, near.y, L_UPPER_ARM, L_FOREARM, 1);

    addLimb(
      'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      armBack.jx,
      armBack.jy,
      armBack.ex,
      armBack.ey,
      '#64748b',
      '#475569',
      5,
      'hand'
    );
    frame.props.push({
      type: 'dumbbell_far',
      x: armBack.ex,
      y: armBack.ey,
      angle: dumbbellAngle(armBack)
    });
    addLimb(
      'legB',
      'leg',
      st.hx - 2,
      st.hy,
      legBack.jx,
      legBack.jy,
      legBack.ex,
      legBack.ey,
      '#64748b',
      '#475569',
      5.4,
      'foot',
      1
    );
    addLimb(
      'legF',
      'leg',
      st.hx,
      st.hy,
      legFront.jx,
      legFront.jy,
      legFront.ex,
      legFront.ey,
      '#bef264',
      '#94a3b8',
      6,
      'foot',
      1
    );
    addLimb(
      'armF',
      'arm',
      shoulderX,
      shoulderY,
      armFront.jx,
      armFront.jy,
      armFront.ex,
      armFront.ey,
      '#38bdf8',
      '#38bdf8',
      5.5,
      'hand'
    );
    frame.props.push({
      type: 'dumbbell_near',
      x: armFront.ex,
      y: armFront.ey,
      angle: dumbbellAngle(armFront)
    });
    return frame;
  }

  const burpeePeriod = 3200;
  const bNorm = (((timestamp % burpeePeriod) + burpeePeriod) % burpeePeriod) / burpeePeriod;
  const isDevilPress = poseType === 'devil_press';

  let st;
  if (poseType === 'burpee_6stage') {
    let hx, hy, spine, ax, ay, wx, wy;
    let polarArm = null; // { angle, len } relative to shoulder when swinging vertically

    if (bNorm < 0.13) {
      // Phase 1: Deep Squat-Hinge & Plant Hands Flat on Floor
      const su = this.smoothstep(bNorm / 0.13);
      hx = this.lerp(96, 84, su);
      hy = this.lerp(104, 136, su);
      spine = this.lerp(-1.55, -0.38, su);
      ax = 96;
      ay = 166;
      wx = this.lerp(104, 136, su);
      wy = this.lerp(98, 164, su);
    } else if (bNorm < 0.25) {
      // Phase 2: Sprawl Feet Back into Rigid High Plank (hands stay planted)
      const u = (bNorm - 0.13) / 0.12;
      const su = this.smoothstep(u);
      hx = this.lerp(84, 92, su);
      hy = this.lerp(136, 138, su) - 2 * Math.sin(u * Math.PI);
      spine = this.lerp(-0.38, -0.42, su);
      ax = this.lerp(96, 35, su);
      ay = this.lerp(166, 164, su) - 5 * Math.sin(u * Math.PI);
      wx = 136;
      wy = 164;
    } else if (bNorm < 0.37) {
      // Phase 3: Lower Chest & Thighs to Deck
      const su = this.smoothstep((bNorm - 0.25) / 0.12);
      hx = this.lerp(92, 91, su);
      hy = this.lerp(138, 154, su);
      spine = this.lerp(-0.42, -0.2, su);
      ax = this.lerp(35, 31, su);
      ay = 164;
      wx = 136;
      wy = 164;
    } else if (bNorm < 0.48) {
      // Phase 4: Press / Peel Chest Up
      const su = this.smoothstep((bNorm - 0.37) / 0.11);
      hx = 91;
      hy = this.lerp(154, 148, su);
      spine = this.lerp(-0.2, -0.68, su);
      ax = this.lerp(31, 33, su);
      ay = 164;
      wx = 136;
      wy = 164;
    } else if (bNorm < 0.62) {
      // Phase 5: Hip Pike & Snap Feet Forward Flat into Athletic Squat
      const u = (bNorm - 0.48) / 0.14;
      const su = this.smoothstep(u);
      hx = this.lerp(91, 84, su);
      hy = this.lerp(148, 132, su) - 12 * Math.sin(u * Math.PI);
      spine = this.lerp(-0.68, -0.82, su) + 0.18 * Math.sin(u * Math.PI);
      ax = this.lerp(33, 96, su);
      ay = this.lerp(164, 166, su) - 14 * Math.sin(u * Math.PI);
      wx = this.lerp(136, 120, su);
      wy = this.lerp(164, 140.1, su);
    } else if (bNorm < 0.73) {
      // Phase 6: Explosive Triple-Extension Push-Off ON THE FLOOR before leaving ground
      const u = (bNorm - 0.62) / 0.11;
      const e = u * u;
      const su = this.smoothstep(u);
      hx = this.lerp(84, 96, e);
      hy = this.lerp(132, 102, e);
      spine = this.lerp(-0.82, -1.52, e);
      ax = 96;
      ay = this.lerp(166, 164, e * e);
      polarArm = {
        angle: this.lerp(1.46, -1.15, su),
        len: this.lerp(42.0, 40.0, su)
      };
    } else if (bNorm < 0.88) {
      // Phase 7: Ballistic Parabolic Jump Flight & Overhead Clap (legs extended)
      const u = (bNorm - 0.73) / 0.15;
      const parabola = 4 * u * (1 - u);
      const jumpH = 20;
      hx = 96;
      hy = 102 - jumpH * parabola;
      spine = -1.52 - 0.03 * parabola;
      ax = 96;
      ay = 164 - jumpH * parabola;
      if (u < 0.5) {
        const su = this.smoothstep(u / 0.5);
        polarArm = {
          angle: this.lerp(-1.15, -1.355, su),
          len: this.lerp(40.0, 32.8, su)
        };
      } else {
        const su = this.smoothstep((u - 0.5) / 0.5);
        polarArm = {
          angle: this.lerp(-1.355, -0.6, su),
          len: this.lerp(32.8, 39.0, su)
        };
      }
    } else if (bNorm < 0.93) {
      // Phase 8a: Soft Landing Absorption (knees flex to absorb downward momentum)
      const u = (bNorm - 0.88) / 0.05;
      const absCurve = 1 - (1 - u) * (1 - u);
      const su = this.smoothstep(u);
      hx = this.lerp(96, 92, absCurve);
      hy = this.lerp(102, 114, absCurve);
      spine = this.lerp(-1.52, -1.34, absCurve);
      ax = 96;
      ay = this.lerp(164, 166, absCurve);
      polarArm = {
        angle: this.lerp(-0.6, 0.45, su),
        len: this.lerp(39.0, 41.0, su)
      };
    } else {
      // Phase 8b: Smooth Rebound to Stand Tall
      const su = this.smoothstep((bNorm - 0.93) / 0.07);
      hx = this.lerp(92, 96, su);
      hy = this.lerp(114, 104, su);
      spine = this.lerp(-1.34, -1.55, su);
      ax = 96;
      ay = 166;
      polarArm = {
        angle: this.lerp(0.45, 1.3976, su),
        len: this.lerp(41.0, 40.61, su)
      };
    }

    if (polarArm) {
      const sx = hx + Math.cos(spine) * L_TORSO;
      const sy = hy + Math.sin(spine) * L_TORSO;
      wx = sx + Math.cos(polarArm.angle) * polarArm.len;
      wy = sy + Math.sin(polarArm.angle) * polarArm.len;
    }
    st = { hx, hy, spine, ax, ay, wx, wy };
  } else {
    const KF = [
      // ATHLETIC UP-DOWN:
      // 0: Stand Tall
      { hx: 96, hy: 104, spine: -1.55, ax: 98, ay: 166, wx: 104, wy: 98 },
      // 1: Deep Squat-Hinge & Plant Hands Flat on Floor at (136, 164)
      { hx: 86, hy: 136, spine: -0.38, ax: 96, ay: 166, wx: 136, wy: 164 },
      // 2: Kick Feet Back into Rigid Straight-Arm High Plank
      { hx: 92, hy: 138, spine: -0.42, ax: 35, ay: 164, wx: 136, wy: 164 },
      // 3: Hold Crisp High Plank Lockout (no push-up, zero hip sag)
      { hx: 92, hy: 138, spine: -0.42, ax: 35, ay: 164, wx: 136, wy: 164 },
      // 4: Elastic Hip-Pike Hop — Snap Feet Forward Under Hips while Hands Push Off Floor
      { hx: 86, hy: 128, spine: -0.45, ax: 94, ay: 164, wx: 136, wy: 162 },
      // 5: Stand Tall & Finish Rep
      { hx: 94, hy: 110, spine: -1.46, ax: 98, ay: 166, wx: 112, wy: 96 }
    ];
    if (isDevilPress) {
      const t = loopTime(timestamp, DEVIL_PRESS_MS);
      st = bodyAt(DEVIL_PRESS, t);
      const torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0);
      const { x: wx, y: wy } = handAt(DEVIL_PRESS, t, torso.shoulderX, torso.shoulderY);
      Object.assign(st, { wx, wy });
    } else {
      st = this.sampleKeyframes(KF, bNorm);
    }
  }

  frame.torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0);
  const { shoulderX, shoulderY } = frame.torso;

  const legBack = this.solveIK(st.hx - 2, st.hy, st.ax - 3, st.ay, L_THIGH, L_SHIN, -1);
  const legFront = this.solveIK(st.hx, st.hy, st.ax, st.ay, L_THIGH, L_SHIN, -1);
  const arm = this.solveIK(shoulderX, shoulderY, st.wx, st.wy, L_UPPER_ARM, L_FOREARM, 1);

  addLimb(
    'legB',
    'leg',
    st.hx - 2,
    st.hy,
    legBack.jx,
    legBack.jy,
    legBack.ex,
    legBack.ey,
    '#64748b',
    '#475569',
    5.4,
    'foot',
    1
  );
  addLimb(
    'legF',
    'leg',
    st.hx,
    st.hy,
    legFront.jx,
    legFront.jy,
    legFront.ex,
    legFront.ey,
    '#bef264',
    '#94a3b8',
    6,
    'foot',
    1
  );
  addLimb(
    'arm',
    'arm',
    shoulderX,
    shoulderY,
    arm.jx,
    arm.jy,
    arm.ex,
    arm.ey,
    '#38bdf8',
    '#38bdf8',
    5.5,
    'hand'
  );

  if (isDevilPress) {
    frame.props.push({ type: 'dumbbell_near', x: arm.ex, y: arm.ey, angle: dumbbellAngle(arm) });
  }
  return frame;
}

// ===========================================================================
// 20. TURKISH GET-UP (3/4 FRONT-ROTATING VIEW) & KB WINDMILL
// ===========================================================================
export function turkishGetup(ctx) {
  const { poseType, timestamp, wantLeft, frame, addLimb } = ctx;
  frame.view = 'front';
  frame.floorY = 170;
  const isDB = poseType === 'db_turkish_getup';
  const cycleMs = 5600;
  const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;

  frame.props.push({
    type: 'hud_badge',
    text: wantLeft ? 'LEFT ARM' : 'RIGHT ARM',
    second: wantLeft
  });

  const solveTguArm3D = (sx, sy, fx, fy, matFlatBlend) => {
    const ik = this.solveIK(sx, sy, fx, fy, L_UPPER_ARM, L_FOREARM, 1);
    if (matFlatBlend <= 0.001) return { ...ik, jz: 0 };
    const dx = fx - sx,
      dy = fy - sy;
    const dist = Math.hypot(dx, dy);
    if (dist < 2 || dist >= L_UPPER_ARM + L_FOREARM - 0.1) return { ...ik, jz: 0 };
    const d1_2d = (dist * dist + L_UPPER_ARM * L_UPPER_ARM - L_FOREARM * L_FOREARM) / (2 * dist);
    const ux = dx / dist,
      uy = dy / dist;
    const hMax = Math.sqrt(Math.max(0, L_UPPER_ARM * L_UPPER_ARM - d1_2d * d1_2d));
    const dirX = -uy,
      dirY = ux;
    const inPlaneH = (1 - matFlatBlend) * hMax;
    let jx = sx + d1_2d * ux + dirX * inPlaneH;
    let jy = sy + d1_2d * uy + dirY * inPlaneH;
    if (jy > 165 && Math.abs(dirY) > 0.05) {
      const hSafe = (165 - (sy + d1_2d * uy)) / dirY;
      const hClamped = Math.min(inPlaneH, hSafe);
      jx = sx + d1_2d * ux + dirX * hClamped;
      jy = sy + d1_2d * uy + dirY * hClamped;
    }
    const jz = Math.sqrt(
      Math.max(0, L_UPPER_ARM * L_UPPER_ARM - ((jx - sx) ** 2 + (jy - sy) ** 2))
    );
    return { jx, jy, jz, ex: fx, ey: fy };
  };

  const solveTguLeg = (hx, hy, ax, ay, kneeSide) => {
    let dx = ax - hx,
      dy = ay - hy;
    let dist = Math.hypot(dx, dy);
    const maxD = L_THIGH + L_SHIN - 0.1;
    if (dist > maxD) {
      dx = (dx / dist) * maxD;
      dy = (dy / dist) * maxD;
      dist = maxD;
    }
    if (dist < 2) {
      dx = 0;
      dy = 2;
      dist = 2;
    }
    const mx = hx + dx * 0.5,
      my = hy + dy * 0.5;
    const hMax = Math.sqrt(Math.max(0, L_THIGH * L_THIGH - dist * 0.5 * (dist * 0.5)));
    // Always the same side of the hip-to-ankle line, so the knee can't flip over
    // when the leg swings under the hip.
    const nx = dy / dist,
      ny = -dx / dist;
    let s = kneeSide * (hMax - 0.02);
    let jx = mx + nx * s,
      jy = my + ny * s;
    if (jy > 164 && Math.abs(ny) > 0.05) {
      const sClamp = (164 - my) / ny;
      s = Math.min(hMax - 0.02, Math.max(-hMax + 0.02, sClamp));
      jx = mx + nx * s;
      jy = my + ny * s;
    }
    const jz = Math.sqrt(Math.max(0, L_THIGH * L_THIGH - ((jx - hx) ** 2 + (jy - hy) ** 2)));
    return { jx, jy, jz, ex: hx + dx, ey: hy + dy };
  };

  // fSole: sole angle of the working foot. bToe: angle between the other foot and its shin.
  // footLen: visible length of both feet, shorter once the body faces the camera.
  const tguPts = [
    {
      hx: 100,
      hy: 158,
      spine: -3.04,
      shW: 9,
      hipW: 7,
      fx: 72,
      fy: 163,
      fAx: 154,
      fAy: 164,
      rUp: 0.05,
      bAx: 156,
      bAy: 164,
      lUp: 0.05,
      flat: 1.0,
      fSole: -1.4,
      bToe: -1.4,
      footLen: 1
    },
    {
      hx: 100,
      hy: 158,
      spine: -3.04,
      shW: 9,
      hipW: 7,
      fx: 72,
      fy: 163,
      fAx: 154,
      fAy: 164,
      rUp: 0.05,
      bAx: 156,
      bAy: 164,
      lUp: 0.05,
      flat: 1.0,
      fSole: -1.4,
      bToe: -1.4,
      footLen: 1
    },
    {
      hx: 98,
      hy: 157,
      spine: -2.76,
      shW: 11,
      hipW: 6,
      fx: 65,
      fy: 164,
      fAx: 138,
      fAy: 148,
      rUp: 0.65,
      bAx: 154,
      bAy: 164,
      lUp: 0.12,
      flat: 0.35,
      fSole: -0.5,
      bToe: -1.4,
      footLen: 1
    },
    {
      hx: 96,
      hy: 156,
      spine: -2.56,
      shW: 12,
      hipW: 6,
      fx: 62,
      fy: 164,
      fAx: 118,
      fAy: 165,
      rUp: 0.92,
      bAx: 150,
      bAy: 164,
      lUp: 0.25,
      flat: 0,
      fSole: 0,
      bToe: -1.35,
      footLen: 1
    },
    {
      hx: 96,
      hy: 154,
      spine: -2.22,
      shW: 12,
      hipW: 6,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.92,
      bAx: 148,
      bAy: 164,
      lUp: 0.25,
      flat: 0,
      fSole: 0,
      bToe: -1.3,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.62,
      shW: 12,
      hipW: 7,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 142,
      bAy: 154,
      lUp: 0.3,
      flat: 0,
      fSole: 0,
      bToe: -1.1,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.56,
      shW: 12,
      hipW: 7,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 105,
      bAy: 154,
      lUp: 0.4,
      flat: 0,
      fSole: 0,
      bToe: -0.5,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.55,
      shW: 12,
      hipW: 8,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 80,
      bAy: 163,
      lUp: 0.4,
      flat: 0,
      fSole: 0,
      bToe: -0.15,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.52,
      shW: 12,
      hipW: 8,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 70,
      bAy: 164,
      lUp: 0.78,
      flat: 0,
      fSole: 0,
      bToe: 0,
      footLen: 1
    },
    {
      hx: 100,
      hy: 132,
      spine: -1.57,
      shW: 14,
      hipW: 10,
      fx: 72,
      fy: 128,
      fAx: 116,
      fAy: 165,
      rUp: 0.82,
      bAx: 70,
      bAy: 164,
      lUp: 0.78,
      flat: 0,
      fSole: 0,
      bToe: 0,
      footLen: 1
    },
    {
      hx: 102,
      hy: 118,
      spine: -1.57,
      shW: 14,
      hipW: 10,
      fx: 80,
      fy: 114,
      fAx: 114,
      fAy: 166,
      rUp: 0.55,
      bAx: 82,
      bAy: 158,
      lUp: 0.05,
      flat: 0,
      fSole: 0,
      bToe: 0.5,
      footLen: 0.8
    },
    {
      hx: 100,
      hy: 104,
      spine: -1.57,
      shW: 14,
      hipW: 10,
      fx: 82,
      fy: 105,
      fAx: 112,
      fAy: 166,
      rUp: 0.1,
      bAx: 88,
      bAy: 166,
      lUp: -0.1,
      flat: 0,
      fSole: 0,
      bToe: 1.57,
      footLen: 0.6
    },
    {
      hx: 100,
      hy: 104,
      spine: -1.57,
      shW: 14,
      hipW: 10,
      fx: 82,
      fy: 105,
      fAx: 112,
      fAy: 166,
      rUp: 0.1,
      bAx: 88,
      bAy: 166,
      lUp: -0.1,
      flat: 0,
      fSole: 0,
      bToe: 1.57,
      footLen: 0.6
    },
    {
      hx: 102,
      hy: 118,
      spine: -1.57,
      shW: 14,
      hipW: 10,
      fx: 80,
      fy: 114,
      fAx: 114,
      fAy: 166,
      rUp: 0.55,
      bAx: 82,
      bAy: 158,
      lUp: 0.05,
      flat: 0,
      fSole: 0,
      bToe: 0.5,
      footLen: 0.8
    },
    {
      hx: 100,
      hy: 132,
      spine: -1.57,
      shW: 14,
      hipW: 10,
      fx: 72,
      fy: 128,
      fAx: 116,
      fAy: 165,
      rUp: 0.82,
      bAx: 70,
      bAy: 164,
      lUp: 0.78,
      flat: 0,
      fSole: 0,
      bToe: 0,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.52,
      shW: 12,
      hipW: 8,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 70,
      bAy: 164,
      lUp: 0.78,
      flat: 0,
      fSole: 0,
      bToe: 0,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.55,
      shW: 12,
      hipW: 8,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 80,
      bAy: 163,
      lUp: 0.4,
      flat: 0,
      fSole: 0,
      bToe: -0.15,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.56,
      shW: 12,
      hipW: 7,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 105,
      bAy: 154,
      lUp: 0.4,
      flat: 0,
      fSole: 0,
      bToe: -0.5,
      footLen: 1
    },
    {
      hx: 98,
      hy: 136,
      spine: -2.62,
      shW: 12,
      hipW: 7,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.85,
      bAx: 142,
      bAy: 154,
      lUp: 0.3,
      flat: 0,
      fSole: 0,
      bToe: -1.1,
      footLen: 1
    },
    {
      hx: 96,
      hy: 154,
      spine: -2.22,
      shW: 12,
      hipW: 6,
      fx: 44,
      fy: 165,
      fAx: 118,
      fAy: 165,
      rUp: 0.92,
      bAx: 148,
      bAy: 164,
      lUp: 0.25,
      flat: 0,
      fSole: 0,
      bToe: -1.3,
      footLen: 1
    },
    {
      hx: 96,
      hy: 156,
      spine: -2.56,
      shW: 12,
      hipW: 6,
      fx: 62,
      fy: 164,
      fAx: 118,
      fAy: 165,
      rUp: 0.92,
      bAx: 150,
      bAy: 164,
      lUp: 0.25,
      flat: 0,
      fSole: 0,
      bToe: -1.35,
      footLen: 1
    },
    {
      hx: 98,
      hy: 157,
      spine: -2.76,
      shW: 11,
      hipW: 6,
      fx: 65,
      fy: 164,
      fAx: 138,
      fAy: 148,
      rUp: 0.65,
      bAx: 154,
      bAy: 164,
      lUp: 0.12,
      flat: 0.35,
      fSole: -0.5,
      bToe: -1.4,
      footLen: 1
    },
    {
      hx: 100,
      hy: 158,
      spine: -3.04,
      shW: 9,
      hipW: 7,
      fx: 72,
      fy: 163,
      fAx: 154,
      fAy: 164,
      rUp: 0.05,
      bAx: 156,
      bAy: 164,
      lUp: 0.05,
      flat: 1.0,
      fSole: -1.4,
      bToe: -1.4,
      footLen: 1
    },
    {
      hx: 100,
      hy: 158,
      spine: -3.04,
      shW: 9,
      hipW: 7,
      fx: 72,
      fy: 163,
      fAx: 154,
      fAy: 164,
      rUp: 0.05,
      bAx: 156,
      bAy: 164,
      lUp: 0.05,
      flat: 1.0,
      fSole: -1.4,
      bToe: -1.4,
      footLen: 1
    }
  ];
  const spTgu = this.sampleSpline(tguPts, uNorm);
  const st = {
    ...spTgu,
    flat: this.clamp(spTgu.flat, 0, 1),
    rUp: this.clamp(spTgu.rUp, -0.99, 0.99),
    lUp: this.clamp(spTgu.lUp, -0.99, 0.99),
    fx: spTgu.fx,
    fy: Math.min(166, spTgu.fy),
    fAy: Math.min(166, spTgu.fAy),
    bAy: Math.min(166, spTgu.bAy)
  };
  const midSX = st.hx + Math.cos(st.spine) * L_TORSO;
  const midSY = st.hy + Math.sin(st.spine) * L_TORSO;
  const px = -Math.sin(st.spine),
    py = Math.cos(st.spine);
  const mirX = (x) => (wantLeft ? x : 200 - x);

  const shOX = this.lerp(st.shW * px, 9, st.flat);
  const shOY = this.lerp(st.shW * py, -2, st.flat);
  const hipOX = this.lerp(st.hipW * px, 7, st.flat);
  const hipOY = this.lerp(st.hipW * py, -1.5, st.flat);
  const lsxRaw = midSX - shOX,
    lsyRaw = midSY - shOY;
  const rsxRaw = midSX + shOX,
    rsyRaw = midSY + shOY;
  const lhxRaw = st.hx - hipOX,
    lhyRaw = st.hy - hipOY;
  const rhxRaw = st.hx + hipOX,
    rhyRaw = st.hy + hipOY;
  const headAng = this.lerp(st.spine + 0.35, -1.57, this.clamp((st.spine + 2.55) / 0.98, 0, 1));
  const headXRaw = midSX + Math.cos(headAng) * L_NECK;
  const headYRaw = midSY + Math.sin(headAng) * L_NECK;

  const freeArmRaw = solveTguArm3D(lsxRaw, lsyRaw, st.fx, st.fy, st.flat * 0.85);
  const workArmRaw = this.solveFK(rsxRaw, rsyRaw, -1.57, -1.57, L_UPPER_ARM, L_FOREARM);
  const backLegRaw = solveTguLeg(lhxRaw, lhyRaw, st.bAx, st.bAy, st.lUp);
  const frontLegRaw = solveTguLeg(rhxRaw, rhyRaw, st.fAx, st.fAy, st.rUp);

  frame.frontTorso = !wantLeft
    ? {
        leftShoulderX: mirX(rsxRaw),
        rightShoulderX: mirX(lsxRaw),
        leftShoulderY: rsyRaw,
        rightShoulderY: lsyRaw,
        leftHipX: mirX(rhxRaw),
        rightHipX: mirX(lhxRaw),
        leftHipY: rhyRaw,
        rightHipY: lhyRaw,
        headX: mirX(headXRaw),
        headY: headYRaw
      }
    : {
        leftShoulderX: lsxRaw,
        rightShoulderX: rsxRaw,
        leftShoulderY: lsyRaw,
        rightShoulderY: rsyRaw,
        leftHipX: lhxRaw,
        rightHipX: rhxRaw,
        leftHipY: lhyRaw,
        rightHipY: rhyRaw,
        headX: headXRaw,
        headY: headYRaw
      };

  const freeNameLeg = wantLeft ? 'legL' : 'legR';
  const workNameLeg = wantLeft ? 'legR' : 'legL';
  const freeNameArm = wantLeft ? 'armL' : 'armR';
  const workNameArm = wantLeft ? 'armR' : 'armL';

  const mirAngle = (a) => (wantLeft ? a : Math.PI - a);
  const freeShin = Math.atan2(backLegRaw.ey - backLegRaw.jy, backLegRaw.ex - backLegRaw.jx);

  const workLegZ = st.rUp < 0.35 ? -1 : 1;
  addLimb(
    workNameArm,
    'arm',
    mirX(rsxRaw),
    rsyRaw,
    mirX(workArmRaw.jx),
    workArmRaw.jy,
    mirX(workArmRaw.ex),
    workArmRaw.ey,
    '#38bdf8',
    '#38bdf8',
    5.4,
    'hand'
  );
  addLimb(
    workNameLeg,
    'leg',
    mirX(rhxRaw),
    rhyRaw,
    mirX(frontLegRaw.jx),
    frontLegRaw.jy,
    mirX(frontLegRaw.ex),
    frontLegRaw.ey,
    '#bef264',
    '#94a3b8',
    5.8,
    'foot',
    st.footLen,
    null,
    0,
    frontLegRaw.jz,
    0,
    workLegZ,
    mirAngle(st.fSole)
  );
  addLimb(
    freeNameLeg,
    'leg',
    mirX(lhxRaw),
    lhyRaw,
    mirX(backLegRaw.jx),
    backLegRaw.jy,
    mirX(backLegRaw.ex),
    backLegRaw.ey,
    '#bef264',
    '#94a3b8',
    5.6,
    'foot',
    st.footLen,
    null,
    0,
    backLegRaw.jz,
    0,
    0,
    mirAngle(freeShin + st.bToe)
  );
  addLimb(
    freeNameArm,
    'arm',
    mirX(lsxRaw),
    lsyRaw,
    mirX(freeArmRaw.jx),
    freeArmRaw.jy,
    mirX(freeArmRaw.ex),
    freeArmRaw.ey,
    '#38bdf8',
    '#38bdf8',
    5.1,
    'hand',
    1,
    null,
    0,
    freeArmRaw.jz,
    0
  );

  const loadX = mirX(workArmRaw.ex);
  frame.props.push(
    isDB
      ? { type: 'dumbbell_near', x: loadX, y: workArmRaw.ey }
      : { type: 'kettlebell', x: loadX + (wantLeft ? -5 : 5), y: workArmRaw.ey + 7.2, r: 7.2 }
  );
  return frame;
}

// ===========================================================================
// 22. MEDICINE BALL CLEANS & BALL SLAMS (SIDE VIEW)
// ===========================================================================
export function medBall(ctx) {
  const { poseType, timestamp, normT, frame, addLimb } = ctx;
  frame.floorY = 170;
  const ankleX = 92,
    ankleY = 166;
  if (poseType === 'med_ball_clean') {
    const cycleMs = 2600;
    const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;
    const spPt = (hx, hy, ay, spine, ua, fa) => ({
      hx,
      hy,
      ay,
      spine,
      ua,
      fx: Math.cos(fa),
      fy: Math.sin(fa)
    });
    const pts = [
      // Deadlift setup -> first pull -> explosive hip snap + lean back -> ball arcs high cleanly to chest peak while hips sit into deep squat -> stand tall + pause -> lower
      spPt(61, 130, 166, -0.44, 1.7, 1.66),
      spPt(74, 118, 166, -0.78, 1.72, 1.6),
      spPt(86, 108, 166, -1.18, 1.74, 1.52),
      spPt(97, 98, 161, -1.68, 2.05, 0.95),
      spPt(84, 118, 164, -1.52, 2.02, -0.82),
      spPt(71, 136, 166, -1.36, 1.74, -0.68),
      spPt(64, 146, 166, -1.24, 1.56, -0.66),
      spPt(78, 124, 166, -1.4, 1.66, -0.78),
      spPt(94, 104, 166, -1.55, 1.68, -0.92),
      spPt(94, 104, 166, -1.55, 1.68, -0.92),
      spPt(94, 104, 166, -1.55, 1.68, -0.92),
      spPt(89, 108, 166, -1.42, 1.64, 0.42),
      spPt(78, 117, 166, -0.96, 1.68, 1.38),
      spPt(66, 125, 166, -0.56, 1.7, 1.6),
      spPt(61, 130, 166, -0.44, 1.7, 1.66)
    ];
    const sp = this.sampleSpline(pts, uNorm);
    const fa = Math.atan2(sp.fy, sp.fx);
    const curAnkleY = Math.min(ankleY, sp.ay);
    frame.torso = this.torsoFromHip(sp.hx, sp.hy, sp.spine, 1, 0.08);
    const { shoulderX, shoulderY } = frame.torso;
    const legBack = this.solveIK(sp.hx - 3, sp.hy, ankleX - 3, curAnkleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(sp.hx, sp.hy, ankleX, curAnkleY, L_THIGH, L_SHIN, -1);
    const arm = this.solveFK(shoulderX, shoulderY, sp.ua, fa, L_UPPER_ARM, L_FOREARM);
    addLimb(
      'legB',
      'leg',
      sp.hx - 3,
      sp.hy,
      legBack.jx,
      legBack.jy,
      legBack.ex,
      legBack.ey,
      '#64748b',
      '#475569',
      5.4,
      'foot',
      1
    );
    addLimb(
      'legF',
      'leg',
      sp.hx,
      sp.hy,
      legFront.jx,
      legFront.jy,
      legFront.ex,
      legFront.ey,
      '#bef264',
      '#94a3b8',
      6,
      'foot',
      1
    );
    addLimb(
      'arm',
      'arm',
      shoulderX,
      shoulderY,
      arm.jx,
      arm.jy,
      arm.ex,
      arm.ey,
      '#38bdf8',
      '#38bdf8',
      5.4,
      'hand'
    );
    frame.props.push({
      type: 'med_ball',
      x: arm.ex + Math.cos(fa) * 3,
      y: arm.ey + Math.sin(fa) * 3,
      r: 8,
      angle: fa
    });
    return frame;
  }

  // Drawn lower than the clean so the ball stays in view overhead.
  const drop = 10;
  frame.floorY = 170 + drop;

  // Med Ball Slam: fast bent-arm lift overhead -> explosive violent slam down with slightly bent anatomical elbows -> floor bounce & catch
  const slamPts = [
    { hx: 63, hy: 132, ay: 166, spine: -0.48, ua: 1.62, fa: 1.54 }, // 0: Floor pickup
    { hx: 75, hy: 120, ay: 166, spine: -0.92, ua: 1.58, fa: 0.32 }, // 1: Bend arms past abdomen
    { hx: 88, hy: 108, ay: 165, spine: -1.36, ua: 0.65, fa: -0.98 }, // 2: Elbows bent past chest/chin
    { hx: 95, hy: 100, ay: 162, spine: -1.56, ua: -0.75, fa: -1.45 }, // 3: Press overhead
    { hx: 96, hy: 98, ay: 160, spine: -1.66, ua: -1.68, fa: -1.6 }, // 4: Full tall lat load overhead
    { hx: 86, hy: 112, ay: 165, spine: -1.16, ua: 0.42, fa: -0.28 }, // 5: Violent downward whip with bent elbows (fa < ua)
    { hx: 72, hy: 124, ay: 166, spine: -0.78, ua: 1.42, fa: 0.76 }, // 6: Bent-arm slam release & follow-through
    { hx: 66, hy: 130, ay: 166, spine: -0.58, ua: 1.56, fa: 1.28 }, // 7: Track bounce
    { hx: 63, hy: 132, ay: 166, spine: -0.48, ua: 1.62, fa: 1.54 }, // 8: Catch at floor
    { hx: 63, hy: 132, ay: 166, spine: -0.48, ua: 1.62, fa: 1.54 } // 9: Hold floor
  ];
  // Fast lift up (0 -> 0.34) + explosive downward whip (0.34 -> 0.44) + bounce/catch/pause (0.44 -> 1.00)
  const evalSlamArm = (tVal) => {
    let sp = tVal;
    if (tVal <= 0.34) sp = (tVal / 0.34) * 0.4;
    else if (tVal <= 0.44) sp = 0.4 + ((tVal - 0.34) / 0.1) * 0.2;
    else sp = 0.6 + ((tVal - 0.44) / 0.56) * 0.4;
    const s = this.sampleSpline(slamPts, sp);
    s.hy += drop;
    s.ay += drop;
    const t = this.torsoFromHip(s.hx, s.hy, s.spine, 1, 0.08);
    const a = this.solveFK(t.shoulderX, t.shoulderY, s.ua, s.fa, L_UPPER_ARM, L_FOREARM);
    return { st: s, torso: t, arm: a };
  };
  const cur = evalSlamArm(normT);
  const { st, arm } = cur;
  frame.torso = cur.torso;
  const curAnkleY = Math.min(ankleY + drop, st.ay);
  const legBack = this.solveIK(st.hx - 3, st.hy, ankleX - 3, curAnkleY, L_THIGH, L_SHIN, -1);
  const legFront = this.solveIK(st.hx, st.hy, ankleX, curAnkleY, L_THIGH, L_SHIN, -1);
  addLimb(
    'legB',
    'leg',
    st.hx - 3,
    st.hy,
    legBack.jx,
    legBack.jy,
    legBack.ex,
    legBack.ey,
    '#64748b',
    '#475569',
    5.4,
    'foot',
    1
  );
  addLimb(
    'legF',
    'leg',
    st.hx,
    st.hy,
    legFront.jx,
    legFront.jy,
    legFront.ex,
    legFront.ey,
    '#bef264',
    '#94a3b8',
    6,
    'foot',
    1
  );
  addLimb(
    'arm',
    'arm',
    cur.torso.shoulderX,
    cur.torso.shoulderY,
    arm.jx,
    arm.jy,
    arm.ex,
    arm.ey,
    '#38bdf8',
    '#38bdf8',
    5.4,
    'hand'
  );

  const tRel = 0.43,
    tImp = 0.49,
    tCat = 0.72;
  let ballX = arm.ex + Math.cos(st.fa) * 3;
  let ballY = arm.ey + Math.sin(st.fa) * 3;
  let ballAngle = st.fa;
  if (normT > tRel && normT < tCat) {
    const rel = evalSlamArm(tRel);
    const cat = evalSlamArm(tCat);
    const relX = rel.arm.ex + Math.cos(rel.st.fa) * 3;
    const relY = rel.arm.ey + Math.sin(rel.st.fa) * 3;
    const catX = cat.arm.ex + Math.cos(cat.st.fa) * 3;
    const catY = cat.arm.ey + Math.sin(cat.st.fa) * 3;
    const impX = this.lerp(relX, catX, 0.75);
    const impY = 162 + drop;
    if (normT <= tImp) {
      const u = (normT - tRel) / (tImp - tRel);
      ballX = this.lerp(relX, impX, u);
      ballY = this.lerp(relY, impY, 0.7 * u + 0.3 * u * u);
    } else {
      const u = (normT - tImp) / (tCat - tImp);
      ballX = this.lerp(impX, catX, u);
      ballY = this.lerp(impY, catY, u) - 15 * 4 * u * (1 - u);
    }
    ballAngle = this.lerp(rel.st.fa, cat.st.fa, (normT - tRel) / (tCat - tRel));
  }
  frame.props.push({ type: 'med_ball', x: ballX, y: ballY, r: 8, angle: ballAngle });
  return frame;
}

export function barFacingBurpee(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.floorY = 170;
  frame.scale = 0.65;
  frame.originX = 100;
  frame.originY = 170;
  frame.props.push({ type: 'floor_barbell', x: 100, y: 160, r: 10 });
  const { isRep2, u, turn } = repWithTurn(timestamp, 2350);
  const stepLift = turnStepLift(turn);

  let hx,
    hy,
    spine,
    ax,
    ay,
    wx,
    wy,
    neck = 0;
  if (u < 0.105) {
    // Phase 1: Squat-Hinge & Plant Hands Flat on Floor behind barbell
    const s = this.smoothstep(u / 0.105);
    hx = this.lerp(56, 42, s);
    hy = this.lerp(103, 136, s);
    spine = this.lerp(-1.55, -0.38, s);
    ax = 56;
    ay = 166;
    wx = this.lerp(62, 60, s);
    wy = this.lerp(146, 165, s);
  } else if (u < 0.255) {
    // Phase 2: Sprawl Feet Back into High Plank
    const s = this.smoothstep((u - 0.105) / 0.15);
    hx = this.lerp(42, 18, s);
    hy = this.lerp(136, 138, s) - 2 * Math.sin(s * Math.PI);
    spine = this.lerp(-0.38, -0.42, s);
    ax = this.lerp(56, -42, s);
    ay = this.lerp(166, 165, s) - 5 * Math.sin(s * Math.PI);
    wx = 60;
    wy = 165;
  } else if (u < 0.345) {
    // Phase 3: Lower Chest, Hips & Thighs to Deck Hover (leaving a tiny bit of space to floor; head clears plate [90..110])
    const s = this.smoothstep((u - 0.255) / 0.09);
    hx = 18;
    hy = this.lerp(138, 159, s);
    spine = this.lerp(-0.42, -0.04, s);
    ax = this.lerp(-42, -46, s);
    ay = 165;
    wx = 60;
    wy = 165;
    neck = this.lerp(0, -0.18, s);
  } else if (u < 0.405) {
    // Phase 4: Brief Short Pause Near Floor at Bottom of Burpee
    hx = 18;
    hy = 159;
    spine = -0.04;
    ax = -46;
    ay = 165;
    wx = 60;
    wy = 165;
    neck = -0.18;
  } else if (u < 0.5) {
    // Phase 5: Lever / Seal-Peel Chest Up While Keeping Hips & Legs Low
    const s = this.smoothstep((u - 0.405) / 0.095);
    hx = 18;
    hy = this.lerp(159, 158, s);
    spine = this.lerp(-0.04, -0.78, s);
    ax = -46;
    ay = 165;
    wx = 60;
    wy = 165;
    neck = this.lerp(-0.18, 0, s);
  } else if (u < 0.655) {
    // Phase 6: Lever Hips High Off Deck First, Then Snap Feet Under Into Loaded Squat
    const t = (u - 0.5) / 0.155;
    const s = this.smoothstep(t);
    const footT = this.smoothstep(Math.pow(t, 1.25));
    hx = this.lerp(18, 52, s);
    hy = this.lerp(158, 132, s) - 24 * Math.sin(Math.PI * Math.pow(t, 0.65));
    spine = this.lerp(-0.78, -0.84, s) + 0.38 * Math.sin(Math.PI * Math.pow(t, 0.75));
    ax = this.lerp(-46, 62, footT);
    ay = this.lerp(165, 166, t) - 9 * Math.sin(t * Math.PI);
    wx = this.lerp(60, 70, s);
    wy = t < 0.25 ? 165 : this.lerp(165, 140, this.smoothstep((t - 0.25) / 0.75));
  } else if (u < 0.72) {
    // Phase 7: Explosive Triple-Extension Push-Off on Floor
    const w = (u - 0.655) / 0.065;
    const e = w * w;
    hx = this.lerp(52, 68, e);
    hy = this.lerp(132, 98, e);
    spine = this.lerp(-0.84, -1.24, e);
    ax = this.lerp(62, 66, e);
    ay = this.lerp(166, 158, e);
    const sx = hx + Math.cos(spine) * L_TORSO;
    const sy = hy + Math.sin(spine) * L_TORSO;
    wx = this.lerp(70, sx + 16, e);
    wy = this.lerp(140, sy + 14, e);
  } else if (u < 0.885) {
    // Phase 8: Smooth Newtonian Parabolic Two-Foot Jump Over Barbell
    const f = (u - 0.72) / 0.165;
    hx = this.lerp(68, 140, f);
    hy = this.lerp(98, 114, f) - 4 * 28 * f * (1 - f);
    spine = this.lerp(-1.24, -1.2, f);
    ax = this.lerp(66, 144, f);
    ay = this.lerp(158, 166, f) - 4 * 44 * f * (1 - f);
    const sx = hx + Math.cos(spine) * L_TORSO;
    const sy = hy + Math.sin(spine) * L_TORSO;
    wx = sx + 16;
    wy = sy + 14 - 16 * Math.sin(Math.PI * f);
  } else if (u < 0.965) {
    // Phase 9: Soft Landing Absorption -> Rebound to Stand
    const d = (u - 0.885) / 0.08;
    if (d < 0.35) {
      const s = this.smoothstep(d / 0.35);
      hx = this.lerp(140, 142, s);
      hy = this.lerp(114, 122, s);
      spine = this.lerp(-1.2, -1.28, s);
      ax = 144;
      ay = 166;
      const sx = hx + Math.cos(spine) * L_TORSO;
      const sy = hy + Math.sin(spine) * L_TORSO;
      wx = sx + 16;
      wy = sy + this.lerp(14, 34, s);
    } else {
      const s = this.smoothstep((d - 0.35) / 0.65);
      hx = this.lerp(142, 144, s);
      hy = this.lerp(122, 103, s);
      spine = this.lerp(-1.28, -1.55, s);
      ax = 144;
      ay = 166;
      const sx0 = 142 + Math.cos(-1.28) * L_TORSO;
      const sy0 = 122 + Math.sin(-1.28) * L_TORSO;
      wx = this.lerp(sx0 + 16, 150, s);
      wy = this.lerp(sy0 + 34, 146, s);
    }
  } else {
    hx = 144;
    hy = 103;
    spine = -1.55;
    ax = 144;
    ay = 166;
    wx = 150;
    wy = 146;
  }

  const fd = isRep2 ? -1 : 1;
  if (isRep2) {
    hx = 200 - hx;
    ax = 200 - ax;
    wx = 200 - wx;
    spine = -Math.PI - spine;
  }
  frame.torso = this.torsoFromHip(hx, hy, spine, fd, neck * fd);
  const { shoulderX, shoulderY } = frame.torso;

  const kneeBend = fd > 0 ? -1 : 1;
  const elbowBend = fd > 0 ? 1 : -1;
  const legBack = this.solveIK(
    hx - 2 * fd,
    hy,
    ax - 2 * fd,
    ay - stepLift.back,
    L_THIGH,
    L_SHIN,
    kneeBend
  );
  const legFront = this.solveIK(hx, hy, ax, ay - stepLift.front, L_THIGH, L_SHIN, kneeBend);
  const arm = this.solveIK(shoulderX, shoulderY, wx, wy, L_UPPER_ARM, L_FOREARM, elbowBend);

  addLimb(
    'legB',
    'leg',
    hx - 2 * fd,
    hy,
    legBack.jx,
    legBack.jy,
    legBack.ex,
    legBack.ey,
    '#64748b',
    '#475569',
    5.4,
    'foot',
    fd
  );
  addLimb(
    'legF',
    'leg',
    hx,
    hy,
    legFront.jx,
    legFront.jy,
    legFront.ex,
    legFront.ey,
    '#bef264',
    '#94a3b8',
    6,
    'foot',
    fd
  );
  addLimb(
    'arm',
    'arm',
    shoulderX,
    shoulderY,
    arm.jx,
    arm.jy,
    arm.ex,
    arm.ey,
    '#38bdf8',
    '#38bdf8',
    5.4,
    'hand'
  );
  turnInPlace(frame, ax, turn);
  return frame;
}

export function wallWalk(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.floorY = 170;
  frame.props.push({ type: 'wall', x: 168, y1: 12, y2: 170 });
  const cycleMs = 5200;
  const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;

  // Alternating discrete steps so planted hand/foot never skate on floor or wall
  const evalSteps = (pNorm, numSteps) => {
    const s = this.clamp(pNorm, 0, 1) * numSteps;
    const k = Math.min(numSteps - 1, Math.floor(s));
    const u = s - k;
    const evenCount = Math.ceil(numSteps / 2);
    const oddCount = Math.floor(numSteps / 2);
    const stepIdxA = Math.floor(k / 2);
    const stepIdxB = Math.floor((k - 1) / 2);
    let progA,
      progB,
      swingA = 0,
      swingB = 0;
    if (k % 2 === 0) {
      progA = (stepIdxA + this.smoothstep(u)) / evenCount;
      progB = Math.max(0, Math.floor((k + 1) / 2)) / oddCount;
      swingA = Math.sin(Math.PI * u);
    } else {
      progA = (stepIdxA + 1) / evenCount;
      progB = (stepIdxB + this.smoothstep(u)) / oddCount;
      swingB = Math.sin(Math.PI * u);
    }
    return { progA, progB, swingA, swingB };
  };

  let shoulderX, shoulderY, spine, handFX, handFY, handBX, handBY, footFX, footFY, footBX, footBY;
  if (uNorm < 0.08) {
    // Phase 1: Start in solid straight-arm plank with toes cleanly above floor at wall base
    const alpha = 0.34,
      bodyLen = 106.5;
    shoulderY = 121.0;
    shoulderX = 157 - Math.cos(alpha) * bodyLen;
    spine = alpha + Math.PI;
    footFX = footBX = 157;
    footFY = footBY = shoulderY + Math.sin(alpha) * bodyLen;
    handFX = handBX = shoulderX;
    handFY = handBY = 166;
  } else if (uNorm < 0.45) {
    // Phase 2: Real 10-step alternating climb up the wall (chest facing right wall)
    const c = (uNorm - 0.08) / 0.37;
    const stp = evalSteps(c, 10);
    const alphaA = this.lerp(0.34, -1.43, stp.progA);
    const alphaB = this.lerp(0.34, -1.43, stp.progB);
    const avgAlpha = (alphaA + alphaB) * 0.5;
    const bodyLen = 106.5;
    shoulderY = 121.0;
    shoulderX = 157 - Math.cos(avgAlpha) * bodyLen;
    spine = avgAlpha + Math.PI;

    handFX = 157 - Math.cos(alphaA) * bodyLen;
    handBX = 157 - Math.cos(alphaB) * bodyLen;
    handFY = 166 - stp.swingA * 5;
    handBY = 166 - stp.swingB * 5;

    footFX = 157 - stp.swingB * 4;
    footBX = 157 - stp.swingA * 4;
    footFY = shoulderY + Math.sin(alphaB) * bodyLen;
    footBY = shoulderY + Math.sin(alphaA) * bodyLen;
  } else if (uNorm < 0.55) {
    // Phase 3: Chest-to-wall handstand hold
    const alpha = -1.43,
      bodyLen = 106.5;
    shoulderY = 121.0;
    shoulderX = 157 - Math.cos(alpha) * bodyLen;
    spine = alpha + Math.PI;
    handFX = handBX = shoulderX;
    handFY = handBY = 166;
    footFX = footBX = 157;
    footFY = shoulderY + Math.sin(alpha) * bodyLen;
    footBY = footFY;
  } else if (uNorm < 0.92) {
    // Phase 4: Real 10-step alternating descent back down the wall to plank
    const c = 1 - (uNorm - 0.55) / 0.37;
    const stp = evalSteps(c, 10);
    const alphaA = this.lerp(0.34, -1.43, stp.progA);
    const alphaB = this.lerp(0.34, -1.43, stp.progB);
    const avgAlpha = (alphaA + alphaB) * 0.5;
    const bodyLen = 106.5;
    shoulderY = 121.0;
    shoulderX = 157 - Math.cos(avgAlpha) * bodyLen;
    spine = avgAlpha + Math.PI;

    handFX = 157 - Math.cos(alphaA) * bodyLen;
    handBX = 157 - Math.cos(alphaB) * bodyLen;
    handFY = 166 - stp.swingA * 5;
    handBY = 166 - stp.swingB * 5;

    footFX = 157 - stp.swingB * 4;
    footBX = 157 - stp.swingA * 4;
    footFY = shoulderY + Math.sin(alphaB) * bodyLen;
    footBY = shoulderY + Math.sin(alphaA) * bodyLen;
  } else {
    // Phase 5: Finish cleanly in straight-arm plank at wall base
    const alpha = 0.34,
      bodyLen = 106.5;
    shoulderY = 121.0;
    shoulderX = 157 - Math.cos(alpha) * bodyLen;
    spine = alpha + Math.PI;
    footFX = footBX = 157;
    footFY = footBY = shoulderY + Math.sin(alpha) * bodyLen;
    handFX = handBX = shoulderX;
    handFY = handBY = 166;
  }

  frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spine, -1, 0.04);
  const { hipX, hipY } = frame.torso;

  const legBack = this.solveIK(hipX - 2, hipY, footBX, footBY, L_THIGH, L_SHIN, 1);
  const legFront = this.solveIK(hipX, hipY, footFX, footFY, L_THIGH, L_SHIN, 1);
  const armBack = this.solveIK(
    shoulderX - 2,
    shoulderY,
    handBX,
    handBY,
    L_UPPER_ARM,
    L_FOREARM,
    -1
  );
  const armFront = this.solveIK(shoulderX, shoulderY, handFX, handFY, L_UPPER_ARM, L_FOREARM, -1);

  addLimb(
    'armB',
    'arm',
    shoulderX - 2,
    shoulderY,
    armBack.jx,
    armBack.jy,
    armBack.ex,
    armBack.ey,
    '#64748b',
    '#475569',
    4.8,
    'hand'
  );
  addLimb(
    'legB',
    'leg',
    hipX - 2,
    hipY,
    legBack.jx,
    legBack.jy,
    legBack.ex,
    legBack.ey,
    '#64748b',
    '#475569',
    5.4,
    'foot',
    -1,
    200
  );
  addLimb(
    'legF',
    'leg',
    hipX,
    hipY,
    legFront.jx,
    legFront.jy,
    legFront.ex,
    legFront.ey,
    '#bef264',
    '#94a3b8',
    6,
    'foot',
    -1,
    200
  );
  addLimb(
    'armF',
    'arm',
    shoulderX,
    shoulderY,
    armFront.jx,
    armFront.jy,
    armFront.ex,
    armFront.ey,
    '#38bdf8',
    '#38bdf8',
    5.4,
    'hand'
  );
  return frame;
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const MISC_POSES = {
  burpee_6stage: burpee,
  devil_press: burpee,
  man_maker: burpee,
  athletic_up_down: burpee,
  kb_turkish_getup: turkishGetup,
  db_turkish_getup: turkishGetup,
  med_ball_clean: medBall,
  med_ball_slam: medBall,
  bar_facing_burpee: barFacingBurpee,
  wall_walk: wallWalk
};
