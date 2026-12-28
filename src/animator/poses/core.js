/**
 * Pose handlers: core.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM, L_NECK } from '../constants.js';
import { KinematicMath } from '../math.js';
import { breathWave } from './limbs.js';

// ===========================================================================
// 11. ABMAT SIT-UPS, MED BALL SIT-UPS, V-UPS, TUCK-UPS, TWISTS,
//     HOLLOW HOLD/ROCK, GLUTE BRIDGE, HIP THRUST & FLOOR PRESS
// ===========================================================================
export function situp(ctx) {
  const { poseType, timestamp, theta, p, frame, addLimb } = ctx;
  frame.floorY = 168;

  if (poseType === 'situp' || poseType === 'med_ball_situp') {
    const isMB = poseType === 'med_ball_situp';
    const hipX = isMB ? 100 : 97,
      hipY = 160;
    const ankleX = isMB ? 150 : 149,
      ankleY = 164;

    const spineAngle = this.lerp(-2.98, -1.35, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.22 * (1 - p));
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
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

    if (isMB) {
      // Carry med ball with naturally bent elbows (~50 deg); ball rotates locked with forearm grip
      const upperArmAngle = this.lerp(-2.84, 0.56, p);
      const forearmAngle = upperArmAngle - this.lerp(0.92, 0.86, p);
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
        5,
        'hand'
      );
      frame.props.push({ type: 'med_ball', x: arm.ex, y: arm.ey, r: 7.5, angle: forearmAngle });
    } else {
      // Arms sweep overhead above mat (-2.68 rad) to touching/pressing past shoes (-0.05 rad)
      const upperArmAngle = this.lerp(-2.68, -0.05, p);
      const forearmAngle = upperArmAngle - this.lerp(0.32, 0.25, p);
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
        5,
        'hand'
      );
    }
  } else if (poseType === 'hollow_hold' || poseType === 'hollow_rock') {
    const isRock = poseType === 'hollow_rock';
    const rock = isRock ? Math.sin(theta) * 0.2 : Math.sin(theta * 2) * 0.02;
    const hipX = isRock ? 99 : 96,
      hipY = 159 - (isRock ? Math.abs(Math.sin(theta)) * 2.5 : 0);
    const spineAngle = -2.84 + rock;
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.22);
    const { shoulderX, shoulderY } = frame.torso;

    const legAngle = -0.18 + rock;
    const legBack = this.solveFK(hipX - 2, hipY, legAngle - 0.02, legAngle + 0.02, L_THIGH, L_SHIN);
    const legFront = this.solveFK(hipX, hipY, legAngle - 0.02, legAngle + 0.02, L_THIGH, L_SHIN);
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

    const armAngle = -2.78 + rock;
    const arm = this.solveFK(
      shoulderX,
      shoulderY,
      armAngle,
      armAngle - 0.08,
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
      5,
      'hand'
    );
  } else if (
    poseType === 'seated_twist' ||
    poseType === 'med_ball_twist' ||
    poseType === 'kb_twist' ||
    poseType === 'db_twist'
  ) {
    const twistPeriod = 3800;
    const twistTheta =
      ((((timestamp % twistPeriod) + twistPeriod) % twistPeriod) / twistPeriod) * Math.PI * 2;
    const twist = Math.sin(twistTheta);
    const absT = Math.abs(twist);
    const isLeft = twist < 0;
    frame.view = 'front';
    frame.props.push({
      type: 'hud_badge',
      text: isLeft ? 'LEFT TWIST' : 'RIGHT TWIST',
      second: isLeft
    });

    const midHX = 100,
      midHY = 164.5;
    const leftHipX = midHX - 9,
      rightHipX = midHX + 9;
    const midSX = midHX + twist * 6;
    const midSY = midHY - Math.sqrt(L_TORSO * L_TORSO - (midSX - midHX) * (midSX - midHX));

    const yaw = twist * 1.15;
    const shHalf = 15;
    const shXHalf = shHalf * Math.cos(yaw);
    const shZ = shHalf * Math.sin(yaw);
    const shTiltY = twist * 3.5;
    const lsx = midSX - shXHalf,
      lsy = midSY - shTiltY,
      lsz = shZ;
    const rsx = midSX + shXHalf,
      rsy = midSY + shTiltY,
      rsz = -shZ;

    frame.frontTorso = {
      leftShoulderX: lsx,
      rightShoulderX: rsx,
      leftShoulderY: lsy,
      rightShoulderY: rsy,
      leftHipX,
      rightHipX,
      hipY: midHY,
      headX: midSX + twist * 2.5,
      headY: midSY - L_NECK
    };

    const kneeShift = -twist * 4.0;
    const legL = KinematicMath.solveIK3D(
      leftHipX,
      midHY,
      0,
      94 + kneeShift,
      155,
      42,
      L_THIGH,
      L_SHIN,
      -0.05,
      -1,
      0.2
    );
    const legR = KinematicMath.solveIK3D(
      rightHipX,
      midHY,
      0,
      106 + kneeShift,
      155,
      42,
      L_THIGH,
      L_SHIN,
      0.05,
      -1,
      0.2
    );
    addLimb(
      'legL',
      'leg',
      leftHipX,
      midHY,
      legL.jx,
      legL.jy,
      legL.ex,
      legL.ey,
      '#bef264',
      '#94a3b8',
      5.8,
      'foot_front',
      1,
      200,
      0,
      legL.jz,
      legL.ez,
      0
    );
    addLimb(
      'legR',
      'leg',
      rightHipX,
      midHY,
      legR.jx,
      legR.jy,
      legR.ex,
      legR.ey,
      '#bef264',
      '#94a3b8',
      5.8,
      'foot_front',
      1,
      200,
      0,
      legR.jz,
      legR.ez,
      0
    );

    const handX = 100 + twist * 30;
    const handY = 134 + absT * 16;
    const handZ = 16 - absT * 4;
    const armL = KinematicMath.solveIK3D(
      lsx,
      lsy,
      lsz,
      handX,
      handY,
      handZ,
      L_UPPER_ARM,
      L_FOREARM,
      -0.5,
      0.85,
      0.25
    );
    const armR = KinematicMath.solveIK3D(
      rsx,
      rsy,
      rsz,
      handX,
      handY,
      handZ,
      L_UPPER_ARM,
      L_FOREARM,
      0.5,
      0.85,
      0.25
    );
    addLimb(
      'armL',
      'arm',
      lsx,
      lsy,
      armL.jx,
      armL.jy,
      armL.ex,
      armL.ey,
      '#38bdf8',
      '#38bdf8',
      5.0,
      'hand',
      1,
      null,
      lsz,
      armL.jz,
      armL.ez,
      isLeft ? -2 : -1
    );
    addLimb(
      'armR',
      'arm',
      rsx,
      rsy,
      armR.jx,
      armR.jy,
      armR.ex,
      armR.ey,
      '#38bdf8',
      '#38bdf8',
      5.2,
      'hand',
      1,
      null,
      rsz,
      armR.jz,
      armR.ez,
      isLeft ? -1 : -2
    );
    if (poseType === 'med_ball_twist') {
      frame.props.push({
        type: 'med_ball',
        x: handX,
        y: handY,
        r: 7.5,
        midground: true,
        behindLegs: true
      });
    } else if (poseType === 'kb_twist') {
      frame.props.push({
        type: 'kettlebell',
        x: handX,
        y: handY + 6.5,
        r: 5.5,
        angle: twist * 0.2,
        midground: true,
        behindLegs: true
      });
    } else if (poseType === 'db_twist') {
      frame.props.push({
        type: 'dumbbell_near',
        x: handX,
        y: handY,
        angle: twist * 0.3,
        midground: true,
        behindLegs: true
      });
    }
  } else if (poseType === 'glute_bridge' || poseType === 'bb_hip_thrust') {
    const shoulderX = 42,
      shoulderY = 152;
    const spineAngle = this.lerp(3.27, 2.68, p);
    frame.torso = this.torsoFromShoulder(
      shoulderX,
      shoulderY,
      spineAngle,
      1,
      this.lerp(0, 0.48, p)
    );
    const { hipX, hipY } = frame.torso;

    const ankleX = 128,
      ankleY = 164;
    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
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

    if (poseType === 'bb_hip_thrust') {
      const arm = this.solveIK(shoulderX, shoulderY, hipX, hipY, L_UPPER_ARM, L_FOREARM, 1);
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
      frame.props.push({ type: 'barbell_end', x: hipX, y: hipY - 2, r: 9 });
    } else {
      const elbowX = shoulderX + L_UPPER_ARM * 0.96;
      const elbowY = shoulderY + L_UPPER_ARM * 0.28;
      const handX = elbowX + L_FOREARM;
      const handY = elbowY;
      addLimb(
        'arm',
        'arm',
        shoulderX,
        shoulderY,
        elbowX,
        elbowY,
        handX,
        handY,
        '#38bdf8',
        '#38bdf8',
        5,
        'hand'
      );
    }
  } else if (poseType === 'vup') {
    // V-UPS: Simultaneous torso + straight-leg jackknife fold
    const hipX = 96,
      hipY = 160;
    const spineAngle = this.lerp(-2.96, -2.02, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.2 * (1 - p));
    const { shoulderX, shoulderY } = frame.torso;

    const legAngle = this.lerp(-0.14, -1.12, p);
    const legBack = this.solveFK(hipX - 2, hipY, legAngle - 0.03, legAngle + 0.03, L_THIGH, L_SHIN);
    const legFront = this.solveFK(hipX, hipY, legAngle - 0.03, legAngle + 0.03, L_THIGH, L_SHIN);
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

    const upperArmAngle = this.lerp(-2.68, -0.58, p);
    const forearmAngle = upperArmAngle - this.lerp(0.28, 0.18, p);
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
      5,
      'hand'
    );
  } else {
    // TUCK-UPS: Knees tuck tight to chest during torso fold
    const hipX = 96,
      hipY = 160;
    const spineAngle = this.lerp(-2.96, -2.0, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.2 * (1 - p));
    const { shoulderX, shoulderY } = frame.torso;

    const ankleX = this.lerp(158, 122, p);
    const ankleY = this.lerp(158, 150, p);
    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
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

    const upperArmAngle = this.lerp(-2.68, -0.45, p);
    const forearmAngle = upperArmAngle - this.lerp(0.28, 0.15, p);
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
      5,
      'hand'
    );
  }
  return frame;
}

// ===========================================================================
// CORE ISOMETRICS: FOREARM PLANK, STRAIGHT-ARM PLANK, KNEE PLANK, SIDE PLANK & L-SIT
// ===========================================================================

/**
 * Torso of a plank on the toes. Hands (or elbows) and toes stay on the floor; from a
 * straight line the hips rise a little with each breath and the shoulders follow them.
 */
