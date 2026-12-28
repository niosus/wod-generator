/**
 * Pose handlers: pull.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM } from '../constants.js';
import { breathWave, cyc, track } from './limbs.js';

// ===========================================================================
// 1. BAR & RING PULLING / MUSCLE-UP EXERCISES
//    - pullup_front: Front-view high bar (barY=24, floorY=196) so athlete starts
//      in a full straight-arm, straight-leg dead hang well above the floor.
//    - muscle_up_front & ring_muscle_up_front: Side-view with vertical camera
//      tracking so athlete starts in a full dead hang above the floor, performs
//      an authentic kip & hip-to-bar pull, and transitions shoulders forward
//      over the bar/rings with elbows bending strictly backward (never crossing!).
// ===========================================================================
export function barPull(ctx) {
  const { poseType, timestamp, p, frame, addLimb } = ctx;
  frame.view = 'front';
  const isChestToBar = poseType === 'chest_to_bar_front';
  const isChinUp = poseType === 'chin_up_front';
  const isPassiveHang = poseType === 'bar_hang';
  const isActiveHang = poseType === 'active_bar_hang';
  const isBarHang = isPassiveHang || isActiveHang;
  // Pull-ups and chin-ups hang from a slightly lower bar so the head stays in view above it.
  const drop = isBarHang || isChestToBar ? 0 : 8;
  const barY = isChestToBar ? 38 : 16 + drop;
  frame.floorY = isChestToBar ? 199 : drop ? 196 : 192;
  if (isChestToBar) {
    // The longest way from hang to top: drawn a little smaller to fit
    frame.scale = 0.96;
    frame.originX = 100;
    frame.originY = 2;
  }
  frame.props.push({ type: 'rig_uprights', barY, floorY: frame.floorY });

  // Bar hangs: straight arms from a grip just outside the shoulders. A passive hang sways a
  // little from the grip. In an active hang the shoulder blades keep pulling the body up
  // between the arms.
  const sway = isPassiveHang ? 0.022 * breathWave(timestamp) : 0;
  const pullUp = isActiveHang ? 1.1 * breathWave(timestamp) : 0;
  const L_ARM = L_UPPER_ARM + L_FOREARM;
  const gripX = isActiveHang ? 26 : 22; // from the middle of the bar
  const shoulderX = isActiveHang ? 14 : 16;
  const armSplay = Math.asin((gripX - shoulderX) / L_ARM);
  // Vertical range: from a full hang on straight arms; pull/chin clears chin; chest-to-bar pulls sternum clearly to bar (shoulders high above bar)
  const shoulderY = isBarHang
    ? barY + L_ARM * Math.cos(armSplay)
    : isChestToBar
      ? this.lerp(86.1, 24, p)
      : this.lerp(isChinUp ? 64.45 : 64.1, 20, p) + drop;
  const hipY = shoulderY + L_TORSO - pullUp;
  const swing = (x, y) => [
    100 + (x - 100) * Math.cos(sway) - (y - barY) * Math.sin(sway),
    barY + (x - 100) * Math.sin(sway) + (y - barY) * Math.cos(sway)
  ];
  const [leftHipX, leftHipY] = swing(91, hipY);
  const [rightHipX, rightHipY] = swing(109, hipY);

  if (isBarHang) {
    const straightArm = (handX, angle) => {
      const down = Math.PI / 2 + angle + sway;
      const { jx, jy, ex, ey } = this.solveFK(handX, barY, down, down, L_FOREARM, L_UPPER_ARM);
      return { shoulderX: ex, shoulderY: ey, jx, jy, ex: handX, ey: barY };
    };
    const armL = straightArm(100 - gripX, -armSplay);
    const armR = straightArm(100 + gripX, armSplay);
    const [headX, headY] = swing(100, shoulderY - (isActiveHang ? 17 : 11) - pullUp);
    frame.frontTorso = {
      leftShoulderX: armL.shoulderX,
      leftShoulderY: armL.shoulderY,
      rightShoulderX: armR.shoulderX,
      rightShoulderY: armR.shoulderY,
      leftHipX,
      leftHipY,
      rightHipX,
      rightHipY,
      headX,
      headY
    };
    for (const [name, a] of [
      ['armL', armL],
      ['armR', armR]
    ]) {
      addLimb(
        name,
        'arm',
        a.shoulderX,
        a.shoulderY,
        a.jx,
        a.jy,
        a.ex,
        a.ey,
        '#38bdf8',
        '#38bdf8',
        5,
        'hand'
      );
    }
  } else if (isChinUp) {
    // Chin-ups: narrow underhand grip, elbows track directly in front of the ribcage staying ~20cm (20px) apart
    const leftShoulderX = 85,
      rightShoulderX = 115;
    frame.frontTorso = {
      leftShoulderX,
      rightShoulderX,
      shoulderY,
      leftHipX,
      rightHipX,
      hipY,
      headX: 100,
      headY: shoulderY - 14
    };

    const leftHandX = 90,
      rightHandX = 110,
      handY = barY;
    const leftElbowX = 90,
      rightElbowX = 110;

    const reach = shoulderY - barY;
    const elbowY = barY + (reach * reach - 24) / (2 * reach);
    const remZ = 576 - Math.pow(barY - elbowY, 2);
    // Seen from behind: the elbows point forward, away from the camera, and the shoulders cover them
    const elbowZ = -Math.sqrt(Math.max(0, remZ));

    const armL = addLimb(
      'armL',
      'arm',
      leftShoulderX,
      shoulderY,
      leftElbowX,
      elbowY,
      leftHandX,
      handY,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand',
      1,
      null,
      0,
      elbowZ,
      0
    );
    const armR = addLimb(
      'armR',
      'arm',
      rightShoulderX,
      shoulderY,
      rightElbowX,
      elbowY,
      rightHandX,
      handY,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand',
      1,
      null,
      0,
      elbowZ,
      0
    );
    armL.behindTorso = true;
    armR.behindTorso = true;
  } else if (isChestToBar) {
    // Chest-to-Bar Pull-Up: shoulders pull well above barY=38 so mid-chest meets the bar
    // while keeping elbows driving downward and slightly behind torso (3D Z) without flipping up.
    const leftShoulderX = this.lerp(85, 87, p);
    const rightShoulderX = this.lerp(115, 113, p);
    frame.frontTorso = {
      leftShoulderX,
      rightShoulderX,
      shoulderY,
      leftHipX,
      rightHipX,
      hipY,
      headX: 100,
      headY: shoulderY - 14
    };

    const leftHandX = 76,
      rightHandX = 124,
      handY = barY;
    const inPlaneScale = this.lerp(
      1.0,
      0.28,
      this.smoothstep(this.clamp((barY + 6 - shoulderY) / 22, 0, 1))
    );
    const solveC2BArm = (sx, sy, hx, hy, isLeft) => {
      let dx = hx - sx;
      let dy = hy - sy;
      let dist = Math.hypot(dx, dy);
      const minDist = Math.abs(L_UPPER_ARM - L_FOREARM) + 2.0;
      const maxDist = L_UPPER_ARM + L_FOREARM - 0.02;
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
        dist = maxDist;
      } else if (dist < minDist) {
        dx = (dx / dist) * minDist;
        dy = (dy / dist) * minDist;
        dist = minDist;
      }
      const ux = dx / dist,
        uy = dy / dist;
      const a = (L_UPPER_ARM * L_UPPER_ARM - L_FOREARM * L_FOREARM + dist * dist) / (2 * dist);
      const h = Math.sqrt(Math.max(0, L_UPPER_ARM * L_UPPER_ARM - a * a));
      const mx = sx + a * ux,
        my = sy + a * uy;
      const px = isLeft ? uy : -uy;
      const py = isLeft ? -ux : ux;
      return {
        jx: mx + px * h * inPlaneScale,
        jy: my + py * h * inPlaneScale,
        jz: -h * Math.sqrt(Math.max(0, 1 - inPlaneScale * inPlaneScale)),
        ex: sx + dx,
        ey: sy + dy
      };
    };
    const armL = solveC2BArm(leftShoulderX, shoulderY, leftHandX, handY, true);
    const armR = solveC2BArm(rightShoulderX, shoulderY, rightHandX, handY, false);
    addLimb(
      'armL',
      'arm',
      leftShoulderX,
      shoulderY,
      armL.jx,
      armL.jy,
      armL.ex,
      armL.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand',
      1,
      null,
      0,
      armL.jz,
      0
    );
    addLimb(
      'armR',
      'arm',
      rightShoulderX,
      shoulderY,
      armR.jx,
      armR.jy,
      armR.ex,
      armR.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand',
      1,
      null,
      0,
      armR.jz,
      0
    );
  } else {
    // Strict Pull-up:
    // - Active hang at bottom (scapular elevation/upward rotation: leftShoulderX=85, rightShoulderX=115)
    // - Scapular retraction & depression during pull (shoulders pack inward to 87 & 113)
    // - Natural overhand grip ~1.25x biacromial width (leftHandX=76, rightHandX=124, span=48px)
    // - Elbows drive down and laterally in the natural scapular plane, finishing beside the ribcage
    // - Chin cleanly clears the bar (shoulderY=28, chin Y=23.8 < 24)
    const leftShoulderX = this.lerp(85, 87, p);
    const rightShoulderX = this.lerp(115, 113, p);
    frame.frontTorso = {
      leftShoulderX,
      rightShoulderX,
      shoulderY,
      leftHipX,
      rightHipX,
      hipY,
      headX: 100,
      headY: shoulderY - 14
    };

    const leftHandX = 76,
      rightHandX = 124,
      handY = barY;
    const armL = this.solveFrontArm(leftShoulderX, shoulderY, leftHandX, handY, true);
    const armR = this.solveFrontArm(rightShoulderX, shoulderY, rightHandX, handY, false);
    addLimb(
      'armL',
      'arm',
      leftShoulderX,
      shoulderY,
      armL.jx,
      armL.jy,
      armL.ex,
      armL.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand'
    );
    addLimb(
      'armR',
      'arm',
      rightShoulderX,
      shoulderY,
      armR.jx,
      armR.jy,
      armR.ex,
      armR.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand'
    );
  }

  // Core braced in athletic gymnastics hollow-body: zipped legs (footLX=98, footRX=102, toes pointed)
  // 63.2px leg extension staying well above the floor even at the bottom of the dead hang
  const targetFootY = hipY + 63.2;
  const legL = this.solveFrontLeg(leftHipX, leftHipY, ...swing(98, targetFootY), true);
  const legR = this.solveFrontLeg(rightHipX, rightHipY, ...swing(102, targetFootY), false);
  addLimb(
    'legL',
    'leg',
    leftHipX,
    leftHipY,
    legL.jx,
    legL.jy,
    legL.ex,
    legL.ey,
    '#bef264',
    '#94a3b8',
    5.5,
    'foot_front'
  );
  addLimb(
    'legR',
    'leg',
    rightHipX,
    rightHipY,
    legR.jx,
    legR.jy,
    legR.ex,
    legR.ey,
    '#bef264',
    '#94a3b8',
    5.5,
    'foot_front'
  );
  return frame;
}

// Ring Pull-Ups & Ring Support Hold (Front View)
export function ringPull(ctx) {
  const { poseType, theta, p, frame, addLimb } = ctx;
  frame.view = 'front';
  frame.floorY = 192;
  const breath = Math.sin(theta * 2) * 0.5;
  const isSupport = poseType === 'ring_support_hold';
  const ringY = isSupport ? 100.5 : 34;
  const handTargetY = isSupport ? 105.5 : 34;
  const leftRingX = isSupport ? 78 : 76;
  const rightRingX = isSupport ? 122 : 124;

  frame.props.push({ type: 'overhead_beam', x1: 28, y1: 10, x2: 172, y2: 10 });
  frame.props.push({
    type: 'gym_ring',
    strapX: leftRingX,
    strapY: 10,
    cx: leftRingX,
    cy: ringY,
    r: 7.5,
    ...(isSupport ? { rx: 4.2, tilt: -0.14 } : { rx: 4.5, tilt: -0.22, midground: true })
  });
  frame.props.push({
    type: 'gym_ring',
    strapX: rightRingX,
    strapY: 10,
    cx: rightRingX,
    cy: ringY,
    r: 7.5,
    ...(isSupport ? { rx: 4.2, tilt: 0.14 } : { rx: 4.5, tilt: 0.22, midground: true })
  });

  const shoulderY = isSupport ? 58.2 + breath * 0.25 : this.lerp(82.1, 39, p);
  const hipY = shoulderY + L_TORSO;
  const leftShoulderX = isSupport ? 86 : this.lerp(85, 87, p);
  const rightShoulderX = isSupport ? 114 : this.lerp(115, 113, p);
  const leftHipX = 91,
    rightHipX = 109;

  frame.frontTorso = {
    leftShoulderX,
    rightShoulderX,
    shoulderY,
    leftHipX,
    rightHipX,
    hipY,
    headX: 100,
    headY: shoulderY - 14
  };

  if (isSupport) {
    const armL = this.solveFrontArm(leftShoulderX, shoulderY, leftRingX, handTargetY, true);
    const armR = this.solveFrontArm(rightShoulderX, shoulderY, rightRingX, handTargetY, false);
    addLimb(
      'armL',
      'arm',
      leftShoulderX,
      shoulderY,
      armL.jx,
      armL.jy,
      armL.ex,
      armL.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand'
    );
    addLimb(
      'armR',
      'arm',
      rightShoulderX,
      shoulderY,
      armR.jx,
      armR.jy,
      armR.ex,
      armR.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand'
    );
  } else {
    // Smooth 3D elbow drive downward/back as chest pulls up between the rings
    const inPlaneScale = this.lerp(
      1.0,
      0.36,
      this.smoothstep(this.clamp((ringY + 14 - shoulderY) / 22, 0, 1))
    );
    const solveRingPullArm = (sx, sy, hx, hy, isLeft) => {
      let dx = hx - sx;
      let dy = hy - sy;
      let dist = Math.hypot(dx, dy);
      const minDist = Math.abs(L_UPPER_ARM - L_FOREARM) + 2.0;
      const maxDist = L_UPPER_ARM + L_FOREARM - 0.02;
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
        dist = maxDist;
      } else if (dist < minDist) {
        dx = (dx / dist) * minDist;
        dy = (dy / dist) * minDist;
        dist = minDist;
      }
      const ux = dx / dist,
        uy = dy / dist;
      const a = (L_UPPER_ARM * L_UPPER_ARM - L_FOREARM * L_FOREARM + dist * dist) / (2 * dist);
      const h = Math.sqrt(Math.max(0, L_UPPER_ARM * L_UPPER_ARM - a * a));
      const mx = sx + a * ux,
        my = sy + a * uy;
      const px = isLeft ? uy : -uy;
      const py = isLeft ? -ux : ux;
      return {
        jx: mx + px * h * inPlaneScale,
        jy: my + py * h * inPlaneScale,
        jz: -h * Math.sqrt(Math.max(0, 1 - inPlaneScale * inPlaneScale)),
        ex: sx + dx,
        ey: sy + dy
      };
    };
    const armL = solveRingPullArm(leftShoulderX, shoulderY, leftRingX, ringY, true);
    const armR = solveRingPullArm(rightShoulderX, shoulderY, rightRingX, ringY, false);
    addLimb(
      'armL',
      'arm',
      leftShoulderX,
      shoulderY,
      armL.jx,
      armL.jy,
      armL.ex,
      armL.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand',
      1,
      null,
      0,
      armL.jz,
      0
    );
    addLimb(
      'armR',
      'arm',
      rightShoulderX,
      shoulderY,
      armR.jx,
      armR.jy,
      armR.ex,
      armR.ey,
      '#38bdf8',
      '#38bdf8',
      5,
      'hand',
      1,
      null,
      0,
      armR.jz,
      0
    );
  }

  const targetFootY = hipY + (isSupport ? 63.2 : 60.5);
  const legL = this.solveFrontLeg(leftHipX, hipY, 98, targetFootY, true);
  const legR = this.solveFrontLeg(rightHipX, hipY, 102, targetFootY, false);
  addLimb(
    'legL',
    'leg',
    leftHipX,
    hipY,
    legL.jx,
    legL.jy,
    legL.ex,
    legL.ey,
    '#bef264',
    '#94a3b8',
    5.5,
    'foot_front'
  );
  addLimb(
    'legR',
    'leg',
    rightHipX,
    hipY,
    legR.jx,
    legR.jy,
    legR.ex,
    legR.ey,
    '#bef264',
    '#94a3b8',
    5.5,
    'foot_front'
  );
  return frame;
}

/**
 * One muscle-up: `[ms, shoulder angle around the bar, shoulder to bar, spine, thigh, shin, neck]`.
 * Angle 0 hangs below the bar, 90 degrees is level behind it, 180 is above it.
 */
