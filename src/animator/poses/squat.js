/**
 * Pose handlers: squat.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM } from '../constants.js';
import { sampleMotion } from './helpers.js';

// ===========================================================================
// 8. SQUAT FAMILY: AIR SQUAT, GOBLET, FRONT, BACK, OVERHEAD, PISTOL, JUMP SQUAT & WALL SIT
// ===========================================================================
export function squat(ctx) {
  const { poseType, timestamp, theta, p, wantLeft, frame, addLimb } = ctx;
  frame.floorY = 170;
  const ankleX = 96,
    ankleY = 166;

  if (poseType === 'wall_sit') {
    const breath = Math.sin(theta * 2) * 0.4;
    frame.props.push({ type: 'wall', x: 64, y1: 24, y2: 170 });
    const hipX = 72,
      hipY = 136 + breath * 0.3;
    frame.torso = this.torsoFromHip(hipX, hipY, -1.57, 1, 0.04);
    const { shoulderX, shoulderY } = frame.torso;

    const sitAnkleX = 104,
      sitAnkleY = 166;
    const legBack = this.solveIK(hipX - 2, hipY, sitAnkleX - 2, sitAnkleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, sitAnkleX, sitAnkleY, L_THIGH, L_SHIN, -1);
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

    const arm = this.solveIK(
      shoulderX,
      shoulderY,
      96,
      131 + breath * 0.3,
      L_UPPER_ARM,
      L_FOREARM,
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
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'jump_squat') {
    const jumpPeriod = 1500;
    const jumpNorm = (((timestamp % jumpPeriod) + jumpPeriod) % jumpPeriod) / jumpPeriod;
    const jsPts = [
      { hx: 70, hy: 139, spine: -1.18, ay: 165.8, ua: 0.72, fa: -0.15 },
      { hx: 82, hy: 120, spine: -1.38, ay: 165.8, ua: 1.55, fa: 1.35 },
      { hx: 96, hy: 100, spine: -1.55, ay: 162.0, ua: 2.15, fa: 1.8 },
      { hx: 96, hy: 77, spine: -1.55, ay: 137.0, ua: 1.7, fa: 1.45 },
      { hx: 96, hy: 100, spine: -1.55, ay: 162.0, ua: 1.3, fa: 0.9 },
      { hx: 80, hy: 125, spine: -1.32, ay: 165.8, ua: 0.9, fa: 0.2 },
      { hx: 70, hy: 139, spine: -1.18, ay: 165.8, ua: 0.72, fa: -0.15 }
    ];
    const s = this.sampleSpline(jsPts, jumpNorm);
    frame.torso = this.torsoFromHip(s.hx, s.hy, s.spine, 1, 0.1);
    const { shoulderX, shoulderY } = frame.torso;
    const legBack = this.solveIK(s.hx - 3, s.hy, ankleX - 3, s.ay, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(s.hx, s.hy, ankleX, s.ay, L_THIGH, L_SHIN, -1);
    const arm = this.solveFK(shoulderX, shoulderY, s.ua, s.fa, L_UPPER_ARM, L_FOREARM);

    addLimb(
      'legB',
      'leg',
      s.hx - 3,
      s.hy,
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
      s.hx,
      s.hy,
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
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'pistol_squat') {
    const pistolPeriod = 3800;
    const fullNorm = (((timestamp % pistolPeriod) + pistolPeriod) % pistolPeriod) / pistolPeriod;
    const isSecondLeg = fullNorm >= 0.5;
    const u = (fullNorm % 0.5) * 2;
    // Lift non-working leg forward -> deep pistol squat down & up -> return foot smoothly to floor
    const liftWave =
      u < 0.16
        ? 0.65 * this.smoothstep(u / 0.16)
        : u < 0.84
          ? 0.65 + 0.35 * Math.sin(((u - 0.16) / 0.68) * Math.PI)
          : 0.65 * (1 - this.smoothstep((u - 0.84) / 0.16));
    const squatWave =
      u >= 0.12 && u <= 0.88 ? 0.5 - 0.5 * Math.cos(((u - 0.12) / 0.76) * Math.PI * 2) : 0;

    const hipX = this.lerp(94, 70, squatWave);
    const hipY = this.lerp(104, 140, squatWave);
    const spineAngle = this.lerp(-1.53, -1.16, squatWave); // natural forward lean for 1-leg balance
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.14);
    const { shoulderX, shoulderY } = frame.torso;

    const workingLeg = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
    // Match standing leg geometry cleanly at u=0/1 so alternating legs plant together seamlessly
    const standLeg = this.solveIK(94, 104, ankleX, ankleY, L_THIGH, L_SHIN, -1);
    const standThigh = Math.atan2(standLeg.jy - 104, standLeg.jx - 94);
    const standShin = Math.atan2(standLeg.ey - standLeg.jy, standLeg.ex - standLeg.jx);
    const freeThighAngle = this.lerp(standThigh, -0.14, liftWave);
    const freeShinAngle = this.lerp(standShin, -0.06, liftWave);
    const freeLeg = this.solveFK(hipX, hipY, freeThighAngle, freeShinAngle, L_THIGH, L_SHIN);

    frame.props.push({
      type: 'hud_badge',
      text: isSecondLeg ? 'LEFT LEG' : 'RIGHT LEG',
      second: isSecondLeg
    });

    if (!isSecondLeg) {
      addLimb(
        'legB',
        'leg',
        hipX,
        hipY,
        freeLeg.jx,
        freeLeg.jy,
        freeLeg.ex,
        freeLeg.ey,
        '#38bdf8',
        '#38bdf8',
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
        workingLeg.jx,
        workingLeg.jy,
        workingLeg.ex,
        workingLeg.ey,
        '#bef264',
        '#94a3b8',
        6,
        'foot',
        1
      );
    } else {
      addLimb(
        'legB',
        'leg',
        hipX,
        hipY,
        workingLeg.jx,
        workingLeg.jy,
        workingLeg.ex,
        workingLeg.ey,
        '#38bdf8',
        '#38bdf8',
        5.6,
        'foot',
        1
      );
      addLimb(
        'legF',
        'leg',
        hipX,
        hipY,
        freeLeg.jx,
        freeLeg.jy,
        freeLeg.ex,
        freeLeg.ey,
        '#bef264',
        '#94a3b8',
        6,
        'foot',
        1,
        200
      );
    }

    const handX = this.lerp(shoulderX + 8, shoulderX + 45, Math.max(squatWave, liftWave * 0.35));
    const handY = this.lerp(shoulderY + 44, shoulderY + 6, Math.max(squatWave, liftWave * 0.35));
    const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
  } else {
    const isOHS =
      poseType === 'bb_overhead_squat' ||
      poseType === 'db_overhead_squat' ||
      poseType === 'kb_overhead_squat';
    const isBackSq = poseType === 'bb_back_squat';
    const hipX = this.lerp(94, isBackSq ? 67 : 70, p);
    const hipY = this.lerp(104, 139, p);
    const spineAngle = this.lerp(-1.53, isOHS ? -1.3 : isBackSq ? -1.1 : -1.2, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.12);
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

    if (poseType === 'goblet_squat') {
      // Cup kettlebell horns at upper chest/collarbone height with elbows tucked down
      const handX = shoulderX + 11;
      const handY = shoulderY + 2;
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
      frame.props.push({ type: 'kettlebell', x: shoulderX + 13, y: shoulderY + 9, r: 7.5 });
    } else if (poseType === 'db_front_squat') {
      // Dual hex dumbbells resting on the shoulders with forward-angled elbows
      const armB = this.solveFK(shoulderX - 2, shoulderY, 0.58, -2.15, L_UPPER_ARM, L_FOREARM);
      const armF = this.solveFK(shoulderX, shoulderY, 0.58, -2.15, L_UPPER_ARM, L_FOREARM);
      addLimb(
        'armB',
        'arm',
        shoulderX - 2,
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
    } else if (poseType === 'bb_front_squat') {
      // High horizontal Olympic front-rack elbows extending forward at chest height
      const arm = this.solveFK(shoulderX, shoulderY, 0.08, -2.85, L_UPPER_ARM, L_FOREARM);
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
      frame.props.push({ type: 'barbell_end', x: shoulderX + 6, y: shoulderY + 1, r: 9 });
    } else if (poseType === 'bb_back_squat') {
      // Barbell resting behind neck on upper traps; elbows tucked cleanly down below the bar
      const arm = this.solveIK(
        shoulderX,
        shoulderY,
        shoulderX - 4,
        shoulderY - 2,
        L_UPPER_ARM,
        L_FOREARM,
        -1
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
      frame.props.push({ type: 'barbell_end', x: shoulderX - 5, y: shoulderY - 3, r: 9.5 });
    } else if (poseType === 'bb_overhead_squat') {
      // Wide-grip snatch barbell locked straight overhead directly above midfoot
      const ohAngle = -1.56;
      const arm = this.solveFK(shoulderX, shoulderY, ohAngle, ohAngle, L_UPPER_ARM, L_FOREARM);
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
      frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 9.5 });
    } else if (poseType === 'db_overhead_squat' || poseType === 'kb_overhead_squat') {
      const isSecondArm = wantLeft;
      frame.props.push({
        type: 'hud_badge',
        text: isSecondArm ? 'LEFT ARM' : 'RIGHT ARM',
        second: isSecondArm
      });
      const ohAngle = -1.56;
      const workArm = this.solveFK(shoulderX, shoulderY, ohAngle, ohAngle, L_UPPER_ARM, L_FOREARM);
      const freeArm = this.solveIK(
        shoulderX - 2,
        shoulderY,
        shoulderX + 28,
        shoulderY + 16,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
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
        5,
        'hand'
      );
      addLimb(
        isSecondArm ? 'armB' : 'armF',
        'arm',
        shoulderX,
        shoulderY,
        workArm.jx,
        workArm.jy,
        workArm.ex,
        workArm.ey,
        '#38bdf8',
        '#38bdf8',
        5.4,
        'hand'
      );
      if (poseType === 'db_overhead_squat') {
        frame.props.push({
          type: isSecondArm ? 'dumbbell_far' : 'dumbbell_near',
          x: workArm.ex,
          y: workArm.ey
        });
      } else {
        frame.props.push({
          type: 'kettlebell',
          x: workArm.ex - 3.5,
          y: workArm.ey + 7.2,
          r: 7.2,
          midground: isSecondArm
        });
      }
    } else {
      const handX = this.lerp(shoulderX + 6, shoulderX + 44, p);
      const handY = this.lerp(shoulderY + 44, shoulderY + 4, p);
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
    }
  }
  return frame;
}

/** One rep of the step-forward lunge, including a short stand before the next leg steps. */
const STEP_LUNGE_MS = 2300;

