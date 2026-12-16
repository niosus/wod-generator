/**
 * Pose handlers: push.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM } from '../constants.js';

// ===========================================================================
// 2. PUSH-UPS, KNEE PUSH-UPS, HAND-RELEASE, DIAMOND, RING, PBAR & BOX PUSH-UPS
// ===========================================================================
export function pushup(ctx) {
  const { poseType, normT, p, frame, addLimb } = ctx;
  frame.floorY = 168;

  if (poseType === 'knee_pushup') {
    // Knee Push-Ups: pivot point is planted knees on the floor (66, 164)
    // with shins and feet angled up into the air behind the knees!
    frame.floorY = 166;
    const kneeX = 66,
      kneeY = 164;
    const handX = 138,
      handY = 162;
    const plankAngle = this.lerp(-0.46, -0.14, p);
    const hipX = kneeX + Math.cos(plankAngle) * L_THIGH;
    const hipY = kneeY + Math.sin(plankAngle) * L_THIGH;

    frame.torso = this.torsoFromHip(hipX, hipY, plankAngle, 1, -0.05);
    const { shoulderX, shoulderY } = frame.torso;

    // Feet/shins angled up into the air behind the planted knees (elevated ~20px off deck)
    const shinAngle = 3.82;
    const ankleX = kneeX + Math.cos(shinAngle) * L_SHIN;
    const ankleY = kneeY + Math.sin(shinAngle) * L_SHIN;

    const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);

    addLimb(
      'legB',
      'leg',
      hipX - 2,
      hipY,
      kneeX - 2,
      kneeY,
      ankleX - 2,
      ankleY,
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
      kneeX,
      kneeY,
      ankleX,
      ankleY,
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
    return frame;
  }

  if (poseType === 'hand_release_pushup') {
    const hrKFs = [
      { t: 0.0, plankAngle: -0.35, ankleY: 155.5, handX: 136, handY: 165, neck: -0.05 },
      { t: 0.3, plankAngle: -0.04, ankleY: 159.5, handX: 136, handY: 165, neck: -0.18 },
      { t: 0.42, plankAngle: -0.04, ankleY: 159.5, handX: 130, handY: 160, neck: -0.18 },
      { t: 0.54, plankAngle: -0.04, ankleY: 159.5, handX: 136, handY: 165, neck: -0.18 },
      { t: 0.86, plankAngle: -0.35, ankleY: 155.5, handX: 136, handY: 165, neck: -0.05 },
      { t: 1.0, plankAngle: -0.35, ankleY: 155.5, handX: 136, handY: 165, neck: -0.05 }
    ];
    const st = this.sampleTimedKeyframes(hrKFs, normT);
    const ankleX = 32;
    const hipX = ankleX + Math.cos(st.plankAngle) * 62.5;
    const hipY = st.ankleY + Math.sin(st.plankAngle) * 62.5;

    frame.torso = this.torsoFromHip(hipX, hipY, st.plankAngle, 1, st.neck);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, st.ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, st.ankleY, L_THIGH, L_SHIN, -1);
    const arm = this.solveIK(shoulderX, shoulderY, st.handX, st.handY, L_UPPER_ARM, L_FOREARM, 1);

    const footSurfY = st.ankleY > 158 ? 200 : 200;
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
      footSurfY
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
      footSurfY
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

  if (poseType === 'ring_fallout') {
    frame.floorY = 170;
    const toeX = 34,
      toeY = 166;
    const bodyAngle = this.lerp(-0.8, -0.2, p);
    const soleAngleApprox = bodyAngle + Math.PI * 0.52;
    const ankleX = toeX - Math.cos(soleAngleApprox) * 10.5;
    const ankleY = toeY - Math.sin(soleAngleApprox) * 10.5;
    const hipX = ankleX + Math.cos(bodyAngle) * 63.0;
    const hipY = ankleY + Math.sin(bodyAngle) * 63.0;

    frame.torso = this.torsoFromHip(hipX, hipY, bodyAngle, 1, -0.04);
    const { shoulderX, shoulderY } = frame.torso;

    const armAngle = this.lerp(1.42, -0.22, p);
    const arm = this.solveFK(shoulderX, shoulderY, armAngle, armAngle, L_UPPER_ARM, L_FOREARM);
    frame.props.push({ type: 'overhead_beam', x1: 60, y1: 10, x2: 184, y2: 10 });
    frame.props.push({
      type: 'gym_ring',
      strapX: 132,
      strapY: 10,
      cx: arm.ex,
      cy: arm.ey,
      r: 7.5
    });

    const legBack = this.solveLegToePivot(hipX - 2, hipY, toeX - 2, toeY, L_THIGH, L_SHIN, -1, 1);
    const legFront = this.solveLegToePivot(hipX, hipY, toeX, toeY, L_THIGH, L_SHIN, -1, 1);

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

  if (poseType === 'box_decline_pushup') {
    frame.floorY = 170;
    frame.props.push({ type: 'plyo_box', x: 24, y: 132, w: 36, h: 38 });
    const toeX = 50,
      toeY = 129;
    const handX = 155,
      handY = 166;
    const plankAngle = this.lerp(0.0, 0.34, p);
    const soleAngleApprox = plankAngle + Math.PI * 0.52;
    const ankleX = toeX - Math.cos(soleAngleApprox) * 10.5;
    const ankleY = toeY - Math.sin(soleAngleApprox) * 10.5;
    const hipX = ankleX + Math.cos(plankAngle) * 63.2;
    const hipY = ankleY + Math.sin(plankAngle) * 63.2;

    frame.torso = this.torsoFromHip(hipX, hipY, plankAngle, 1, this.lerp(-0.06, -0.22, p));
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveLegToePivot(hipX - 2, hipY, toeX - 2, toeY, L_THIGH, L_SHIN, -1, 1);
    const legFront = this.solveLegToePivot(hipX, hipY, toeX, toeY, L_THIGH, L_SHIN, -1, 1);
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

  if (poseType === 'ring_pushup' || poseType === 'pbar_pushup') {
    frame.floorY = 172;
    const toeX = 32,
      toeY = 169;
    const handX = 134;
    const handY = 150;
    if (poseType === 'ring_pushup') {
      frame.props.push({ type: 'overhead_beam', x1: 60, y1: 12, x2: 180, y2: 12 });
      frame.props.push({
        type: 'gym_ring',
        strapX: handX,
        strapY: 12,
        cx: handX,
        cy: handY,
        r: 7.5
      });
    } else {
      frame.props.push({ type: 'parallel_bars', x1: 108, x2: 158, barY: 150, floorY: 172 });
    }
    const plankAngle = this.lerp(-0.54, -0.11, p);
    const soleAngleApprox = plankAngle + Math.PI * 0.52;
    const ankleX = toeX - Math.cos(soleAngleApprox) * 10.5;
    const ankleY = toeY - Math.sin(soleAngleApprox) * 10.5;
    const hipX = ankleX + Math.cos(plankAngle) * 63.2;
    const hipY = ankleY + Math.sin(plankAngle) * 63.2;

    frame.torso = this.torsoFromHip(hipX, hipY, plankAngle, 1, -0.05);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveLegToePivot(hipX - 2, hipY, toeX - 2, toeY, L_THIGH, L_SHIN, -1, 1);
    const legFront = this.solveLegToePivot(hipX, hipY, toeX, toeY, L_THIGH, L_SHIN, -1, 1);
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

  const isDiamond = poseType === 'diamond_pushup';
  if (isDiamond) {
    frame.props.push({ type: 'hud_badge', text: 'NARROW GRIP', second: false });
  }
  const toeX = 36,
    toeY = 165;
  const handX = isDiamond ? 136 : 140,
    handY = 164;

  // Rigid plank pivots cleanly around stationary planted toes while heels/ankles rotate above the floor
  const plankAngle = isDiamond ? this.lerp(-0.365, -0.02, p) : this.lerp(-0.34, -0.02, p);
  const soleAngleApprox = plankAngle + Math.PI * 0.52;
  const ankleX = toeX - Math.cos(soleAngleApprox) * 10.5;
  const ankleY = toeY - Math.sin(soleAngleApprox) * 10.5;
  const legLen = isDiamond ? 63.6 : 62.5;
  const hipX = ankleX + Math.cos(plankAngle) * legLen;
  const hipY = ankleY + Math.sin(plankAngle) * legLen;

  frame.torso = this.torsoFromHip(hipX, hipY, plankAngle, 1, -0.05);
  const { shoulderX, shoulderY } = frame.torso;

  const legBack = this.solveLegToePivot(hipX - 2, hipY, toeX - 2, toeY, L_THIGH, L_SHIN, -1, 1);
  const legFront = this.solveLegToePivot(hipX, hipY, toeX, toeY, L_THIGH, L_SHIN, -1, 1);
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
// 3. PIKE PUSH-UPS & BOX PIKE PUSH-UPS (SIDE VIEW - STEEP INVERTED-V TO TRIPOD)
// ===========================================================================
export function pikePushup(ctx) {
  const { poseType, p, frame, addLimb } = ctx;
  if (poseType === 'box_pike_pushup' || poseType === 'couch_pike_pushup') {
    frame.floorY = 170;
    frame.props.push(
      poseType === 'couch_pike_pushup'
        ? { type: 'couch_edge', x: 24, y: 126, w: 40, h: 44 }
        : { type: 'plyo_box', x: 26, y: 126, w: 38, h: 44 }
    );
    const toeX = 56,
      toeY = 124;
    const handX = 128,
      handY = 166;
    const legAngle = this.lerp(-0.62, -0.32, p);
    const soleAngleApprox = legAngle + Math.PI * 0.52;
    const ankleX = toeX - Math.cos(soleAngleApprox) * 10.5;
    const ankleY = toeY - Math.sin(soleAngleApprox) * 10.5;
    const hipX = ankleX + Math.cos(legAngle) * 63.2;
    const hipY = ankleY + Math.sin(legAngle) * 63.2;

    const spineAngle = this.lerp(1.18, 1.32, p);
    const neckOffset = this.lerp(-0.06, -0.28, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, neckOffset);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveLegToePivot(hipX - 2, hipY, toeX - 2, toeY, L_THIGH, L_SHIN, -1, 1);
    const legFront = this.solveLegToePivot(hipX, hipY, toeX, toeY, L_THIGH, L_SHIN, -1, 1);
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

  frame.floorY = 166;
  const ankleX = 46;
  const ankleY = 158;
  const handX = 124;
  const handY = 162;

  const legAngle = this.lerp(-1.24, -0.92, p);
  const hipX = ankleX + Math.cos(legAngle) * 62.5;
  const hipY = ankleY + Math.sin(legAngle) * 62.5;

  const spineAngle = this.lerp(0.64, 0.84, p);
  const neckOffset = this.lerp(-0.08, -0.36, p);
  frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, neckOffset);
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
    1,
    null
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
    null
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
// 4. HANDSTAND PUSH-UPS (SIDE VIEW - FACING LEFT AWAY FROM WALL, TOES LEFT)
// ===========================================================================
export function hspu(ctx) {
  const { p, frame, addLimb } = ctx;
  frame.floorY = 170;
  frame.props.push({ type: 'wall', x: 136, y1: 16, y2: 170 });

  const handX = 118,
    handY = 166;
  const shoulderX = this.lerp(120, 114, p);
  const shoulderY = this.lerp(120, 143, p);
  const spineAngle = this.lerp(1.62, 1.66, p); // inverted hip -> shoulder nearly vertical facing away from right wall
  frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, 0.04);
  const { hipX, hipY } = frame.torso;

  const ankleX = 130;
  const ankleY = hipY - 62.8;
  const legBack = this.solveIK(hipX + 2, hipY, ankleX + 1, ankleY, L_THIGH, L_SHIN, -1);
  const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
  const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);

  addLimb(
    'legB',
    'leg',
    hipX + 2,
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
// 5. RING DIPS, PARALLEL BAR DIPS, SUPPORT, L-SIT, KNEE RAISE & BOX DIPS
// ===========================================================================
export function dip(ctx) {
  const { poseType, theta, p, frame, addLimb } = ctx;
  if (poseType === 'box_dip' || poseType === 'couch_dip') {
    frame.floorY = 170;
    frame.props.push(
      poseType === 'couch_dip'
        ? { type: 'couch_edge', x: 18, y: 138, w: 44, h: 32 }
        : { type: 'plyo_box', x: 20, y: 138, w: 42, h: 32 }
    );
    const handX = 60,
      handY = 138;
    const shoulderX = this.lerp(69, 76, p);
    const shoulderY = this.lerp(90, 114, p);
    const spineAngle = this.lerp(-1.54, -1.5, p);
    frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, 0.06);
    const { hipX, hipY } = frame.torso;

    const ankleX = 124;
    const ankleY = 166;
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
    return frame;
  }

  frame.floorY = 176;
  const handX = 104,
    handY = 82;
  if (poseType === 'ring_dip') {
    frame.props.push({ type: 'gym_ring', strapX: 104, strapY: 14, cx: handX, cy: handY, r: 8.5 });
  } else {
    frame.props.push({ type: 'parallel_bars', x1: 68, x2: 138, barY: handY, floorY: 176 });
  }

  if (
    poseType === 'pbar_support_hold' ||
    poseType === 'pbar_l_sit' ||
    poseType === 'pbar_knee_raise' ||
    poseType === 'pbar_leg_raise'
  ) {
    const breath = Math.sin(theta * 2) * 0.4;
    const shoulderX = 103;
    const shoulderY =
      poseType === 'pbar_support_hold'
        ? 33.3 + breath * 0.2
        : 35 +
          (poseType === 'pbar_knee_raise' || poseType === 'pbar_leg_raise' ? 0 : breath * 0.4);
    const spineAngle =
      poseType === 'pbar_knee_raise'
        ? this.lerp(-1.54, -1.62, p)
        : poseType === 'pbar_leg_raise'
          ? this.lerp(-1.54, -1.68, p)
          : poseType === 'pbar_l_sit'
            ? -1.56
            : -1.52;
    frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, 0.06);
    const { hipX, hipY } = frame.torso;

    let legBack, legFront;
    if (poseType === 'pbar_l_sit') {
      legBack = this.solveFK(hipX - 2, hipY, 0, 0, L_THIGH, L_SHIN);
      legFront = this.solveFK(hipX, hipY, 0, 0, L_THIGH, L_SHIN);
    } else if (poseType === 'pbar_knee_raise') {
      const thighAngle = this.lerp(1.56, -0.35, p);
      const shinAngle = this.lerp(1.6, 1.72, p);
      legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
      legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
    } else if (poseType === 'pbar_leg_raise') {
      const thighAngle = this.lerp(1.56, -0.06, p);
      const shinAngle = thighAngle + this.lerp(0.03, 0.0, p);
      legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
      legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
    } else {
      legBack = this.solveFK(hipX - 2, hipY, 1.54, 1.58, L_THIGH, L_SHIN);
      legFront = this.solveFK(hipX, hipY, 1.54, 1.58, L_THIGH, L_SHIN);
    }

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

  // Top support (p=0): shoulder stacked over rings at (102, 36); Bottom dip (p=1): shoulder drops to (110, 78) below elbow crease
  const shoulderX = this.lerp(102, 110, p);
  const shoulderY = this.lerp(36, 78, p);
  // Slight athletic forward lean during dip
  const spineAngle = this.lerp(-1.42, -1.26, p);
  frame.torso = this.torsoFromShoulder(shoulderX, shoulderY, spineAngle, 1, 0.12);
  const { hipX, hipY } = frame.torso;

  // Knees bent backward behind athlete so feet stay well above the floor (y <= 166)
  const thighAngle = this.lerp(1.58, 1.62, p);
  const shinAngle = this.lerp(2.25, 2.65, p);
  const legBack = this.solveFK(hipX - 2, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);
  const legFront = this.solveFK(hipX, hipY, thighAngle, shinAngle, L_THIGH, L_SHIN);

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
// 9. OVERHEAD PRESSES, PUSH PRESSES, PUSH JERKS, THRUSTERS & WALL BALLS
//    (Kinetic chain transfer: leg drive precedes rapid vertical arm punch!)
// ===========================================================================
export function overheadPress(ctx) {
  const { poseType, normT, p, wantLeft, frame, addLimb } = ctx;
  frame.floorY = 170;
  const ankleX = 96,
    ankleY = 166;

  if (poseType === 'wall_ball') {
    // Smaller figure so medicine ball launches high up the wall to target!
    frame.scale = 0.74;
    frame.originX = 100;
    frame.originY = 170;
  }

  if (poseType === 'push_jerk' || poseType === 'kb_push_jerk' || poseType === 'db_push_jerk') {
    // Push Jerk / S2OH across Barbell, Dumbbells, and Kettlebell
    const jerkKF = [
      // 0: Tall Front Rack setup (shoulders stacked, load resting in front rack)
      { hx: 95, hy: 104, spine: -1.55, bx: 104, by: 56 },
      // 1: Controlled Vertical Dip (hips drop straight down, torso stays vertical)
      { hx: 91, hy: 116, spine: -1.52, bx: 102, by: 68 },
      // 2: Explosive Upward Leg Drive (hips & knees extend violently to hy=101)
      { hx: 96, hy: 101, spine: -1.56, bx: 100, by: 42 },
      // 3: Rapid Drop-Under into Quarter-Squat Catch with locked overhead arms
      { hx: 83, hy: 123, spine: -1.42, bx: 97, by: 30 },
      // 4: Hold Quarter-Squat Catch briefly
      { hx: 85, hy: 120, spine: -1.44, bx: 97, by: 27 },
      // 5: Stand Tall with Load Locked Out Overhead
      { hx: 95, hy: 104, spine: -1.55, bx: 97, by: 11 },
      // 6: Lower controlled back to tall Front Rack
      { hx: 95, hy: 104, spine: -1.55, bx: 104, by: 56 }
    ];
    const isKBPushJerk = poseType === 'kb_push_jerk';
    const sampleNorm = normT;
    const isSecondArm = isKBPushJerk ? wantLeft : false;
    if (isKBPushJerk) {
      frame.props.push({
        type: 'hud_badge',
        text: isSecondArm ? 'LEFT ARM' : 'RIGHT ARM',
        second: isSecondArm
      });
    }
    const st = this.sampleKeyframes(jerkKF, sampleNorm);
    frame.torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0.06);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(st.hx - 3, st.hy, ankleX - 3, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(st.hx, st.hy, ankleX, ankleY, L_THIGH, L_SHIN, -1);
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

    if (poseType === 'db_push_jerk') {
      const armB = this.solveIK(
        shoulderX - 3,
        shoulderY,
        st.bx - 2,
        st.by,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
      const armF = this.solveIK(shoulderX, shoulderY, st.bx, st.by, L_UPPER_ARM, L_FOREARM, 1);
      addLimb(
        'armB',
        'arm',
        shoulderX - 3,
        shoulderY,
        armB.jx,
        armB.jy,
        armB.ex,
        armB.ey,
        '#64748b',
        '#475569',
        5,
        'hand'
      );
      frame.props.push({ type: 'dumbbell_far', x: armB.ex, y: armB.ey });
      addLimb(
        'armF',
        'arm',
        shoulderX,
        shoulderY,
        armF.jx,
        armF.jy,
        armF.ex,
        armF.ey,
        '#38bdf8',
        '#38bdf8',
        5.4,
        'hand'
      );
      frame.props.push({ type: 'dumbbell_near', x: armF.ex, y: armF.ey });
    } else if (poseType === 'kb_push_jerk') {
      const freeArm = this.solveFK(shoulderX - 2, shoulderY, 1.48, 1.35, L_UPPER_ARM, L_FOREARM);
      const armF = this.solveIK(shoulderX, shoulderY, st.bx, st.by, L_UPPER_ARM, L_FOREARM, 1);
      addLimb(
        isSecondArm ? 'armF' : 'armB',
        'arm',
        shoulderX - 2,
        shoulderY,
        freeArm.jx,
        freeArm.jy,
        freeArm.ex,
        freeArm.ey,
        '#64748b',
        '#475569',
        isSecondArm ? 5.5 : 5,
        'hand'
      );
      addLimb(
        isSecondArm ? 'armB' : 'armF',
        'arm',
        shoulderX,
        shoulderY,
        armF.jx,
        armF.jy,
        armF.ex,
        armF.ey,
        '#38bdf8',
        '#38bdf8',
        isSecondArm ? 5 : 5.5,
        'hand'
      );
      frame.props.push({
        type: 'kettlebell',
        x: armF.ex - 5,
        y: armF.ey + 6.5,
        r: 7.2,
        midground: isSecondArm
      });
    } else {
      const arm = this.solveIK(shoulderX, shoulderY, st.bx, st.by, L_UPPER_ARM, L_FOREARM, 1);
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
      frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 8.5 });
    }
    return frame;
  }

  const isStrict =
    poseType === 'kb_strict_press' ||
    poseType === 'db_strict_press' ||
    poseType === 'bb_strict_press';
  const isFullSquat =
    poseType === 'thruster' ||
    poseType === 'db_thruster' ||
    poseType === 'kb_thruster' ||
    poseType === 'wall_ball';
  const isDumbbell =
    poseType === 'db_thruster' || poseType === 'overhead_press' || poseType === 'db_strict_press';
  const isKettlebell =
    poseType === 'kb_thruster' || poseType === 'kb_push_press' || poseType === 'kb_strict_press';
  const isBarbell =
    poseType === 'thruster' || poseType === 'bb_push_press' || poseType === 'bb_strict_press';

  let activeP = p;
  let isSecondKBArm = false;
  let repLegDrive = null;
  let repArmPunch = null;
  if (isKettlebell) {
    isSecondKBArm = wantLeft;
    frame.props.push({
      type: 'hud_badge',
      text: isSecondKBArm ? 'LEFT ARM' : 'RIGHT ARM',
      second: isSecondKBArm
    });
    if (isStrict) {
      activeP = p;
    } else if (poseType === 'kb_push_press') {
      const pp = this.sampleKeyframes(
        [
          { ld: 1.0, ap: 0.0 },
          { ld: 0.0, ap: 0.0 },
          { ld: 1.0, ap: 0.6 },
          { ld: 1.0, ap: 1.0 },
          { ld: 1.0, ap: 0.55 },
          { ld: 1.0, ap: 0.0 }
        ],
        normT
      );
      repLegDrive = pp.ld;
      repArmPunch = pp.ap;
    } else {
      const th = this.sampleKeyframes(
        [
          { ld: 1.0, ap: 0.0 },
          { ld: 0.0, ap: 0.0 },
          { ld: 0.92, ap: 0.35 },
          { ld: 1.0, ap: 1.0 },
          { ld: 1.0, ap: 0.6 },
          { ld: 1.0, ap: 0.0 }
        ],
        normT
      );
      repLegDrive = th.ld;
      repArmPunch = th.ap;
    }
  }

  const legDrive =
    repLegDrive !== null
      ? repLegDrive
      : isStrict
        ? 1
        : this.smoothstep(this.clamp(activeP / 0.78, 0, 1));
  const armPunch =
    repArmPunch !== null
      ? repArmPunch
      : isStrict
        ? this.smoothstep(activeP)
        : this.smoothstep(this.clamp((activeP - 0.22) / 0.78, 0, 1));

  const hipX = isStrict ? 95 : this.lerp(isFullSquat ? 70 : 89, 95, legDrive);
  const hipY = isStrict ? 104 : this.lerp(isFullSquat ? 139 : 115, 104, legDrive);
  const spineAngle = isStrict ? -1.55 : this.lerp(isFullSquat ? -1.22 : -1.46, -1.55, legDrive);
  frame.torso = this.torsoFromHip(
    hipX,
    hipY,
    spineAngle,
    1,
    isStrict ? 0.04 : 0.08 * (1 - legDrive)
  );
  const { shoulderX, shoulderY } = frame.torso;

  const legBack = this.solveIK(hipX - 3, hipY, ankleX - 3, ankleY, L_THIGH, L_SHIN, -1);
  const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
  addLimb(
    'legB',
    'leg',
    hipX - 3,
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

  if (isDumbbell) {
    // Dual hex dumbbells pressed from shoulders into overhead lockout
    const startUA = 0.58,
      startFA = -2.05;
    const endUA = -1.54,
      endFA = -1.54;
    const ua = this.lerp(startUA, endUA, armPunch);
    const fa = this.lerp(startFA, endFA, armPunch);

    const armBack = this.solveFK(shoulderX - 3, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);
    const armFront = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);
    addLimb(
      'armB',
      'arm',
      shoulderX - 3,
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
    frame.props.push({ type: 'dumbbell_far', x: armBack.ex, y: armBack.ey });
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
    frame.props.push({ type: 'dumbbell_near', x: armFront.ex, y: armFront.ey });
  } else if (isKettlebell) {
    // Single-arm Kettlebell racked on collarbones pressed/thrusted into bicep-by-ear lockout
    const startUA = 0.62,
      startFA = -1.98;
    const endUA = -1.54,
      endFA = -1.54;
    const ua = this.lerp(startUA, endUA, armPunch);
    const fa = this.lerp(startFA, endFA, armPunch);

    const freeArm = this.solveFK(shoulderX - 2, shoulderY, 1.5, 1.38, L_UPPER_ARM, L_FOREARM);
    const workArm = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);
    addLimb(
      isSecondKBArm ? 'armF' : 'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      freeArm.jx,
      freeArm.jy,
      freeArm.ex,
      freeArm.ey,
      '#64748b',
      '#475569',
      isSecondKBArm ? 5.5 : 5,
      'hand'
    );
    addLimb(
      isSecondKBArm ? 'armB' : 'armF',
      'arm',
      shoulderX,
      shoulderY,
      workArm.jx,
      workArm.jy,
      workArm.ex,
      workArm.ey,
      '#38bdf8',
      '#38bdf8',
      isSecondKBArm ? 5 : 5.5,
      'hand'
    );
    frame.props.push({
      type: 'kettlebell',
      x: workArm.ex - 5,
      y: workArm.ey + 6.5,
      r: 7.2,
      midground: isSecondKBArm
    });
  } else if (isBarbell) {
    // Barbell Press / Thruster: high front-rack elbows extending to overhead barbell lockout
    const startUA = 0.16,
      startFA = -2.45;
    const endUA = -1.52,
      endFA = -1.52;
    const ua = this.lerp(startUA, endUA, armPunch);
    const fa = this.lerp(startFA, endFA, armPunch);
    const arm = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);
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
    frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 8.5 });
  } else {
    // Wall ball: two hands thrusting medicine ball high up the wall to 10ft target
    const upperArmAngle = this.lerp(0.68, -1.05, armPunch);
    const forearmAngle = this.lerp(-1.15, -1.12, armPunch);
    const arm = this.solveFK(
      shoulderX,
      shoulderY,
      upperArmAngle,
      forearmAngle,
      L_UPPER_ARM,
      L_FOREARM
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

    // High 10ft target at (156, -34); medicine ball launches high in an arc!
    const targetY = -34;
    const flight = Math.max(0, (p - 0.48) / 0.52);
    const ballX = this.lerp(arm.ex + 4, 147, flight);
    const ballY = this.lerp(arm.ey - 2, targetY, Math.sin(flight * Math.PI * 0.5));
    frame.props.push({ type: 'wall_ball_rig', wallX: 156, targetY, ballX, ballY, hit: p > 0.9 });
  }
  return frame;
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const PUSH_POSES = {
  pushup,
  knee_pushup: pushup,
  hand_release_pushup: pushup,
  diamond_pushup: pushup,
  ring_pushup: pushup,
  pbar_pushup: pushup,
  box_decline_pushup: pushup,
  ring_fallout: pushup,
  pike_pushup: pikePushup,
  box_pike_pushup: pikePushup,
  couch_pike_pushup: pikePushup,
  hspu,
  ring_dip: dip,
  parallel_bar_dip: dip,
  pbar_support_hold: dip,
  pbar_l_sit: dip,
  pbar_knee_raise: dip,
  pbar_leg_raise: dip,
  box_dip: dip,
  couch_dip: dip,
  kb_strict_press: overheadPress,
  db_strict_press: overheadPress,
  bb_strict_press: overheadPress,
  kb_push_press: overheadPress,
  overhead_press: overheadPress,
  bb_push_press: overheadPress,
  kb_push_jerk: overheadPress,
  db_push_jerk: overheadPress,
  push_jerk: overheadPress,
  kb_thruster: overheadPress,
  db_thruster: overheadPress,
  thruster: overheadPress,
  wall_ball: overheadPress,
};