const MUSCLE_UP_MS = 2350;
const DEG = Math.PI / 180;
const MUSCLE_UP_REP = [
  [0, 0, 48.96, -1.55, 1.66, 1.78, 0.05], // hang, swinging forward
  [230, -8, 48.96, -1.43, 1.94, 2.24, 0.02], // arch: chest through, legs back
  [610, 18, 48.96, -1.78, 0.96, 1.08, 0.12], // straight arms press, legs swing forward
  [770, 38, 42, -1.94, 0.84, 1.3, 0.2], // burst: the hips drive to the bar
  [880, 76, 27, -1.6, 1.02, 1.72, 0.2],
  [970, 122, 21.5, -1.2, 1.32, 1.94, 0.15], // snap the chest over
  [1080, 154, 23, -1.12, 1.58, 1.94, 0.14], // bottom of the dip
  [1380, 179, 48.9, -1.54, 1.57, 1.6, 0.06], // lockout
  [1500, 179, 48.9, -1.54, 1.57, 1.6, 0.06],
  [1690, 160, 31, -1.26, 1.52, 1.68, 0.1], // back down over the bar without stopping
  [1800, 126, 25, -1.24, 1.42, 1.72, 0.13],
  [1910, 86, 27.5, -1.46, 1.36, 1.68, 0.14],
  [2070, 42, 39.5, -1.6, 1.44, 1.64, 0.1] // drop into the next swing
].map(([ms, angle, ...rest]) => [ms / MUSCLE_UP_MS, angle * DEG, ...rest]);
// The rep before and after, so the swing carries through the loop
const MUSCLE_UP_KEYS = [
  ...MUSCLE_UP_REP.slice(-2).map(([t, ...pose]) => [t - 1, ...pose]),
  ...MUSCLE_UP_REP,
  ...MUSCLE_UP_REP.slice(0, 2).map(([t, ...pose]) => [t + 1, ...pose])
];