/**
 * Step-forward lunge at `t` ms: the knee drives up as the weight falls forward, the heel
 * lands first, the hips sink until the rear knee nears the floor, then the front leg
 * pushes the body back and the foot returns.
 */
function steppingLunge(t) {
  const hips = sampleMotion(
    [
      { t: 0, hx: 63, hy: 104, spine: -1.55 },
      { t: 130, hx: 63, hy: 104, spine: -1.55 },
      { t: 430, hx: 73, hy: 105, spine: -1.5 },
      { t: 690, hx: 91, hy: 113, spine: -1.46 },
      { t: 1200, hx: 101, hy: 133, spine: -1.52 },
      { t: 1560, hx: 95, hy: 119, spine: -1.48 },
      { t: 1800, hx: 80, hy: 107, spine: -1.5 },
      { t: 2130, hx: 63, hy: 104, spine: -1.55 },
      { t: STEP_LUNGE_MS, hx: 63, hy: 104, spine: -1.55 }
    ],
    t
  );
  const front = sampleMotion(
    [
      { t: 0, fax: 63, fay: 166, stepSole: 0 },
      { t: 130, fax: 63, fay: 166, stepSole: 0 },
      { t: 260, fax: 68, fay: 158, stepSole: 0.45 },
      { t: 430, fax: 90, fay: 149, stepSole: 0.2 },
      { t: 600, fax: 121, fay: 156, stepSole: -0.25 },
      { t: 690, fax: 129, fay: 165, stepSole: -0.25 },
      { t: 780, fax: 130, fay: 166, stepSole: 0 },
      { t: 1500, fax: 130, fay: 166, stepSole: 0 },
      { t: 1620, fax: 127, fay: 160, stepSole: 0.4 },
      { t: 1800, fax: 105, fay: 154, stepSole: 0.3 },
      { t: 2030, fax: 67, fay: 163, stepSole: 0.05 },
      { t: 2130, fax: 63, fay: 166, stepSole: 0 },
      { t: STEP_LUNGE_MS, fax: 63, fay: 166, stepSole: 0 }
    ],
    t
  );
  // The rear toes stay planted while the heel lifts and comes back down
  const { rearSole } = sampleMotion(
    [
      { t: 0, rearSole: 0 },
      { t: 300, rearSole: 0 },
      { t: 690, rearSole: 0.6 },
      { t: 1200, rearSole: 1.1 },
      { t: 1560, rearSole: 0.75 },
      { t: 2000, rearSole: 0 },
      { t: STEP_LUNGE_MS, rearSole: 0 }
    ],
    t
  );
  return {
    ...hips,
    ...front,
    rearSole,
    rax: 72.5 - Math.cos(rearSole) * 10.5,
    ray: 166 - Math.sin(rearSole) * 10.5,
    toeLock: 0
  };
}

