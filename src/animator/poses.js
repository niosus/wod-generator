/**
 * Pure 2D Skeletal Kinematics Pose Computation
 * Computes pure skeleton frames for all WODROLL movements
 */
import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM, L_NECK } from './constants.js';
import { KinematicMath } from './math.js';
import { createPoseContext } from './poses/helpers.js';
import { POSES } from './poses/index.js';

function _computePose(poseType, timestamp, options = null) {
  const ctx = createPoseContext(poseType, timestamp, options);
  const { periodMs, normT, theta, p, wantLeft, frame, addLimb } = ctx;

  const handler = POSES.get(poseType);
  if (handler) {
    const result = handler.call(this, ctx);
    if (result !== undefined) return result;
  }

  // ===========================================================================
  // 15. MOUNTAIN CLIMBERS (SIDE VIEW - RIGID 46px SPINE & REAR FOOT ON FLOOR)
  // ===========================================================================
  if (poseType === 'mountain_climber') {
    frame.floorY = 170;
    const handX = 138,
      handY = 164;
    const hipX = 91,
      hipY = 134;
    const spineAngle = -0.38; // Solid high-plank spine -> shoulder at (133.7, 116.9)
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, -0.08);
    const { shoulderX, shoulderY } = frame.torso;

    const climberPeriod = 1100;
    const p = (((timestamp % climberPeriod) + climberPeriod) % climberPeriod) / climberPeriod;
    let leg1X, leg1Y, leg2X, leg2Y;
    const backX = 35,
      backY = 164;
    const frontX = 88,
      frontY = 146;

    if (p < 0.3) {
      leg1X = frontX;
      leg1Y = frontY;
      leg2X = backX;
      leg2Y = backY;
    } else if (p < 0.5) {
      const u = this.smoothstep((p - 0.3) / 0.2);
      leg1X = this.lerp(frontX, backX, u);
      leg1Y = this.lerp(frontY, backY, u);
      leg2X = this.lerp(backX, frontX, u);
      leg2Y = this.lerp(backY, frontY, u);
    } else if (p < 0.8) {
      leg1X = backX;
      leg1Y = backY;
      leg2X = frontX;
      leg2Y = frontY;
    } else {
      const u = this.smoothstep((p - 0.8) / 0.2);
      leg1X = this.lerp(backX, frontX, u);
      leg1Y = this.lerp(backY, frontY, u);
      leg2X = this.lerp(frontX, backX, u);
      leg2Y = this.lerp(frontY, backY, u);
    }

    const legBack = this.solveIK(hipX - 2, hipY, leg2X, leg2Y, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, leg1X, leg1Y, L_THIGH, L_SHIN, -1);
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
      5.5,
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

  // ===========================================================================
  // 16. BOX JUMPS & BOX STEP-UPS (SIDE VIEW)
  // ===========================================================================
  if (poseType === 'box_jump' || poseType === 'box_step_up') {
    frame.floorY = 170;
    frame.props.push({ type: 'plyo_box', x: 118, y: 122, w: 52, h: 48 });

    if (poseType === 'box_step_up') {
      const stepPeriod = 3800;
      const norm = (((timestamp % stepPeriod) + stepPeriod) % stepPeriod) / stepPeriod;
      const isRep2 = norm >= 0.5;
      const u = isRep2 ? (norm - 0.5) / 0.5 : norm / 0.5;
      frame.props.push({
        type: 'hud_badge',
        text: isRep2 ? 'LEFT LEAD' : 'RIGHT LEAD',
        second: isRep2
      });

      let hx, hy, spine, bax, bay, fax, fay, ua, fa;
      if (u < 0.25) {
        // Phase 1: Step lead foot up onto box top (134, 118)
        const t = this.smoothstep(u / 0.25);
        hx = this.lerp(72, 80, t);
        hy = this.lerp(104, 106, t);
        spine = this.lerp(-1.52, -1.38, t);
        if (!isRep2) {
          bax = 70;
          bay = 166;
          fax = this.lerp(74, 134, t);
          fay = this.lerp(166, 118, t) - 16 * Math.sin(t * Math.PI);
        } else {
          fax = 74;
          fay = 166;
          bax = this.lerp(70, 134, t);
          bay = this.lerp(166, 118, t) - 16 * Math.sin(t * Math.PI);
        }
        ua = this.lerp(1.48, 1.25, t);
        fa = this.lerp(1.3, 0.95, t);
      } else if (u < 0.5) {
        // Phase 2: Drive up through heel to full standing lockout on box
        const t = this.smoothstep((u - 0.25) / 0.25);
        hx = this.lerp(80, 134, t);
        hy = this.lerp(106, 60, t);
        spine = this.lerp(-1.38, -1.55, t);
        if (!isRep2) {
          fax = 134;
          fay = 118;
          bax = this.lerp(70, 128, t);
          bay = this.lerp(166, 118, t) - 18 * Math.sin(t * Math.PI);
        } else {
          bax = 134;
          bay = 118;
          fax = this.lerp(74, 128, t);
          fay = this.lerp(166, 118, t) - 18 * Math.sin(t * Math.PI);
        }
        ua = this.lerp(1.25, 1.48, t);
        fa = this.lerp(0.95, 1.3, t);
      } else if (u < 0.75) {
        // Phase 3: Step trailing foot back down to floor
        const t = this.smoothstep((u - 0.5) / 0.25);
        hx = this.lerp(134, 80, t);
        hy = this.lerp(60, 106, t);
        spine = this.lerp(-1.55, -1.38, t);
        if (!isRep2) {
          fax = 134;
          fay = 118;
          bax = this.lerp(128, 70, t);
          bay = this.lerp(118, 166, t) - 16 * Math.sin(t * Math.PI);
        } else {
          bax = 134;
          bay = 118;
          fax = this.lerp(128, 74, t);
          fay = this.lerp(118, 166, t) - 16 * Math.sin(t * Math.PI);
        }
        ua = this.lerp(1.48, 1.25, t);
        fa = this.lerp(1.3, 0.95, t);
      } else {
        // Phase 4: Return lead foot to floor
        const t = this.smoothstep((u - 0.75) / 0.25);
        hx = this.lerp(80, 72, t);
        hy = this.lerp(106, 104, t);
        spine = this.lerp(-1.38, -1.52, t);
        if (!isRep2) {
          bax = 70;
          bay = 166;
          fax = this.lerp(134, 74, t);
          fay = this.lerp(118, 166, t) - 16 * Math.sin(t * Math.PI);
        } else {
          fax = 74;
          fay = 166;
          bax = this.lerp(134, 70, t);
          bay = this.lerp(118, 166, t) - 16 * Math.sin(t * Math.PI);
        }
        ua = this.lerp(1.25, 1.48, t);
        fa = this.lerp(0.95, 1.3, t);
      }

      frame.torso = this.torsoFromHip(hx, hy, spine, 1, 0.08);
      const { shoulderX, shoulderY } = frame.torso;

      const activeSurfaceYB = bax >= 116 ? 122 : 170;
      const activeSurfaceYF = fax >= 116 ? 122 : 170;
      const legBack = this.solveIK(hx - 2, hy, bax, bay, L_THIGH, L_SHIN, -1);
      const legFront = this.solveIK(hx, hy, fax, fay, L_THIGH, L_SHIN, -1);
      const arm = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);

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
        5.4,
        'foot',
        1,
        activeSurfaceYB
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
        1,
        activeSurfaceYF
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

    let hx, hy, spine, ax, ay, ua, fa;
    if (normT < 0.16) {
      // Phase 1: Countermovement Crouch & Arm Backswing on Floor
      const u = this.smoothstep(normT / 0.16);
      hx = this.lerp(72, 58, u);
      hy = this.lerp(106, 126, u);
      spine = this.lerp(-1.48, -1.08, u);
      ax = 74;
      ay = 166;
      ua = this.lerp(1.42, 1.95, u);
      fa = this.lerp(1.12, 1.65, u);
    } else if (normT < 0.28) {
      // Phase 2: Explosive Triple-Extension Push-Off on Floor!
      const u = this.smoothstep((normT - 0.16) / 0.12);
      hx = this.lerp(58, 78, u);
      hy = this.lerp(126, 103, u);
      spine = this.lerp(-1.08, -1.44, u);
      ax = 74;
      ay = this.lerp(166, 163, u);
      ua = this.lerp(1.95, -0.32, u);
      fa = this.lerp(1.65, -0.95, u);
    } else if (normT < 0.5) {
      // Phase 3: Continuous Ballistic Parabolic Flight Onto Box
      const u = (normT - 0.28) / 0.22;
      const su = this.smoothstep(u);
      const parabola = 4 * u * (1 - u);
      hx = this.lerp(78, 130, u);
      hy = this.lerp(103, 84, u) - 24 * parabola;
      spine = this.lerp(-1.44, -1.24, su);
      ax = this.lerp(74, 140, su);
      ay = this.lerp(163, 118, su) - 36 * parabola;
      ua = this.lerp(-0.32, 0.35, su);
      fa = this.lerp(-0.95, -0.45, su);
    } else if (normT < 0.68) {
      // Phase 4: Soft Catch on Box -> Stand Tall to Lockout on Box
      const u = this.smoothstep((normT - 0.5) / 0.18);
      hx = this.lerp(130, 140, u);
      hy = this.lerp(84, 60, u);
      spine = this.lerp(-1.24, -1.55, u);
      ax = 140;
      ay = 118;
      ua = this.lerp(0.35, 1.48, u);
      fa = this.lerp(-0.45, 1.32, u);
    } else if (normT < 0.74) {
      // Phase 5a: Countermovement dip on box to prepare for backward jump
      const u = this.smoothstep((normT - 0.68) / 0.06);
      hx = this.lerp(140, 138, u);
      hy = this.lerp(60, 68, u);
      spine = this.lerp(-1.55, -1.48, u);
      ax = this.lerp(140, 138, u);
      ay = 118;
      ua = this.lerp(1.48, 1.75, u);
      fa = this.lerp(1.32, 1.45, u);
    } else if (normT < 0.88) {
      // Phase 5b: Ballistic Jump Down off the box: pop UP & BACK off box edge into flight!
      const t = (normT - 0.74) / 0.14;
      hx = this.lerp(138, 74, t);
      hy = 125.7 * t * t - 77.7 * t + 68;
      ay = 125.7 * t * t - 77.7 * t + 118;
      ax = this.lerp(138, 74, t);
      spine = this.lerp(-1.48, -1.42, t);
      ua = this.lerp(1.75, 1.25, t);
      fa = this.lerp(1.45, 0.85, t);
    } else {
      // Phase 6: Absorb Floor Landing with deep knee flexion & reset
      const u = this.smoothstep((normT - 0.88) / 0.12);
      hx = this.lerp(74, 72, u);
      hy = this.lerp(106, 106, u) + 12 * Math.sin(u * Math.PI);
      spine = this.lerp(-1.42, -1.48, u);
      ax = 74;
      ay = 166;
      ua = this.lerp(1.25, 1.42, u);
      fa = this.lerp(0.85, 1.12, u);
    }

    frame.torso = this.torsoFromHip(hx, hy, spine, 1, 0.08);
    const { shoulderX, shoulderY } = frame.torso;

    // Surface under foot is box top (122) when over the box (x >= 116), else floor (170)
    const activeSurfaceY = ax >= 116 ? 122 : 170;
    const legBack = this.solveIK(hx - 2, hy, ax - 2, ay, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hx, hy, ax, ay, L_THIGH, L_SHIN, -1);
    const arm = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);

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
      5.4,
      'foot',
      1,
      activeSurfaceY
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
      1,
      activeSurfaceY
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

  // ===========================================================================
  // 17. SINGLE-UNDERS vs DOUBLE-UNDERS (FRONT VIEW) & SHUTTLE RUN (SIDE VIEW)
  // ===========================================================================
  if (poseType === 'single_unders' || poseType === 'double_unders' || poseType === 'jump_rope') {
    frame.view = 'front';
    frame.floorY = 170;
    const isDoubleUnder = poseType === 'double_unders';
    const ropeRepMs = isDoubleUnder ? 640 : 500;
    const repT = (((timestamp % ropeRepMs) + ropeRepMs) % ropeRepMs) / ropeRepMs;
    const ropePhase = isDoubleUnder
      ? (repT - 0.5) * Math.PI * 4 + Math.PI - 0.55 * Math.sin((repT - 0.5) * Math.PI * 2)
      : (repT - 0.5) * Math.PI * 2;

    const maxJumpPx = isDoubleUnder ? 24 : 15;
    const dip = isDoubleUnder ? 10 : 6;
    const baseHipY = 102.5; // 63.5px above footY=166 -> full leg extension at takeoff
    let hipY;
    let footY = 166;

    if (repT < 0.2) {
      // Phase 1: Grounded Push-Off — straighten legs to full extension while feet stay on floor
      const u = repT / 0.2;
      hipY = this.lerp(baseHipY + dip, baseHipY, u * u);
    } else if (repT < 0.8) {
      // Phase 2: Ballistic Parabolic Flight — launch after full extension
      const u = (repT - 0.2) / 0.6;
      const jumpHeight = maxJumpPx * 4 * u * (1 - u);
      hipY = baseHipY - jumpHeight;
      footY = 166 - jumpHeight;
    } else {
      // Phase 3: Landing Absorption — feet plant and knees flex to absorb impact
      const u = (repT - 0.8) / 0.2;
      const absCurve = 1 - (1 - u) * (1 - u);
      hipY = this.lerp(baseHipY, baseHipY + dip, absCurve);
    }

    const shoulderY = hipY - L_TORSO;
    const leftShoulderX = 86,
      rightShoulderX = 114;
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

    // Tucked-elbow jump rope mechanics:
    // Upper arms hang down tucked close beside the ribs (jx ≈ 80 and 120) while forearms
    // angle outward (~50°) to the wrists/handles (ex ≈ 59 and 141) with small circular wrist orbits!
    const uaL = 1.82 + Math.cos(ropePhase) * 0.04;
    const faL = 2.66 + Math.sin(ropePhase) * 0.12;
    const uaR = Math.PI - uaL;
    const faR = Math.PI - faL;

    const armL = this.solveFK(leftShoulderX, shoulderY, uaL, faL, L_UPPER_ARM, L_FOREARM);
    const armR = this.solveFK(rightShoulderX, shoulderY, uaR, faR, L_UPPER_ARM, L_FOREARM);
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

    const legL = this.solveFrontLeg(leftHipX, hipY, leftHipX, footY, true);
    const legR = this.solveFrontLeg(rightHipX, hipY, rightHipX, footY, false);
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

    frame.props.push({
      type: 'jump_rope',
      isDoubleUnder,
      ropePhase,
      leftHandX: armL.ex,
      rightHandX: armR.ex,
      handY: armL.ey
    });
    return frame;
  }

  // ===========================================================================
  // 18. JUMPING JACKS (FRONT VIEW)
  // ===========================================================================
  if (poseType === 'jumping_jacks') {
    frame.view = 'front';
    frame.floorY = 170;

    // 1.2s per jumping jack (2 reps per 2.4s period):
    // Two distinct airborne hops (closed->wide and wide->closed) separated by brief
    // grounded landing/rebound phases so feet never slide across the floor.
    const repT = (normT * 2) % 1;
    let jumpHeight = 0;
    let dip = 0;
    let spreadWave = 0;
    let legExtend = 0;

    if (repT < 0.12) {
      dip = 2.0 * (0.5 + 0.5 * Math.cos((repT / 0.12) * Math.PI));
      spreadWave = 0;
    } else if (repT < 0.42) {
      const u = (repT - 0.12) / 0.3;
      jumpHeight = 11.5 * 4 * u * (1 - u);
      spreadWave = this.smoothstep(u);
      legExtend = 2.0 * Math.sin(u * Math.PI);
    } else if (repT < 0.58) {
      const u = (repT - 0.42) / 0.16;
      dip = 2.0 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2));
      spreadWave = 1;
    } else if (repT < 0.88) {
      const u = (repT - 0.58) / 0.3;
      jumpHeight = 11.5 * 4 * u * (1 - u);
      spreadWave = 1 - this.smoothstep(u);
      legExtend = 2.0 * Math.sin(u * Math.PI);
    } else {
      dip = 2.0 * (0.5 + 0.5 * Math.cos(((1 - repT) / 0.12) * Math.PI));
      spreadWave = 0;
    }

    const armWave = 0.5 - 0.5 * Math.cos(repT * Math.PI * 2);

    const shoulderY = 59 - jumpHeight + dip;
    const hipY = shoulderY + L_TORSO;
    const leftShoulderX = 86,
      rightShoulderX = 114;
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

    const footSpread = this.lerp(8, 28, spreadWave);
    const footY = 166 - jumpHeight + legExtend;
    const footLX = 100 - footSpread;
    const footRX = 100 + footSpread;

    const legL = this.solveFrontLeg(leftHipX, hipY, footLX, footY, true);
    const legR = this.solveFrontLeg(rightHipX, hipY, footRX, footY, false);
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

    // Arms sweep wide laterally outward from sides to clapping overhead
    const uaL = this.lerp(1.74, Math.PI + 1.45, armWave);
    const faL = this.lerp(1.74, Math.PI + 1.98, armWave);
    const uaR = Math.PI - uaL;
    const faR = Math.PI - faL;
    const armL = this.solveFK(leftShoulderX, shoulderY, uaL, faL, L_UPPER_ARM, L_FOREARM);
    const armR = this.solveFK(rightShoulderX, shoulderY, uaR, faR, L_UPPER_ARM, L_FOREARM);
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

    return frame;
  }

  // ===========================================================================
  // 21. LOADED CARRIES: FARMER'S, SUITCASE & OVERHEAD WALKING CARRIES
  // ===========================================================================
  if (
    poseType === 'db_farmers_carry' ||
    poseType === 'kb_farmers_carry' ||
    poseType === 'kb_suitcase_carry' ||
    poseType === 'db_suitcase_carry' ||
    poseType === 'kb_overhead_carry' ||
    poseType === 'db_overhead_carry'
  ) {
    frame.floorY = 170;
    const walkPeriod = 1150;
    const wNorm = (((timestamp % walkPeriod) + walkPeriod) % walkPeriod) / walkPeriod;
    const wPhase = wNorm * Math.PI * 2;
    frame.props.push({ type: 'march_track', timestamp: (timestamp / walkPeriod) * (80 / 0.22) });

    const hipX = 94;
    const hipY = 104.5 + Math.cos(wPhase * 2) * 1.4;
    frame.torso = this.torsoFromHip(hipX, hipY, -1.53, 1, 0.04);
    const { shoulderX, shoulderY } = frame.torso;

    const walkLegKFs = [
      { thigh: 1.25, shin: 1.32 },
      { thigh: 1.48, shin: 1.54 },
      { thigh: 1.68, shin: 1.72 },
      { thigh: 1.92, shin: 2.04 },
      { thigh: 1.54, shin: 2.26 },
      { thigh: 1.22, shin: 1.64 }
    ];
    const lkF = this.sampleSpline(walkLegKFs, wNorm);
    const lkB = this.sampleSpline(walkLegKFs, wNorm + 0.5);
    const legB = this.solveFK(hipX - 2, hipY, lkB.thigh, lkB.shin, L_THIGH, L_SHIN);
    const legF = this.solveFK(hipX, hipY, lkF.thigh, lkF.shin, L_THIGH, L_SHIN);

    if (poseType === 'kb_overhead_carry' || poseType === 'db_overhead_carry') {
      frame.props.push({
        type: 'hud_badge',
        text: wantLeft ? 'LEFT ARM' : 'RIGHT ARM',
        second: wantLeft
      });
      const ohArm = this.solveFK(shoulderX, shoulderY, -1.56, -1.56, L_UPPER_ARM, L_FOREARM);
      const freeSwing = Math.sin(wPhase) * 0.14;
      const freeArm = this.solveFK(
        shoulderX - 2,
        shoulderY,
        1.56 - freeSwing,
        1.46 - freeSwing,
        L_UPPER_ARM,
        L_FOREARM
      );
      addLimb(
        wantLeft ? 'armF' : 'armB',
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
        'legB',
        'leg',
        hipX - 2,
        hipY,
        legB.jx,
        legB.jy,
        legB.ex,
        legB.ey,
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
        legF.jx,
        legF.jy,
        legF.ex,
        legF.ey,
        '#bef264',
        '#94a3b8',
        6,
        'foot',
        1
      );
      addLimb(
        wantLeft ? 'armB' : 'armF',
        'arm',
        shoulderX,
        shoulderY,
        ohArm.jx,
        ohArm.jy,
        ohArm.ex,
        ohArm.ey,
        '#38bdf8',
        '#38bdf8',
        5.4,
        'hand'
      );
      if (poseType === 'db_overhead_carry') {
        frame.props.push({ type: 'dumbbell_near', x: ohArm.ex, y: ohArm.ey, midground: wantLeft });
      } else {
        frame.props.push({
          type: 'kettlebell',
          x: ohArm.ex - 3.2,
          y: ohArm.ey + 7.2,
          r: 7.5,
          midground: wantLeft
        });
      }
    } else if (poseType === 'kb_suitcase_carry' || poseType === 'db_suitcase_carry') {
      frame.props.push({
        type: 'hud_badge',
        text: wantLeft ? 'LEFT HAND' : 'RIGHT HAND',
        second: wantLeft
      });
      const holdArm = this.solveFK(shoulderX, shoulderY, 1.56, 1.56, L_UPPER_ARM, L_FOREARM);
      const freeSwing = Math.sin(wPhase) * 0.16;
      const freeArm = this.solveFK(
        shoulderX - 2,
        shoulderY,
        1.56 - freeSwing,
        1.46 - freeSwing,
        L_UPPER_ARM,
        L_FOREARM
      );
      addLimb(
        wantLeft ? 'armF' : 'armB',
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
        'legB',
        'leg',
        hipX - 2,
        hipY,
        legB.jx,
        legB.jy,
        legB.ex,
        legB.ey,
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
        legF.jx,
        legF.jy,
        legF.ex,
        legF.ey,
        '#bef264',
        '#94a3b8',
        6,
        'foot',
        1
      );
      addLimb(
        wantLeft ? 'armB' : 'armF',
        'arm',
        shoulderX,
        shoulderY,
        holdArm.jx,
        holdArm.jy,
        holdArm.ex,
        holdArm.ey,
        '#38bdf8',
        '#38bdf8',
        5.4,
        'hand'
      );
      if (poseType === 'db_suitcase_carry') {
        frame.props.push({
          type: 'dumbbell_near',
          x: holdArm.ex,
          y: holdArm.ey,
          midground: wantLeft
        });
      } else {
        frame.props.push({
          type: 'kettlebell',
          x: holdArm.ex,
          y: holdArm.ey + 7.5,
          r: 7.5,
          midground: wantLeft
        });
      }
    } else {
      const sway = Math.sin(wPhase) * 0.04;
      const armB = this.solveFK(
        shoulderX - 2,
        shoulderY,
        1.56 - sway,
        1.56 - sway,
        L_UPPER_ARM,
        L_FOREARM
      );
      const armF = this.solveFK(
        shoulderX,
        shoulderY,
        1.56 + sway,
        1.56 + sway,
        L_UPPER_ARM,
        L_FOREARM
      );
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
      if (poseType === 'kb_farmers_carry') {
        frame.props.push({
          type: 'kettlebell',
          x: armB.ex,
          y: armB.ey + 7.5,
          r: 7.5,
          midground: true
        });
      } else {
        frame.props.push({ type: 'dumbbell_far', x: armB.ex, y: armB.ey });
      }
      addLimb(
        'legB',
        'leg',
        hipX - 2,
        hipY,
        legB.jx,
        legB.jy,
        legB.ex,
        legB.ey,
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
        legF.jx,
        legF.jy,
        legF.ex,
        legF.ey,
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
        armF.jx,
        armF.jy,
        armF.ex,
        armF.ey,
        '#38bdf8',
        '#38bdf8',
        5.4,
        'hand'
      );
      if (poseType === 'kb_farmers_carry') {
        frame.props.push({
          type: 'kettlebell',
          x: armF.ex,
          y: armF.ey + 7.5,
          r: 7.5,
          midground: false
        });
      } else {
        frame.props.push({ type: 'dumbbell_near', x: armF.ex, y: armF.ey });
      }
    }
    return frame;
  }

  // ===========================================================================
  // 23. BOX JUMP-OVERS, BAR-FACING BURPEES & WALL WALKS (SIDE VIEW)
  // ===========================================================================
  if (poseType === 'box_jump_over') {
    frame.floorY = 170;
    frame.props.push({ type: 'plyo_box', x: 80, y: 130, w: 40, h: 40 });
    const cycleMs = 4200;
    const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;
    const isRep2 = uNorm >= 0.5;
    const u = isRep2 ? (uNorm - 0.5) / 0.5 : uNorm / 0.5;

    let hx, hy, spine, ax, ay, ua, fa;
    if (u < 0.12) {
      const s = this.smoothstep(u / 0.12);
      hx = this.lerp(54, 46, s);
      hy = this.lerp(103, 124, s);
      spine = this.lerp(-1.55, -1.08, s);
      ax = 54;
      ay = 166;
      ua = this.lerp(1.48, 1.92, s);
      fa = this.lerp(1.3, 1.65, s);
    } else if (u < 0.24) {
      const w = (u - 0.12) / 0.12;
      const e = w * w * (2 - w);
      hx = this.lerp(46, 66, e);
      hy = this.lerp(124, 94, e);
      spine = this.lerp(-1.08, -1.34, e);
      ax = this.lerp(54, 58, e);
      ay = this.lerp(166, 158, e);
      ua = this.lerp(1.92, 0.05, e);
      fa = this.lerp(1.65, -0.35, e);
    } else if (u < 0.42) {
      // Pure Newtonian parabolic flight onto box top (zero pauses)
      const f = (u - 0.24) / 0.18;
      hx = this.lerp(66, 94, f);
      hy = this.lerp(94, 96, f) - 4 * 24 * f * (1 - f);
      spine = this.lerp(-1.34, -1.2, f);
      ax = this.lerp(58, 100, f);
      ay = this.lerp(158, 126, f) - 4 * 32 * f * (1 - f);
      ua = this.lerp(0.05, 0.85, f);
      fa = this.lerp(-0.35, 0.15, f);
    } else if (u < 0.56) {
      // Planted feet on box (ax=100, ay=126) absorbing impact then pushing off
      const c = (u - 0.42) / 0.14;
      if (c < 0.5) {
        const s = this.smoothstep(c / 0.5);
        hx = this.lerp(94, 96, s);
        hy = this.lerp(96, 102, s);
        spine = this.lerp(-1.2, -1.24, s);
        ax = 100;
        ay = 126;
        ua = this.lerp(0.85, 1.25, s);
        fa = this.lerp(0.15, 0.75, s);
      } else {
        const s = (c - 0.5) / 0.5;
        const e = s * s;
        hx = this.lerp(96, 102, e);
        hy = this.lerp(102, 86, e);
        spine = this.lerp(-1.24, -1.32, e);
        ax = this.lerp(100, 102, e);
        ay = this.lerp(126, 123, e);
        ua = this.lerp(1.25, 0.82, e);
        fa = this.lerp(0.75, 0.22, e);
      }
    } else if (u < 0.78) {
      // Pure Newtonian parabolic drop off box onto far floor (zero pauses)
      const f = (u - 0.56) / 0.22;
      hx = this.lerp(102, 140, f);
      hy = this.lerp(86, 118, f) - 4 * 16 * f * (1 - f);
      spine = this.lerp(-1.32, -1.22, f);
      ax = this.lerp(102, 146, f);
      ay = this.lerp(123, 166, f) - 4 * 26 * f * (1 - f);
      ua = this.lerp(0.82, 0.9, f);
      fa = this.lerp(0.22, 0.4, f);
    } else if (u < 0.94) {
      const d = (u - 0.78) / 0.16;
      if (d < 0.35) {
        const s = this.smoothstep(d / 0.35);
        hx = this.lerp(140, 142, s);
        hy = this.lerp(118, 125, s);
        spine = this.lerp(-1.22, -1.28, s);
        ax = 146;
        ay = 166;
        ua = this.lerp(0.9, 1.05, s);
        fa = this.lerp(0.4, 0.6, s);
      } else {
        const s = this.smoothstep((d - 0.35) / 0.65);
        hx = this.lerp(142, 146, s);
        hy = this.lerp(125, 103, s);
        spine = this.lerp(-1.28, -1.55, s);
        ax = 146;
        ay = 166;
        ua = this.lerp(1.05, 1.48, s);
        fa = this.lerp(0.6, 1.3, s);
      }
    } else {
      hx = 146;
      hy = 103;
      spine = -1.55;
      ax = 146;
      ay = 166;
      ua = 1.48;
      fa = 1.3;
    }

    const fd = isRep2 ? -1 : 1;
    if (isRep2) {
      hx = 200 - hx;
      ax = 200 - ax;
      spine = -Math.PI - spine;
      ua = Math.PI - ua;
      fa = Math.PI - fa;
    }
    frame.torso = this.torsoFromHip(hx, hy, spine, fd, 0.08 * fd);
    const { shoulderX, shoulderY } = frame.torso;

    const surf = ax >= 78 && ax <= 122 ? 130 : 170;
    const kneeBend = fd > 0 ? -1 : 1;
    const legBack = this.solveIK(hx - 2 * fd, hy, ax - 2 * fd, ay, L_THIGH, L_SHIN, kneeBend);
    const legFront = this.solveIK(hx, hy, ax, ay, L_THIGH, L_SHIN, kneeBend);
    const arm = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);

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
      fd,
      surf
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
      fd,
      surf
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

  if (poseType === 'high_knees') {
    frame.floorY = 170;
    const hkPeriod = 840;
    const hkNorm = (((timestamp % hkPeriod) + hkPeriod) % hkPeriod) / hkPeriod;
    const hipX = 95;
    // Brief airborne bounce (duty factor 40%) with foot planted stationary at x=95 (zero ground sliding!)
    const hipY = 102.5 + 3.0 * Math.cos((hkNorm * 4 - 0.8) * Math.PI);
    frame.torso = this.torsoFromHip(hipX, hipY, -1.52, 1, -0.04);
    const { shoulderX, shoulderY } = frame.torso;

    const evalHKFoot = (uRaw, baseX) => {
      const u = ((uRaw % 1) + 1) % 1;
      if (u < 0.4) return { ax: baseX, ay: 166 };
      const t = (u - 0.4) / 0.6;
      const lift = Math.sin(Math.PI * t);
      return {
        // Place ankle forward under the raised knee so IK drives the thigh & knee UP above hip level (~y=90)
        // rather than kicking the heel backward like a butt-kick, while still planting cleanly back at baseX
        ax: baseX + 16 * lift,
        ay: 166 - 46 * lift
      };
    };
    const fF = evalHKFoot(hkNorm, 95);
    const fB = evalHKFoot(hkNorm + 0.5, 93);

    const legF = this.solveIK(hipX, hipY, fF.ax, fF.ay, L_THIGH, L_SHIN, -1);
    const legB = this.solveIK(hipX - 2, hipY, fB.ax, fB.ay, L_THIGH, L_SHIN, -1);

    // Opposite running arms synced with knee peak (peak at u=0.70, contact at u=0.20)
    const armPhase = (((hkNorm - 0.7) % 1) + 1) % 1;
    const swing = 0.5 - 0.5 * Math.cos(armPhase * Math.PI * 2);
    const armF = this.solveFK(
      shoulderX,
      shoulderY,
      this.lerp(2.14, 0.92, swing),
      this.lerp(0.58, -0.48, swing),
      L_UPPER_ARM,
      L_FOREARM
    );
    const armB = this.solveFK(
      shoulderX - 2,
      shoulderY,
      this.lerp(0.92, 2.14, swing),
      this.lerp(-0.48, 0.58, swing),
      L_UPPER_ARM,
      L_FOREARM
    );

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
      4.8,
      'hand'
    );
    addLimb(
      'legB',
      'leg',
      hipX - 2,
      hipY,
      legB.jx,
      legB.jy,
      legB.ex,
      legB.ey,
      '#64748b',
      '#475569',
      5.5,
      'foot',
      1
    );
    addLimb(
      'legF',
      'leg',
      hipX,
      hipY,
      legF.jx,
      legF.jy,
      legF.ex,
      legF.ey,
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
      armF.jx,
      armF.jy,
      armF.ex,
      armF.ey,
      '#38bdf8',
      '#38bdf8',
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'broad_jump') {
    frame.floorY = 170;
    frame.props.push({ type: 'jump_lines' });
    const cycleMs = 3600;
    const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;
    const isRep2 = uNorm >= 0.5;
    const u = isRep2 ? (uNorm - 0.5) / 0.5 : uNorm / 0.5;

    let hx, hy, spine, ax, ay, ua, fa;
    if (u < 0.14) {
      const s = this.smoothstep(u / 0.14);
      hx = this.lerp(50, 42, s);
      hy = this.lerp(104, 126, s);
      spine = this.lerp(-1.52, -0.96, s);
      ax = 50;
      ay = 166;
      ua = this.lerp(1.48, 2.02, s);
      fa = this.lerp(1.32, 1.78, s);
    } else if (u < 0.28) {
      const w = (u - 0.14) / 0.14;
      const e = w * w * (2 - w);
      hx = this.lerp(42, 68, e);
      hy = this.lerp(126, 96, e);
      spine = this.lerp(-0.96, -1.14, e);
      ax = this.lerp(50, 54, e);
      ay = this.lerp(166, 158, e);
      ua = this.lerp(2.02, 0.02, e);
      fa = this.lerp(1.78, -0.35, e);
    } else if (u < 0.62) {
      // Pure Newtonian parabolic broad jump (zero pauses in the air)
      const f = (u - 0.28) / 0.34;
      hx = this.lerp(68, 140, f);
      hy = this.lerp(96, 114, f) - 4 * 28 * f * (1 - f);
      spine = this.lerp(-1.14, -1.08, f);
      ax = this.lerp(54, 150, f);
      ay = this.lerp(158, 166, f) - 4 * 36 * f * (1 - f);
      ua = this.lerp(0.02, 0.72, f);
      fa = this.lerp(-0.35, 0.22, f);
    } else if (u < 0.94) {
      const d = (u - 0.62) / 0.32;
      if (d < 0.3) {
        const s = this.smoothstep(d / 0.3);
        hx = this.lerp(140, 142, s);
        hy = this.lerp(114, 124, s);
        spine = this.lerp(-1.08, -1.12, s);
        ax = 150;
        ay = 166;
        ua = this.lerp(0.72, 0.85, s);
        fa = this.lerp(0.22, 0.35, s);
      } else {
        const s = this.smoothstep((d - 0.3) / 0.7);
        hx = this.lerp(142, 150, s);
        hy = this.lerp(124, 104, s);
        spine = this.lerp(-1.12, -1.52, s);
        ax = 150;
        ay = 166;
        ua = this.lerp(0.85, 1.48, s);
        fa = this.lerp(0.35, 1.32, s);
      }
    } else {
      hx = 150;
      hy = 104;
      spine = -1.52;
      ax = 150;
      ay = 166;
      ua = 1.48;
      fa = 1.32;
    }

    const fd = isRep2 ? -1 : 1;
    if (isRep2) {
      hx = 200 - hx;
      ax = 200 - ax;
      spine = -Math.PI - spine;
      ua = Math.PI - ua;
      fa = Math.PI - fa;
    }
    frame.torso = this.torsoFromHip(hx, hy, spine, fd, 0.06 * fd);
    const { shoulderX, shoulderY } = frame.torso;
    const kneeBend = fd > 0 ? -1 : 1;
    const legBack = this.solveIK(hx - 2 * fd, hy, ax - 2 * fd, ay, L_THIGH, L_SHIN, kneeBend);
    const legFront = this.solveIK(hx, hy, ax, ay, L_THIGH, L_SHIN, kneeBend);
    const arm = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);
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
      5.2,
      'hand'
    );
    return frame;
  }

  if (poseType === 'bear_crawl') {
    frame.floorY = 170;
    const crawlPeriod = 1000;
    const cNorm = (((timestamp % crawlPeriod) + crawlPeriod) % crawlPeriod) / crawlPeriod;
    // Match ground track speed (40px per 1000ms) cleanly to stance foot/hand travel (20px per half-cycle)
    frame.props.push({ type: 'march_track', timestamp: timestamp * (0.04 / 0.22) });

    const hipX = 76;
    const hipY = 123 - Math.cos(cNorm * Math.PI * 4) * 1.2;
    frame.torso = this.torsoFromHip(hipX, hipY, -0.02, 1, -0.28);
    const { shoulderX, shoulderY } = frame.torso;

    // Feet behind hips so thighs drop steeply downward and knees hover cleanly ~2-3 inches above deck
    const legCrawlKFs = [
      { ax: 58, ay: 165 },
      { ax: 48, ay: 165 },
      { ax: 38, ay: 165 },
      { ax: 48, ay: 155 }
    ];
    const armCrawlKFs = [
      { wx: 136, wy: 166 },
      { wx: 126, wy: 166 },
      { wx: 116, wy: 166 },
      { wx: 126, wy: 156 }
    ];
    // Contralateral crawl: front leg syncs with back arm
    const fLegP = this.sampleSpline(legCrawlKFs, cNorm);
    const bLegP = this.sampleSpline(legCrawlKFs, cNorm + 0.5);
    const fArmP = this.sampleSpline(armCrawlKFs, cNorm + 0.5);
    const bArmP = this.sampleSpline(armCrawlKFs, cNorm);

    const legB = this.solveIK(hipX - 2, hipY, bLegP.ax, bLegP.ay, L_THIGH, L_SHIN, -1);
    const legF = this.solveIK(hipX, hipY, fLegP.ax, fLegP.ay, L_THIGH, L_SHIN, -1);
    const armB = this.solveIK(
      shoulderX - 2,
      shoulderY,
      bArmP.wx,
      bArmP.wy,
      L_UPPER_ARM,
      L_FOREARM,
      1
    );
    const armF = this.solveIK(shoulderX, shoulderY, fArmP.wx, fArmP.wy, L_UPPER_ARM, L_FOREARM, 1);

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
    addLimb(
      'legB',
      'leg',
      hipX - 2,
      hipY,
      legB.jx,
      legB.jy,
      legB.ex,
      legB.ey,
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
      legF.jx,
      legF.jy,
      legF.ex,
      legF.ey,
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
      armF.jx,
      armF.jy,
      armF.ex,
      armF.ey,
      '#38bdf8',
      '#38bdf8',
      5.4,
      'hand'
    );
    return frame;
  }

  // Default / 'run': ATHLETIC RUNNING (SIDE VIEW) - POWERFUL CYCLOID STRIDE & HIGH FLIGHT
  frame.floorY = 170;
  const runPeriod = 800;
  const runNorm = (((timestamp % runPeriod) + runPeriod) % runPeriod) / runPeriod;
  const phase = runNorm * Math.PI * 2;

  const bounce = Math.cos(phase * 2) * 3.5;
  const hipX = 92;
  const hipY = 104.5 - bounce;
  const spineAngle = -1.36; // 12-degree athletic running forward lean
  frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, -0.18);
  const { shoulderX, shoulderY } = frame.torso;

  frame.props.push({ type: 'run_track', timestamp });

  const runLegKFs = [
    { thigh: 0.58, shin: 2.1 }, // 0.00: High Knee Drive (exact reference match)
    { thigh: 1.05, shin: 1.48 }, // 0.17: Swing down toward strike
    { thigh: 1.32, shin: 1.85 }, // 0.33: Mid-stance cushion
    { thigh: 2.12, shin: 2.32 }, // 0.50: Push-off extension behind
    { thigh: 1.62, shin: 2.95 }, // 0.67: Heel recovery under glute
    { thigh: 1.0, shin: 2.5 } // 0.83: Knee drive forward
  ];

  const runArmKFs = [
    { upper: 2.22, forearm: 0.7 }, // 0.00: Back arm pumping back/down
    { upper: 1.85, forearm: 0.4 }, // 0.17: Arm swinging forward
    { upper: 1.35, forearm: -0.1 }, // 0.33: Passing torso
    { upper: 0.82, forearm: -0.48 }, // 0.50: Front arm high punch at chest (exact reference match)
    { upper: 1.25, forearm: -0.15 }, // 0.67: Rebounding downward
    { upper: 1.8, forearm: 0.35 } // 0.83: Swinging backward
  ];

  const lkF = this.sampleSpline(runLegKFs, runNorm);
  const lkB = this.sampleSpline(runLegKFs, runNorm + 0.5);

  const akF = this.sampleSpline(runArmKFs, runNorm);
  const akB = this.sampleSpline(runArmKFs, runNorm + 0.5);

  const legF = this.solveFK(hipX, hipY, lkF.thigh, lkF.shin, L_THIGH, L_SHIN);
  const legB = this.solveFK(hipX - 2, hipY, lkB.thigh, lkB.shin, L_THIGH, L_SHIN);

  const armF = this.solveFK(shoulderX, shoulderY, akF.upper, akF.forearm, L_UPPER_ARM, L_FOREARM);
  const armB = this.solveFK(
    shoulderX - 2,
    shoulderY,
    akB.upper,
    akB.forearm,
    L_UPPER_ARM,
    L_FOREARM
  );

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
    4.8,
    'hand'
  );
  addLimb(
    'legB',
    'leg',
    hipX - 2,
    hipY,
    legB.jx,
    legB.jy,
    legB.ex,
    legB.ey,
    '#64748b',
    '#475569',
    5.5,
    'foot',
    1
  );
  addLimb(
    'legF',
    'leg',
    hipX,
    hipY,
    legF.jx,
    legF.jy,
    legF.ex,
    legF.ey,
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
    armF.jx,
    armF.jy,
    armF.ex,
    armF.ey,
    '#38bdf8',
    '#38bdf8',
    5.2,
    'hand'
  );
  return frame;
}

// -------------------------------------------------------------------------
// BIOMECHANICAL INVARIANT VALIDATOR
// Samples every pose across its full (up to 2-rep) cycle and asserts:
//  1. Rigid bone lengths (torso, neck, thigh, shin, upper arm, forearm)
//  2. No body part penetrates the floor (or the plyo box)
//  3. Frame-to-frame continuity (no IK branch flips / joint teleports)

function computePose(poseType, timestamp, options = null) {
  const context = this && typeof this.lerp === 'function' ? this : KinematicMath;
  return _computePose.call(context, poseType, timestamp, options);
}
export { computePose };