export function muscleUp(ctx) {
  const { poseType, timestamp, frame, addLimb } = ctx;
  const isRingMU = poseType === 'ring_muscle_up_front';
  const barX = 104;
  const barY = 74; // 100% stationary bar & rings inside a static environment!
  frame.scale = 0.72;
  frame.originX = 100;
  frame.originY = 4;
  frame.floorY = 246; // Stationary floor below full dead hang (footY=231 < 246)

  // One flowing rep: the shoulders travel around the bar, from the hang up behind it and over
  // the top. Only the lockout stands still.
  const [lean, reach, spine, thigh, shin, neck] = track(
    MUSCLE_UP_KEYS,
    cyc(timestamp, MUSCLE_UP_MS)
  );

  if (isRingMU) {
    frame.props.push({ type: 'overhead_beam', x1: 48, y1: 6, x2: 160, y2: 6 });
    frame.props.push({ type: 'gym_ring', strapX: barX, strapY: 6, cx: barX, cy: barY, r: 8.5 });
  } else {
    frame.props.push({ type: 'side_rig', postX: 38, barX, barY, floorY: frame.floorY });
  }

  const shoulderX = barX - reach * Math.sin(lean);
  const shoulderY = barY + reach * Math.cos(lean);
  frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spine, 1, neck);
  const { hipX, hipY } = frame.torso;

  const arm = this.solveIK(shoulderX, shoulderY, barX, barY, L_UPPER_ARM, L_FOREARM, 1);
  const legBack = this.solveFK(hipX - 2, hipY, thigh, shin, L_THIGH, L_SHIN);
  const legFront = this.solveFK(hipX, hipY, thigh, shin, L_THIGH, L_SHIN);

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
    5.2,
    'foot',
    1,
    300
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
    1,
    300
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
  return frame;
}