// ===========================================================================
// 10. LUNGES (STEP-FORWARD, STEP-BACK, BULGARIAN SPLIT SQUAT & JUMPING)
// ===========================================================================
export function lunge(ctx) {
  const { poseType, timestamp, p, wantLeft, frame, addLimb } = ctx;
  frame.floorY = 170;

  const isBulgarian =
    poseType === 'bulgarian_split_squat' ||
    poseType === 'kb_bulgarian_split_squat' ||
    poseType === 'db_bulgarian_split_squat' ||
    poseType === 'bb_bulgarian_split_squat';

  if (isBulgarian) {
    const isSecondLeg = wantLeft;
    const repP = p;

    const boxY = 144;
    frame.props.push({ type: 'plyo_box', x: 26, y: boxY, w: 30, h: 26 });
    frame.props.push({
      type: 'hud_badge',
      text: isSecondLeg ? 'LEFT LEG' : 'RIGHT LEG',
      second: isSecondLeg
    });
    const frontAnkleX = 114,
      frontAnkleY = 166;
    const rearToeX = 48,
      rearToeY = 141;

    const hipX = this.lerp(95, 92, repP);
    const hipY = this.lerp(108, 128, repP);
    const spineAngle = this.lerp(-1.46, -1.36, repP);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.08);
    const { shoulderX, shoulderY } = frame.torso;

    if (poseType === 'db_bulgarian_split_squat') {
      const handX = hipX + 2;
      const handY = shoulderY + 46;
      const armBack = this.solveIK(
        shoulderX - 2,
        shoulderY,
        handX - 2,
        handY,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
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
      frame.props.push({ type: 'dumbbell_far', x: armBack.ex, y: armBack.ey });
    }

    const rearLeg = this.solveLegToePivot(
      hipX - 2,
      hipY,
      rearToeX,
      rearToeY,
      L_THIGH,
      L_SHIN,
      -1,
      1
    );
    const frontLeg = this.solveIK(hipX, hipY, frontAnkleX, frontAnkleY, L_THIGH, L_SHIN, -1);
    const rearName = isSecondLeg ? 'legF' : 'legB';
    const frontName = isSecondLeg ? 'legB' : 'legF';
    addLimb(
      rearName,
      'leg',
      hipX - 2,
      hipY,
      rearLeg.jx,
      rearLeg.jy,
      rearLeg.ex,
      rearLeg.ey,
      '#64748b',
      '#475569',
      isSecondLeg ? 6 : 5.4,
      'foot',
      1,
      200
    );
    addLimb(
      frontName,
      'leg',
      hipX,
      hipY,
      frontLeg.jx,
      frontLeg.jy,
      frontLeg.ex,
      frontLeg.ey,
      '#bef264',
      '#94a3b8',
      isSecondLeg ? 5.4 : 6,
      'foot',
      1
    );

    if (poseType === 'kb_bulgarian_split_squat') {
      const handX = shoulderX + 13;
      const handY = shoulderY + 12;
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
      frame.props.push({ type: 'kettlebell', x: handX + 1, y: handY + 3, r: 7.2 });
    } else if (poseType === 'db_bulgarian_split_squat') {
      const handX = hipX + 2;
      const handY = shoulderY + 46;
      const armFront = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
    } else if (poseType === 'bb_bulgarian_split_squat') {
      const handX = shoulderX + 11;
      const handY = shoulderY + 5;
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
      frame.props.push({ type: 'barbell_end', x: shoulderX + 7, y: shoulderY + 2, r: 9.5 });
    } else {
      const handX = this.lerp(shoulderX + 6, shoulderX + 24, repP);
      const handY = this.lerp(shoulderY + 43, shoulderY + 18, repP);
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
    }
    return frame;
  }

  if (
    poseType === 'stepping_lunge' ||
    poseType === 'step_back_lunge' ||
    poseType === 'db_walking_lunge' ||
    poseType === 'kb_rack_lunge' ||
    poseType === 'bb_front_rack_lunge'
  ) {
    const isStepForward = poseType === 'stepping_lunge';
    const lungeCycleMs = isStepForward ? STEP_LUNGE_MS * 2 : 3800;
    const cycleT = ((timestamp % lungeCycleMs) + lungeCycleMs) % lungeCycleMs;
    const fullNorm = cycleT / lungeCycleMs;
    const isSecondLeg = fullNorm >= 0.5;
    const repNorm = (fullNorm % 0.5) * 2;
    const isSmoothRack =
      poseType === 'db_walking_lunge' ||
      poseType === 'kb_rack_lunge' ||
      poseType === 'bb_front_rack_lunge';

    let st;
    if (isSmoothRack) {
      const rackPts = [
        { hx: 75, hy: 104, spine: -1.54, fax: 76, fay: 166, rax: 74, ray: 166, toeLock: 0 },
        { hx: 87, hy: 107, spine: -1.52, fax: 106, fay: 158, rax: 74, ray: 161, toeLock: 0.4 },
        { hx: 98, hy: 114, spine: -1.5, fax: 126, fay: 166, rax: 74, ray: 159, toeLock: 1 },
        { hx: 100, hy: 131, spine: -1.52, fax: 126, fay: 166, rax: 74, ray: 159, toeLock: 1 },
        { hx: 95, hy: 112, spine: -1.5, fax: 122, fay: 165, rax: 74, ray: 161, toeLock: 0.7 },
        { hx: 82, hy: 106, spine: -1.53, fax: 96, fay: 158, rax: 74, ray: 166, toeLock: 0 }
      ];
      st = this.sampleSpline(rackPts, repNorm);
    } else if (isStepForward) {
      st = steppingLunge(cycleT % STEP_LUNGE_MS);
    } else {
      const lungeKF = [
        {
          hx: 124,
          hy: 104,
          spine: -1.54,
          fax: 126,
          fay: 166,
          rax: 124,
          ray: 166,
          toeLock: 0
        },
        {
          hx: 112,
          hy: 108,
          spine: -1.52,
          fax: 126,
          fay: 166,
          rax: 96,
          ray: 152,
          toeLock: 0.4
        },
        { hx: 101, hy: 114, spine: -1.5, fax: 126, fay: 166, rax: 74, ray: 158, toeLock: 1 },
        { hx: 101, hy: 133, spine: -1.52, fax: 126, fay: 166, rax: 74, ray: 158, toeLock: 1 },
        {
          hx: 106,
          hy: 112,
          spine: -1.5,
          fax: 126,
          fay: 166,
          rax: 84,
          ray: 154,
          toeLock: 0.3
        },
        { hx: 118, hy: 106, spine: -1.53, fax: 126, fay: 166, rax: 112, ray: 154, toeLock: 0 }
      ];
      st = this.sampleKeyframes(lungeKF, repNorm);
    }
    frame.torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0);
    const { shoulderX, shoulderY } = frame.torso;

    frame.props.push({
      type: 'hud_badge',
      text: isSecondLeg ? 'LEFT LEAD' : 'RIGHT LEAD',
      second: isSecondLeg
    });

    if (poseType === 'db_walking_lunge') {
      const armBack = this.solveIK(
        shoulderX - 2,
        shoulderY,
        st.hx,
        shoulderY + 46,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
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
      frame.props.push({ type: 'dumbbell_far', x: armBack.ex, y: armBack.ey });
    } else if (poseType === 'kb_rack_lunge') {
      const lungeDepth = Math.max(0, (st.hy - 104) / 28);
      const freeHandX = this.lerp(shoulderX + 6, shoulderX + 18, lungeDepth);
      const freeHandY = this.lerp(shoulderY + 42, shoulderY + 26, lungeDepth);
      const freeArm = this.solveIK(
        shoulderX - 2,
        shoulderY,
        freeHandX,
        freeHandY,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
      addLimb(
        'armB',
        'arm',
        shoulderX - 2,
        shoulderY,
        freeArm.jx,
        freeArm.jy,
        freeArm.ex,
        freeArm.ey,
        '#64748b',
        '#475569',
        5,
        'hand'
      );
    }

    let targetRax = st.rax;
    let targetRay = st.ray;
    if (st.toeLock > 0.01) {
      const pivotLeg = this.solveLegToePivot(st.hx, st.hy, 74, 167, L_THIGH, L_SHIN, -1, 1);
      targetRax = this.lerp(st.rax, pivotLeg.ex, st.toeLock);
      targetRay = this.lerp(st.ray, pivotLeg.ey, st.toeLock);
    }

    const stepLeg = this.solveIK(st.hx, st.hy, st.fax, st.fay, L_THIGH, L_SHIN, -1);
    const anchorLeg = this.solveIK(st.hx, st.hy, targetRax, targetRay, L_THIGH, L_SHIN, -1);
    const rearSurf =
      st.toeLock > 0.05 ? this.lerp(frame.floorY, 200, Math.min(1, st.toeLock)) : null;

    const addLeg = (name, leg, color1, color2, width, surfaceY, sole) =>
      addLimb(
        name,
        'leg',
        st.hx,
        st.hy,
        leg.jx,
        leg.jy,
        leg.ex,
        leg.ey,
        color1,
        color2,
        width,
        'foot',
        1,
        surfaceY,
        0,
        0,
        0,
        0,
        sole ?? null
      );
    if (!isSecondLeg) {
      addLeg('legB', anchorLeg, '#38bdf8', '#38bdf8', 5.5, rearSurf, st.rearSole);
      addLeg('legF', stepLeg, '#bef264', '#94a3b8', 6, null, st.stepSole);
    } else {
      addLeg('legB', stepLeg, '#38bdf8', '#38bdf8', 5.8, null, st.stepSole);
      addLeg('legF', anchorLeg, '#bef264', '#94a3b8', 6, rearSurf, st.rearSole);
    }

    if (poseType === 'db_walking_lunge') {
      const armFront = this.solveIK(
        shoulderX,
        shoulderY,
        st.hx + 2,
        shoulderY + 46,
        L_UPPER_ARM,
        L_FOREARM,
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
        5.4,
        'hand'
      );
      frame.props.push({ type: 'dumbbell_near', x: armFront.ex, y: armFront.ey });
    } else if (poseType === 'kb_rack_lunge') {
      const arm = this.solveFK(shoulderX, shoulderY, 1.15, -1.45, L_UPPER_ARM, L_FOREARM);
      addLimb(
        'armF',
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
      frame.props.push({ type: 'kettlebell', x: arm.ex - 5, y: arm.ey + 7.2, r: 7.2 });
    } else if (poseType === 'bb_front_rack_lunge') {
      const arm = this.solveFK(shoulderX, shoulderY, 0.48, -2.68, L_UPPER_ARM, L_FOREARM);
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
      frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 9 });
    } else {
      const lungeDepth = Math.max(0, (st.hy - 104) / 30);
      const handX = this.lerp(shoulderX + 6, shoulderX + 26, lungeDepth);
      const handY = this.lerp(shoulderY + 43, shoulderY + 14, lungeDepth);
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
  } else {
    // Jumping Lunge: split lunge bottom -> explosive leg drive (feet push off floor) -> vertical flight & scissor switch -> deep landing absorption
    const jlPeriod = 2400;
    const norm = (((timestamp % jlPeriod) + jlPeriod) % jlPeriod) / jlPeriod;
    const isRep2 = norm >= 0.5;
    const u = isRep2 ? (norm - 0.5) / 0.5 : norm / 0.5;
    frame.props.push({
      type: 'hud_badge',
      text: isRep2 ? 'LEFT LEAD' : 'RIGHT LEAD',
      second: isRep2
    });

    let hx = 96,
      hy,
      ax1,
      ay1,
      ax2,
      ay2,
      armUA,
      armFA;
    const posFrontX = 120,
      posBackX = 72;

    if (u < 0.22) {
      // Phase 1: Explosive Leg Drive! Feet STAY ON FLOOR while hips drive up & knees extend forcefully
      const t = this.smoothstep(u / 0.22);
      hy = this.lerp(132, 104, t);
      const f1X = isRep2 ? posBackX : posFrontX;
      const f2X = isRep2 ? posFrontX : posBackX;
      ax1 = f1X;
      ay1 = 166;
      ax2 = f2X;
      ay2 = 166;
      armUA = this.lerp(1.25, 0.45, t);
      armFA = armUA - 1.25;
    } else if (u < 0.72) {
      // Phase 2: Aerial Flight & Scissor Switch in mid-air
      const t = (u - 0.22) / 0.5;
      const st = this.smoothstep(t);
      const parabola = 4 * t * (1 - t);
      hy = this.lerp(104, 104, t) - 20 * parabola; // apex at 84 in the air!
      const start1X = isRep2 ? posBackX : posFrontX;
      const end1X = isRep2 ? posFrontX : posBackX;
      const start2X = isRep2 ? posFrontX : posBackX;
      const end2X = isRep2 ? posBackX : posFrontX;

      ax1 = this.lerp(start1X, end1X, st);
      ax2 = this.lerp(start2X, end2X, st);
      const airLift = 26 * parabola;
      ay1 = 166 - airLift;
      ay2 = 166 - airLift;
      armUA = this.lerp(0.45, 1.25, st);
      armFA = armUA - 1.25;
    } else {
      // Phase 3: Touchdown & Deep Absorption
      const t = this.smoothstep((u - 0.72) / 0.28);
      hy = this.lerp(104, 132, t);
      const f1X = isRep2 ? posFrontX : posBackX;
      const f2X = isRep2 ? posBackX : posFrontX;
      ax1 = f1X;
      ay1 = 166;
      ax2 = f2X;
      ay2 = 166;
      armUA = this.lerp(1.25, 1.25, t);
      armFA = armUA - 1.25;
    }

    frame.torso = this.torsoFromHip(hx, hy, -1.54, 1, 0);
    const { shoulderX, shoulderY } = frame.torso;

    const legFront = this.solveIK(hx, hy, ax1, ay1, L_THIGH, L_SHIN, -1);
    const legBack = this.solveIK(hx - 2, hy, ax2, ay2, L_THIGH, L_SHIN, -1);
    const arm = this.solveFK(shoulderX, shoulderY, armUA, armFA, L_UPPER_ARM, L_FOREARM);

    addLimb(
      'legB',
      'leg',
      hx - 2,
      hy,
      legBack.jx,
      legBack.jy,
      legBack.ex,
      legBack.ey,
      '#64748b',
      '#475569',
      5.5,
      'foot',
      1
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
      5,
      'hand'
    );
  }
  return frame;
}

// ===========================================================================
// 24. COSSACK SQUATS, HIGH KNEES, BROAD JUMPS & BEAR CRAWLS
// ===========================================================================
export function cossackSquat(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.view = 'front';
  frame.floorY = 170;
  const cycleMs = 3800;
  const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;
  const shift = Math.sin(uNorm * Math.PI * 2); // -1 (left) .. 0 .. +1 (right)
  const absShift = Math.abs(shift);

  frame.props.push({
    type: 'hud_badge',
    text: shift < 0 ? 'LEFT SHIFT' : 'RIGHT SHIFT',
    second: shift < 0
  });
  const midHX = 100 + shift * 29;
  const midHY = 112 + absShift * 38;
  const leanX = -shift * 4;
  const midSX = midHX + leanX;
  const midSY = midHY - Math.sqrt(L_TORSO * L_TORSO - leanX * leanX);
  frame.frontTorso = {
    leftShoulderX: midSX - 13,
    rightShoulderX: midSX + 13,
    shoulderY: midSY,
    leftHipX: midHX - 9,
    rightHipX: midHX + 9,
    hipY: midHY,
    headX: midSX + leanX * 0.25,
    headY: midSY - 14
  };

  const solveCossackLeg = (hx, hy, ax, ay, isLeft, squatAmt, z1) => {
    const dx = ax - hx,
      dy = ay - hy;
    const dist2d = Math.hypot(dx, dy);
    const maxD2 = Math.sqrt(Math.max(1, 64 * 64 - z1 * z1)) - 0.15;
    let cdx = dx,
      cdy = dy,
      cdist = dist2d;
    if (cdist > maxD2) {
      cdx = (dx / dist2d) * maxD2;
      cdy = (dy / dist2d) * maxD2;
      cdist = maxD2;
    }
    const mx = hx + cdx * 0.5,
      my = hy + cdy * 0.5;
    if (squatAmt <= 0.0001) {
      const jz = z1 * 0.5;
      const dz1 = jz - z1;
      const segMaxXY = Math.sqrt(Math.max(1, L_THIGH * L_THIGH - dz1 * dz1));
      const hMax = Math.sqrt(Math.max(0, segMaxXY * segMaxXY - (cdist * 0.5) ** 2));
      const ux = cdx / cdist,
        uy = cdy / cdist;
      const sign = isLeft ? 1 : -1;
      return {
        jx: mx + sign * -uy * hMax,
        jy: my + sign * ux * hMax,
        jz,
        ex: hx + cdx,
        ey: hy + cdy,
        z1
      };
    }
    const stand = this.solveFrontLeg(hx, hy, ax, ay, isLeft);
    const outX = isLeft ? -6 : 6;
    const w = this.smoothstep(squatAmt);
    let jx = this.lerp(stand.jx, ax + outX, w);
    let jy = this.lerp(stand.jy, 138, w);
    for (let pass = 0; pass < 3; pass++) {
      const d1 = Math.hypot(jx - hx, jy - hy);
      if (d1 > 31.6) {
        jx = hx + ((jx - hx) / d1) * 31.6;
        jy = hy + ((jy - hy) / d1) * 31.6;
      }
      const d2 = Math.hypot(jx - ax, jy - ay);
      if (d2 > 31.6) {
        jx = ax + ((jx - ax) / d2) * 31.6;
        jy = ay + ((jy - ay) / d2) * 31.6;
      }
    }
    const d1sq = (jx - hx) ** 2 + (jy - hy) ** 2;
    const d2sq = (ax - jx) ** 2 + (ay - jy) ** 2;
    const jz = Math.sqrt(Math.max(0, L_SHIN * L_SHIN - d2sq));
    const reqZ1 = jz - Math.sqrt(Math.max(0, L_THIGH * L_THIGH - d1sq));
    return { jx, jy, jz, ex: hx + cdx, ey: hy + cdy, z1: reqZ1 };
  };

  const rightSquat = Math.max(0, shift);
  const leftSquat = Math.max(0, -shift);
  let legL, legR;
  if (rightSquat >= leftSquat) {
    legR = solveCossackLeg(midHX + 9, midHY, 136, 166, false, rightSquat, 0);
    legL = solveCossackLeg(midHX - 9, midHY, 64, 166, true, 0, legR.z1);
  } else {
    legL = solveCossackLeg(midHX - 9, midHY, 64, 166, true, leftSquat, 0);
    legR = solveCossackLeg(midHX + 9, midHY, 136, 166, false, 0, legL.z1);
  }
  addLimb(
    'legL',
    'leg',
    midHX - 9,
    midHY,
    legL.jx,
    legL.jy,
    legL.ex,
    legL.ey,
    '#bef264',
    '#94a3b8',
    6,
    'foot_front',
    1,
    null,
    legL.z1,
    legL.jz,
    0
  );
  addLimb(
    'legR',
    'leg',
    midHX + 9,
    midHY,
    legR.jx,
    legR.jy,
    legR.ex,
    legR.ey,
    '#bef264',
    '#94a3b8',
    6,
    'foot_front',
    1,
    null,
    legR.z1,
    legR.jz,
    0
  );

  const handY = midSY + 24 - absShift * 14;
  const armL = this.solveFrontArm(midSX - 13, midSY, midSX - 8 + absShift * 3, handY, true);
  const armR = this.solveFrontArm(midSX + 13, midSY, midSX + 8 - absShift * 3, handY, false);
  addLimb(
    'armL',
    'arm',
    midSX - 13,
    midSY,
    armL.jx,
    armL.jy,
    armL.ex,
    armL.ey,
    '#38bdf8',
    '#38bdf8',
    5.2,
    'hand'
  );
  addLimb(
    'armR',
    'arm',
    midSX + 13,
    midSY,
    armR.jx,
    armR.jy,
    armR.ex,
    armR.ey,
    '#38bdf8',
    '#38bdf8',
    5.2,
    'hand'
  );
  return frame;
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const SQUAT_POSES = {
  squat,
  goblet_squat: squat,
  db_front_squat: squat,
  bb_front_squat: squat,
  bb_back_squat: squat,
  bb_overhead_squat: squat,
  db_overhead_squat: squat,
  kb_overhead_squat: squat,
  jump_squat: squat,
  wall_sit: squat,
  pistol_squat: squat,
  stepping_lunge: lunge,
  step_back_lunge: lunge,
  db_walking_lunge: lunge,
  kb_rack_lunge: lunge,
  bb_front_rack_lunge: lunge,
  bulgarian_split_squat: lunge,
  kb_bulgarian_split_squat: lunge,
  db_bulgarian_split_squat: lunge,
  bb_bulgarian_split_squat: lunge,
  jumping_lunge: lunge,
  cossack_squat: cossackSquat
};