function breathingPlank(kin, timestamp, o) {
  const hipX = o.supportX - Math.cos(o.spineAngle) * L_TORSO;
  const hipY = o.supportY - o.armLength - Math.sin(o.spineAngle) * L_TORSO;
  const rest = kin.solveLegToePivot(hipX, hipY, o.toeX, o.toeY, L_THIGH, L_SHIN, -1, 1);
  const lift = -0.016 * (1 + breathWave(timestamp));
  const dx = hipX - rest.ex;
  const dy = hipY - rest.ey;
  const x = rest.ex + dx * Math.cos(lift) - dy * Math.sin(lift);
  const y = rest.ey + dx * Math.sin(lift) + dy * Math.cos(lift);
  const { jx, jy } = kin.solveIK(x, y, o.supportX, o.supportY, L_TORSO, o.armLength, -1);
  return kin.torsoFromHip(x, y, Math.atan2(jy - y, jx - x), 1, 0);
}

export function plank(ctx) {
  const { poseType, timestamp, theta, wantLeft, frame, addLimb } = ctx;
  frame.floorY = 168;
  const breath = Math.sin(theta * 2) * 0.5;

  if (poseType === 'plank_shoulder_tap' || poseType === 'db_plank_renegade_row') {
    const isRenegade = poseType === 'db_plank_renegade_row';
    const cycleMs = isRenegade ? 3800 : 2000;
    const fullNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;
    const isSecondArm = fullNorm >= 0.5;
    const repP = 0.5 - 0.5 * Math.cos((fullNorm % 0.5) * 2 * Math.PI * 2);

    frame.props.push({
      type: 'hud_badge',
      text: isSecondArm ? 'LEFT ARM' : 'RIGHT ARM',
      second: isSecondArm
    });

    const plankAngle = isRenegade ? -0.35 : -0.35;
    const shoulderX = 140,
      shoulderY = isRenegade ? 114.3 : 117;
    const hipX = shoulderX - Math.cos(plankAngle) * L_TORSO;
    const hipY = shoulderY - Math.sin(plankAngle) * L_TORSO;
    frame.torso = this.torsoFromHip(hipX, hipY, plankAngle, 1, 0);

    const toeX = 36.2,
      toeY = 165;
    const legBack = this.solveLegToePivot(hipX - 2, hipY, toeX - 2, toeY, L_THIGH, L_SHIN, -1, 1);
    const legFront = this.solveLegToePivot(hipX, hipY, toeX, toeY, L_THIGH, L_SHIN, -1, 1);

    const plantHandX = 140,
      plantHandY = isRenegade ? 163 : 165.8;
    const targetX = isRenegade ? 118 : 136;
    const targetY = isRenegade ? 130 : 119;
    const moveHandX = this.lerp(plantHandX, targetX, repP);
    const moveHandY = this.lerp(plantHandY, targetY, repP);

    const farHandX = isSecondArm ? moveHandX : plantHandX - 2;
    const farHandY = isSecondArm ? moveHandY : plantHandY;
    const nearHandX = isSecondArm ? plantHandX : moveHandX;
    const nearHandY = isSecondArm ? plantHandY : moveHandY;

    const farArm = this.solveIK(
      shoulderX - 2,
      shoulderY,
      farHandX,
      farHandY,
      L_UPPER_ARM,
      L_FOREARM,
      1
    );
    const nearArm = this.solveIK(
      shoulderX,
      shoulderY,
      nearHandX,
      nearHandY,
      L_UPPER_ARM,
      L_FOREARM,
      1
    );

    addLimb(
      'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      farArm.jx,
      farArm.jy,
      farArm.ex,
      farArm.ey,
      '#64748b',
      '#475569',
      5,
      'hand'
    );
    if (isRenegade) frame.props.push({ type: 'dumbbell_far', x: farArm.ex, y: farArm.ey });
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
      'armF',
      'arm',
      shoulderX,
      shoulderY,
      nearArm.jx,
      nearArm.jy,
      nearArm.ex,
      nearArm.ey,
      '#38bdf8',
      '#38bdf8',
      5.4,
      'hand'
    );
    if (isRenegade) frame.props.push({ type: 'dumbbell_near', x: nearArm.ex, y: nearArm.ey });
    return frame;
  }

  if (poseType === 'plank_up_down') {
    const cycleMs = 3800;
    const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;
    const udKFs = [
      {
        t: 0.0,
        plank: -0.145,
        sx: 144.5,
        sy: 140.0,
        toeX: 33.5,
        farX: 168.5,
        farY: 164.5,
        nearX: 168.5,
        nearY: 164.5
      },
      {
        t: 0.1,
        plank: -0.145,
        sx: 144.5,
        sy: 140.0,
        toeX: 33.5,
        farX: 168.5,
        farY: 164.5,
        nearX: 168.5,
        nearY: 164.5
      },
      {
        t: 0.18,
        plank: -0.17,
        sx: 143.5,
        sy: 137.0,
        toeX: 33.5,
        farX: 167.5,
        farY: 164.5,
        nearX: 152.0,
        nearY: 159.0
      },
      {
        t: 0.25,
        plank: -0.215,
        sx: 141.5,
        sy: 132.0,
        toeX: 33.5,
        farX: 166.0,
        farY: 164.5,
        nearX: 141.0,
        nearY: 165.8
      },
      {
        t: 0.36,
        plank: -0.315,
        sx: 138.0,
        sy: 121.0,
        toeX: 33.5,
        farX: 143.0,
        farY: 159.0,
        nearX: 138.0,
        nearY: 165.8
      },
      {
        t: 0.44,
        plank: -0.35,
        sx: 137.0,
        sy: 117.0,
        toeX: 33.5,
        farX: 135.0,
        farY: 165.6,
        nearX: 137.0,
        nearY: 165.8
      },
      {
        t: 0.56,
        plank: -0.35,
        sx: 137.0,
        sy: 117.0,
        toeX: 33.5,
        farX: 135.0,
        farY: 165.6,
        nearX: 137.0,
        nearY: 165.8
      },
      {
        t: 0.67,
        plank: -0.27,
        sx: 139.5,
        sy: 126.0,
        toeX: 33.5,
        farX: 137.5,
        farY: 165.6,
        nearX: 160.0,
        nearY: 160.0
      },
      {
        t: 0.76,
        plank: -0.205,
        sx: 142.0,
        sy: 133.5,
        toeX: 33.5,
        farX: 140.0,
        farY: 165.6,
        nearX: 166.0,
        nearY: 164.5
      },
      {
        t: 0.88,
        plank: -0.145,
        sx: 144.5,
        sy: 140.0,
        toeX: 33.5,
        farX: 168.5,
        farY: 164.5,
        nearX: 168.5,
        nearY: 164.5
      },
      {
        t: 1.0,
        plank: -0.145,
        sx: 144.5,
        sy: 140.0,
        toeX: 33.5,
        farX: 168.5,
        farY: 164.5,
        nearX: 168.5,
        nearY: 164.5
      }
    ];
    const st = this.sampleTimedKeyframes(udKFs, uNorm);
    const shoulderX = st.sx,
      shoulderY = st.sy;
    const hipX = shoulderX - Math.cos(st.plank) * L_TORSO;
    const hipY = shoulderY - Math.sin(st.plank) * L_TORSO;
    frame.torso = this.torsoFromHip(hipX, hipY, st.plank, 1, 0);

    const legBack = this.solveLegToePivot(hipX - 2, hipY, st.toeX - 2, 165, L_THIGH, L_SHIN, -1, 1);
    const legFront = this.solveLegToePivot(hipX, hipY, st.toeX, 165, L_THIGH, L_SHIN, -1, 1);
    const farArm = this.solveIK(
      shoulderX - 2,
      shoulderY,
      st.farX,
      st.farY,
      L_UPPER_ARM,
      L_FOREARM,
      1
    );
    const nearArm = this.solveIK(
      shoulderX,
      shoulderY,
      st.nearX,
      st.nearY,
      L_UPPER_ARM,
      L_FOREARM,
      1
    );

    addLimb(
      'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      farArm.jx,
      farArm.jy,
      farArm.ex,
      farArm.ey,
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
      'armF',
      'arm',
      shoulderX,
      shoulderY,
      nearArm.jx,
      nearArm.jy,
      nearArm.ex,
      nearArm.ey,
      '#38bdf8',
      '#38bdf8',
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'plank') {
    const toeX = 31.2,
      toeY = 165;
    const elbowX = 142,
      elbowY = 164;
    frame.torso = breathingPlank(this, timestamp, {
      spineAngle: -0.14,
      supportX: elbowX,
      supportY: elbowY,
      armLength: L_UPPER_ARM,
      toeX,
      toeY
    });
    const { hipX, hipY, shoulderX, shoulderY } = frame.torso;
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

    // Grounded forearms parallel to mat (exact segment lengths)
    const handX = elbowX + L_FOREARM,
      handY = elbowY;
    addLimb(
      'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      elbowX - 2,
      elbowY,
      handX - 2,
      handY,
      '#64748b',
      '#475569',
      4.8,
      'hand'
    );
    addLimb(
      'armF',
      'arm',
      shoulderX,
      shoulderY,
      elbowX,
      elbowY,
      handX,
      handY,
      '#38bdf8',
      '#38bdf8',
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'knee_plank') {
    const kneeX = 66,
      kneeY = 164;
    const plankAngle = -0.326;
    // Knees and elbows stay on the floor. The hips rise a little with each breath,
    // from a straight line, and the shoulders follow them.
    const elbowX = kneeX + Math.cos(plankAngle) * (L_THIGH + L_TORSO),
      elbowY = kneeY + Math.sin(plankAngle) * (L_THIGH + L_TORSO) + L_UPPER_ARM;
    const thighAngle = plankAngle - 0.03 * (1 + breathWave(timestamp));
    const hipX = kneeX + Math.cos(thighAngle) * L_THIGH;
    const hipY = kneeY + Math.sin(thighAngle) * L_THIGH;
    const shoulder = this.solveIK(hipX, hipY, elbowX, elbowY, L_TORSO, L_UPPER_ARM, -1);
    const spineAngle = Math.atan2(shoulder.jy - hipY, shoulder.jx - hipX);

    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0);
    const { shoulderX, shoulderY } = frame.torso;

    const handX = elbowX + L_FOREARM,
      handY = elbowY;

    const shinAngle = 3.82;
    const ankleX = kneeX + Math.cos(shinAngle) * L_SHIN;
    const ankleY = kneeY + Math.sin(shinAngle) * L_SHIN;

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
      'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      elbowX - 2,
      elbowY,
      handX - 2,
      handY,
      '#64748b',
      '#475569',
      4.8,
      'hand'
    );
    addLimb(
      'armF',
      'arm',
      shoulderX,
      shoulderY,
      elbowX,
      elbowY,
      handX,
      handY,
      '#38bdf8',
      '#38bdf8',
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'straight_arm_plank') {
    const toeX = 36.2,
      toeY = 165;
    const handX = 140,
      handY = 166;
    frame.torso = breathingPlank(this, timestamp, {
      spineAngle: -0.35,
      supportX: handX,
      supportY: handY,
      armLength: L_UPPER_ARM + L_FOREARM,
      toeX,
      toeY
    });
    const { hipX, hipY, shoulderX, shoulderY } = frame.torso;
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

    // Straight locked arms down to deck (exact segment lengths)
    const elbowX = this.lerp(shoulderX, handX, L_UPPER_ARM / (L_UPPER_ARM + L_FOREARM)),
      elbowY = this.lerp(shoulderY, handY, L_UPPER_ARM / (L_UPPER_ARM + L_FOREARM));
    addLimb(
      'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      elbowX - 2,
      elbowY,
      handX - 2,
      handY,
      '#64748b',
      '#475569',
      4.8,
      'hand'
    );
    addLimb(
      'armF',
      'arm',
      shoulderX,
      shoulderY,
      elbowX,
      elbowY,
      handX,
      handY,
      '#38bdf8',
      '#38bdf8',
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'side_plank') {
    frame.view = 'front';
    const isSecondSide = !wantLeft;
    frame.props.push({
      type: 'hud_badge',
      text: wantLeft ? 'LEFT SIDE' : 'RIGHT SIDE',
      second: wantLeft
    });

    const elbowX = 55,
      elbowY = 164;
    const handX = elbowX + L_FOREARM,
      handY = elbowY;
    const leftSX = elbowX,
      leftSY = elbowY - L_UPPER_ARM;
    const rightSX = leftSX + 7,
      rightSY = leftSY - 20;

    const midSX = (leftSX + rightSX) / 2;
    const midSY = (leftSY + rightSY) / 2;

    // Shoulders, hips and ankles share one straight line; the hips rise and sink with the breath
    const breathing = breathWave(timestamp);
    const bodyAngle = 0.3 + 0.024 * breathing;
    const midHX = midSX + Math.cos(bodyAngle) * L_TORSO;
    const midHY = midSY + Math.sin(bodyAngle) * L_TORSO;

    const leftHX = midHX - 3,
      leftHY = midHY + 7;
    const rightHX = midHX + 3,
      rightHY = midHY - 7;

    const topArmAngle = -Math.PI / 2 + 0.025 * breathing;
    const topArm = this.solveFK(rightSX, rightSY, topArmAngle, topArmAngle, L_UPPER_ARM, L_FOREARM);

    // Straight legs reaching the deck, with the top foot stacked on the bottom one
    const straightLeg = (hx, hy, footY) => {
      const angle = Math.asin((footY - hy) / (L_THIGH + L_SHIN));
      return this.solveFK(hx, hy, angle, angle, L_THIGH, L_SHIN);
    };
    const legB = straightLeg(leftHX, leftHY, 164);
    const legF = straightLeg(rightHX, rightHY, 159);

    frame.frontTorso = {
      leftShoulderX: leftSX,
      leftShoulderY: leftSY,
      rightShoulderX: rightSX,
      rightShoulderY: rightSY,
      leftHipX: leftHX,
      leftHipY: leftHY,
      rightHipX: rightHX,
      rightHipY: rightHY,
      headX: midSX - Math.cos(bodyAngle) * L_NECK,
      headY: midSY - Math.sin(bodyAngle) * L_NECK
    };

    // Supporting bottom arm grounded on deck
    addLimb(
      isSecondSide ? 'armF' : 'armB',
      'arm',
      leftSX,
      leftSY,
      elbowX,
      elbowY,
      handX,
      handY,
      '#64748b',
      '#475569',
      isSecondSide ? 5.2 : 5.0,
      'hand'
    );
    // Bottom & top stacked legs
    addLimb(
      isSecondSide ? 'legF' : 'legB',
      'leg',
      leftHX,
      leftHY,
      legB.jx,
      legB.jy,
      legB.ex,
      legB.ey,
      '#64748b',
      '#475569',
      isSecondSide ? 6.0 : 5.4,
      'foot_front'
    );
    addLimb(
      isSecondSide ? 'legB' : 'legF',
      'leg',
      rightHX,
      rightHY,
      legF.jx,
      legF.jy,
      legF.ex,
      legF.ey,
      '#bef264',
      '#94a3b8',
      isSecondSide ? 5.4 : 6.0,
      'foot_front'
    );
    // Top arm extended straight up to the ceiling
    addLimb(
      isSecondSide ? 'armB' : 'armF',
      'arm',
      rightSX,
      rightSY,
      topArm.jx,
      topArm.jy,
      topArm.ex,
      topArm.ey,
      '#38bdf8',
      '#38bdf8',
      isSecondSide ? 5.0 : 5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'lsit') {
    const hipX = 85,
      hipY = 145 + breath * 0.5;
    const spineAngle = -1.58; // Near vertical torso
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.05);
    const { shoulderX, shoulderY } = frame.torso;

    // Arms locked straight down to support blocks
    const elbowY = shoulderY + L_UPPER_ARM;
    const handY = elbowY + L_FOREARM;
    addLimb(
      'armB',
      'arm',
      shoulderX - 2,
      shoulderY,
      shoulderX - 2,
      elbowY,
      shoulderX - 2,
      handY,
      '#64748b',
      '#475569',
      5.0,
      'hand'
    );
    addLimb(
      'armF',
      'arm',
      shoulderX,
      shoulderY,
      shoulderX,
      elbowY,
      shoulderX,
      handY,
      '#38bdf8',
      '#38bdf8',
      5.4,
      'hand'
    );

    // Both legs extended straight out horizontally parallel to deck
    const legBack = this.solveFK(hipX - 2, hipY, 0, 0, L_THIGH, L_SHIN);
    const legFront = this.solveFK(hipX, hipY, 0, 0, L_THIGH, L_SHIN);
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

    frame.props.push({ type: 'parallettes', x: shoulderX, floorY: 168 });
    return frame;
  }
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const CORE_POSES = {
  situp,
  med_ball_situp: situp,
  vup: situp,
  tuck_up: situp,
  hollow_hold: situp,
  hollow_rock: situp,
  seated_twist: situp,
  med_ball_twist: situp,
  kb_twist: situp,
  db_twist: situp,
  glute_bridge: situp,
  bb_hip_thrust: situp,
  plank,
  straight_arm_plank: plank,
  knee_plank: plank,
  side_plank: plank,
  lsit: plank,
  plank_shoulder_tap: plank,
  plank_up_down: plank,
  db_plank_renegade_row: plank
};