// ===========================================================================
// 1B. SIDE-VIEW HANGING KNEE / LEG RAISES & TOES-TO-BAR (T2B)
// ===========================================================================
/** How far below the bar the shoulders hang on straight arms, `dx` away from it sideways. */
const straightArmDrop = (dx) => Math.sqrt((L_UPPER_ARM + L_FOREARM - 0.02) ** 2 - dx ** 2);

export function hangingLegRaise(ctx) {
  const { poseType, p, frame, addLimb } = ctx;
  frame.floorY = 188;
  const barX = 96,
    barY = 20;
  if (poseType === 'ring_knee_raise' || poseType === 'ring_leg_raise') {
    frame.props.push({ type: 'overhead_beam', x1: 44, y1: 6, x2: 152, y2: 6 });
    frame.props.push({ type: 'gym_ring', strapX: barX, strapY: 6, cx: barX, cy: barY, r: 8 });
  } else {
    frame.props.push({ type: 'side_rig', postX: 44, barX, barY, floorY: 188 });
  }

  if (poseType === 'toes_to_bar_side') {
    // Kipping Toes-to-Bar:
    // Straight arms press back on the bar (armAngle: 1.60 -> 2.46 rad) while hips rise & compress
    // (torsoDownAngle: 1.54 -> 0.72 rad) so hip = (92.8, 84.8) is 60.9px below bar (96, 20).
    // Legs sweep up with natural anatomical knee flexion (shinAngle >= thighAngle at all times, zero hyperextension!)
    const armAngle = this.lerp(1.6, 2.46, p);
    const armFK = this.solveFK(barX, barY, armAngle, armAngle + 0.04, L_FOREARM, L_UPPER_ARM);
    const shoulderX = armFK.ex;
    const shoulderY = armFK.ey;

    const torsoDownAngle = this.lerp(1.54, 0.72, p);
    const spineAngle = torsoDownAngle + Math.PI;
    frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, -0.15);
    const { hipX, hipY } = frame.torso;

    const arm = this.solveIK(shoulderX, shoulderY, barX, barY, L_UPPER_ARM, L_FOREARM, 1);

    // Keep shinAngle >= thighAngle throughout the entire sweep so knees never hyperextend backward!
    const thighAngle = this.lerp(1.56, -1.66, p);
    const shinAngle = this.lerp(1.62, -1.36, p);
    const legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
    const legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);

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
      5.2,
      'foot',
      1,
      200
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
      5.2,
      'hand'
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
      1,
      200
    );
  } else if (poseType === 'knees_to_elbows_side') {
    // Hanging Knees-to-Elbows:
    // Arms press straight back against the bar while hips scoop upward and forward, flexing
    // tightly at the hips & knees until knees cleanly touch the elbows without knee hyperextension.
    const armAngle = this.lerp(1.6, 2.35, p);
    const armFK = this.solveFK(barX, barY, armAngle, armAngle + 0.04, L_FOREARM, L_UPPER_ARM);
    const shoulderX = armFK.ex;
    const shoulderY = armFK.ey;

    const torsoDownAngle = this.lerp(1.54, 0.05, p);
    const spineAngle = torsoDownAngle + Math.PI;
    frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, -0.1);
    const { hipX, hipY } = frame.torso;

    const arm = this.solveIK(shoulderX, shoulderY, barX, barY, L_UPPER_ARM, L_FOREARM, 1);

    const thighAngle = this.lerp(1.56, -2.52, p);
    const shinAngle = this.lerp(1.62, 0.28, p);
    const legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
    const legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);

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
      5.2,
      'foot',
      1,
      200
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
      5.2,
      'hand'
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
      1,
      200
    );
  } else if (poseType === 'hanging_leg_raise' || poseType === 'ring_leg_raise') {
    // Straight-Leg Hanging Raise: active hang on straight arms, straight legs raise cleanly to horizontal/above hip level
    const shoulderX = this.lerp(95, 84, p);
    const shoulderY = barY + straightArmDrop(barX - shoulderX);
    const spineAngle = this.lerp(-1.55, -1.8, p);
    frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, 0.06);
    const { hipX, hipY } = frame.torso;

    const arm = this.solveIK(shoulderX, shoulderY, barX, barY, L_UPPER_ARM, L_FOREARM, 1);

    const thighAngle = this.lerp(1.56, -0.05, p);
    const shinAngle = this.lerp(1.6, 0.02, p);
    const legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
    const legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);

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
      5.2,
      'foot',
      1,
      200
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
      5.2,
      'hand'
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
      1,
      200
    );
  } else {
    // Hanging Knee Raise: active hang from bar on straight arms, knees tuck smoothly above hip crease with exact 32+32=64px segments
    const shoulderX = this.lerp(95, 86, p);
    const shoulderY = barY + straightArmDrop(barX - shoulderX);
    const spineAngle = this.lerp(-1.55, -1.72, p);
    frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, 0.08);
    const { hipX, hipY } = frame.torso;

    const arm = this.solveIK(shoulderX, shoulderY, barX, barY, L_UPPER_ARM, L_FOREARM, 1);

    const thighAngle = this.lerp(1.56, -0.38, p);
    const shinAngle = this.lerp(1.6, 1.72, p);
    const legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
    const legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);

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
      5.2,
      'foot',
      1,
      200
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
      5.2,
      'hand'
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
      1,
      200
    );
  }
  return frame;
}

// ===========================================================================
// 6. RING / BAR INVERTED ROWS, TABLE ROWS & DOORWAY TOWEL ROWS (SIDE VIEW)
// ===========================================================================
export function invertedRow(ctx) {
  const { poseType, p, frame, addLimb } = ctx;
  frame.floorY = 170;
  if (poseType === 'inverted_row_side' || poseType === 'bar_row_side') {
    const handX = 104,
      handY = 80;
    if (poseType === 'inverted_row_side') {
      frame.props.push({
        type: 'gym_ring',
        strapX: 104,
        strapY: 14,
        cx: handX,
        cy: handY,
        r: 8.5
      });
    } else {
      frame.props.push({ type: 'parallel_bars', x1: 52, x2: 132, barY: handY, floorY: 170 });
    }

    const ankleX = 156,
      ankleY = 166;
    // Rigid plank from planted heels (156, 166). At p=0, arms are 100% fully extended at 48.6px!
    const bodyAngle = this.lerp(-2.578, -2.26, p); // ankle -> hip -> shoulder
    const legLen = 62.5;
    const hipX = ankleX + Math.cos(bodyAngle) * legLen;
    const hipY = ankleY + Math.sin(bodyAngle) * legLen;

    frame.torso = this.torsoFromHip(hipX, hipY, bodyAngle, 1, 0.15);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
    // Shoulder -> Hand: bendSide = +1 bends elbow down-left behind the back!
    const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);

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
      1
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
  } else if (poseType === 'table_row_side') {
    // Table Inverted Row: waist-height table (topY=96, spanning x1=96..175)
    // Athlete grips the front edge of the tabletop at (96, 93) with head outside in open air!
    const handX = 96,
      handY = 93;
    frame.props.push({ type: 'sturdy_table', x1: 96, x2: 175, topY: 96, floorY: 170 });

    const ankleX = 160,
      ankleY = 166;
    // At p=0, body hangs below table with arms 100% fully extended at 48.54px!
    const bodyAngle = this.lerp(-2.754, -2.48, p); // rigid body plank pulling chest to table edge
    const legLen = 62.5;
    const hipX = ankleX + Math.cos(bodyAngle) * legLen;
    const hipY = ankleY + Math.sin(bodyAngle) * legLen;

    frame.torso = this.torsoFromHip(hipX, hipY, bodyAngle, 1, -0.15);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
    const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);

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
      1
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
  } else {
    // Doorway Towel Row: vertical doorframe pillar at x=142, towel anchored at (142, 86)
    const pillarX = 142;
    const handX = this.lerp(116, 112, p);
    const handY = this.lerp(90, 88, p);
    frame.props.push({ type: 'towel_pillar', pillarX, anchorY: 86, handX, handY });

    const ankleX = 128,
      ankleY = 166;
    const hipX = this.lerp(82, 96, p);
    const hipY = this.lerp(132, 126, p);
    const spineAngle = this.lerp(-1.95, -1.65, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.15);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
    const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);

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
      1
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
  }
  return frame;
}

// ===========================================================================
// 7. PRONE SUPERMAN LAT PULL-DOWNS & BACK EXTENSIONS (SIDE VIEW)
// ===========================================================================
export function supermanBackExtension(ctx) {
  const { poseType, p, frame, addLimb } = ctx;
  frame.floorY = 168;
  const hipX = 84,
    hipY = 160;
  if (poseType === 'back_extension') {
    // Prone Back Extension / Arch-Up: hands resting behind head, torso & legs arch upward
    const spineAngle = this.lerp(-0.04, -0.44, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, -0.06);
    const { shoulderX, shoulderY, headX, headY } = frame.torso;

    const thighAngle = this.lerp(3.14, 3.38, p);
    const shinAngle = this.lerp(3.16, 3.44, p);
    const legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
    const legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);

    const hx = headX - Math.cos(spineAngle) * 7.5 + Math.sin(spineAngle) * 9.0;
    const hy = headY - Math.sin(spineAngle) * 7.5 - Math.cos(spineAngle) * 9.0;
    const dx = hx - shoulderX;
    const dy = hy - shoulderY;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const a = (L_UPPER_ARM * L_UPPER_ARM - L_FOREARM * L_FOREARM + d * d) / (2 * d);
    const r = Math.sqrt(Math.max(0, L_UPPER_ARM * L_UPPER_ARM - a * a));
    const flair = this.lerp(-1.02, 0.85, p);
    const ejx = shoulderX + a * ux + uy * (r * Math.sin(flair));
    const ejy = shoulderY + a * uy - ux * (r * Math.sin(flair));
    const ejz = r * Math.cos(flair);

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
      'foot_pointed',
      1,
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
      'foot_pointed',
      1,
      200
    );
    addLimb(
      'arm',
      'arm',
      shoulderX,
      shoulderY,
      ejx,
      ejy,
      hx,
      hy,
      '#38bdf8',
      '#38bdf8',
      5.2,
      'hand',
      1,
      null,
      0,
      ejz,
      0
    );
    return frame;
  }

  // Prone superman arch: chest & head hover 3-5" above mat, lifting slightly higher on the pull
  const spineAngle = this.lerp(-0.16, -0.32, p);
  frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, -0.1);
  const { shoulderX, shoulderY } = frame.torso;

  // Posterior glute/hamstring engagement lifts legs off the mat behind the athlete
  const thighAngle = this.lerp(3.18, 3.3, p);
  const shinAngle = this.lerp(3.2, 3.36, p);
  const legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
  const legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);

  // True 3D-projected lat pull-down: elbows flare laterally (+Z) and drive back toward ribs/hips
  // while forearms stay horizontal beside the ribcage (never swinging vertically up over the head)
  const upperYaw = this.lerp(0, 2.42, p);
  const upperPitch = this.lerp(-0.18, -0.24, p);
  const jx = shoulderX + L_UPPER_ARM * Math.cos(upperPitch) * Math.cos(upperYaw);
  const jy = shoulderY + L_UPPER_ARM * Math.sin(upperPitch);
  const jz = L_UPPER_ARM * Math.cos(upperPitch) * Math.sin(upperYaw);

  // The hands end wider than the elbows, so the forearm stays in view in front of the upper arm
  const foreYaw = this.lerp(0, 0.68, p);
  const forePitch = this.lerp(-0.15, -0.1, p);
  const ex = jx + L_FOREARM * Math.cos(forePitch) * Math.cos(foreYaw);
  const ey = jy + L_FOREARM * Math.sin(forePitch);
  const ez = jz + L_FOREARM * Math.cos(forePitch) * Math.sin(foreYaw);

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
    1,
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
    1,
    200
  );
  addLimb(
    'arm',
    'arm',
    shoulderX,
    shoulderY,
    jx,
    jy,
    ex,
    ey,
    '#38bdf8',
    '#38bdf8',
    5.4,
    'hand',
    1,
    null,
    0,
    jz,
    ez
  );
  return frame;
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const PULL_POSES = {
  pullup_front: barPull,
  chest_to_bar_front: barPull,
  chin_up_front: barPull,
  bar_hang: barPull,
  active_bar_hang: barPull,
  ring_pullup: ringPull,
  ring_support_hold: ringPull,
  muscle_up_front: muscleUp,
  ring_muscle_up_front: muscleUp,
  knee_raise_side: hangingLegRaise,
  ring_knee_raise: hangingLegRaise,
  hanging_leg_raise: hangingLegRaise,
  ring_leg_raise: hangingLegRaise,
  knees_to_elbows_side: hangingLegRaise,
  toes_to_bar_side: hangingLegRaise,
  inverted_row_side: invertedRow,
  bar_row_side: invertedRow,
  table_row_side: invertedRow,
  towel_row_side: invertedRow,
  superman_pull_side: supermanBackExtension,
  back_extension: supermanBackExtension
};
