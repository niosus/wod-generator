/**
 * Pose handlers: hinge.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM } from '../constants.js';

// ===========================================================================
// 12. KETTLEBELL / DUMBBELL / BARBELL HINGE, RDL, ROWS, CLEANS & SNATCH
// ===========================================================================
export function swingHingeRow(ctx) {
  const { poseType, timestamp, normT, theta, p, wantLeft, frame, addLimb } = ctx;
  frame.floorY = 170;
  const ankleX = 92,
    ankleY = 166;

  if (
    poseType === 'rfe_rdl' ||
    poseType === 'kb_rfe_rdl' ||
    poseType === 'db_rfe_rdl' ||
    poseType === 'bb_rfe_rdl'
  ) {
    const isSecondLeg = wantLeft;
    const repP = p;

    frame.props.push({ type: 'plyo_box', x: 26, y: 146, w: 30, h: 24 });
    frame.props.push({
      type: 'hud_badge',
      text: isSecondLeg ? 'LEFT LEG' : 'RIGHT LEG',
      second: isSecondLeg
    });
    const frontAnkleX = 106,
      frontAnkleY = 166;
    const rearToeX = 48,
      rearToeY = 143;

    const hipX = this.lerp(94, 86, repP);
    const hipY = this.lerp(108, 112, repP);
    const spineAngle = this.lerp(-1.52, -0.22, repP);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.12 * repP);
    const { shoulderX, shoulderY } = frame.torso;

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

    const handX = shoulderX - 4 * repP;
    const handY = shoulderY + 47;
    if (poseType === 'db_rfe_rdl') {
      const armBack = this.solveIK(
        shoulderX - 2,
        shoulderY,
        handX - 2,
        handY,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
      const armFront = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
    } else {
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
      const armName = poseType === 'kb_rfe_rdl' && isSecondLeg ? 'armB' : 'arm';
      addLimb(
        armName,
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
      if (poseType === 'kb_rfe_rdl') {
        frame.props.push({
          type: 'kettlebell',
          x: arm.ex,
          y: arm.ey + 7.5,
          r: 7.5,
          midground: isSecondLeg
        });
      } else if (poseType === 'bb_rfe_rdl') {
        frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 9.5 });
      }
    }
    return frame;
  }

  if (
    poseType === 'kb_rdl' ||
    poseType === 'db_rdl' ||
    poseType === 'bb_rdl' ||
    poseType === 'bb_good_morning'
  ) {
    const isGM = poseType === 'bb_good_morning';
    const hipX = this.lerp(90, isGM ? 68 : 72, p);
    const hipY = this.lerp(105, isGM ? 111 : 113, p);
    const spineAngle = this.lerp(-1.53, isGM ? -0.08 : -0.24, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.14 * p);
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

    if (isGM) {
      const arm = this.solveFK(
        shoulderX,
        shoulderY,
        spineAngle + 3.76,
        spineAngle + 0.24,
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
        4.8,
        'hand'
      );
      frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 9.5 });
      return frame;
    }

    const handX = this.lerp(shoulderX + 2, shoulderX - 10, p);
    const handY = shoulderY + 47;

    if (poseType === 'db_rdl') {
      const armBack = this.solveIK(
        shoulderX - 2,
        shoulderY,
        handX - 2,
        handY,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
      const armFront = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
    } else {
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
      if (poseType === 'kb_rdl') {
        frame.props.push({ type: 'kettlebell', x: arm.ex, y: arm.ey + 7.5, r: 7.5 });
      } else {
        frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 9.5 });
      }
    }
    return frame;
  }

  if (poseType === 'db_bent_row' || poseType === 'kb_bent_row' || poseType === 'bb_bent_row') {
    const hipX = 72,
      hipY = 114;
    const spineAngle = -0.52; // Fixed flat-back hinge
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.15);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hipX - 3, hipY, ankleX - 3, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);

    if (poseType === 'db_bent_row') {
      frame.props.push({
        type: 'hud_badge',
        text: p >= 0.5 ? 'RIGHT ARM' : 'LEFT ARM',
        second: p < 0.5
      });
      const farPull = 0.5 + 0.5 * Math.cos(theta);
      const farHandX = this.lerp(shoulderX + 2, 88, farPull);
      const farHandY = this.lerp(shoulderY + 45, 104, farPull);
      const farArm = this.solveIK(
        shoulderX - 2,
        shoulderY,
        farHandX,
        farHandY,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );

      const nearHandX = this.lerp(shoulderX + 4, 90, p);
      const nearHandY = this.lerp(shoulderY + 46, 105, p);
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
      frame.props.push({ type: 'dumbbell_far', x: farArm.ex, y: farArm.ey });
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
        5.5,
        'hand'
      );
      frame.props.push({ type: 'dumbbell_near', x: nearArm.ex, y: nearArm.ey });
    } else {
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

      if (poseType === 'kb_bent_row') {
        const isSecondRowArm = wantLeft;
        const repP = p;
        frame.props.push({
          type: 'hud_badge',
          text: isSecondRowArm ? 'LEFT ARM' : 'RIGHT ARM',
          second: isSecondRowArm
        });

        const handX = this.lerp(shoulderX + 3, 90, repP);
        const handY = this.lerp(shoulderY + 46, 105, repP);
        const rowArm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
        const braceArm = this.solveFK(shoulderX - 2, shoulderY, 1.5, 1.5, L_UPPER_ARM, L_FOREARM);
        addLimb(
          isSecondRowArm ? 'armF' : 'armB',
          'arm',
          shoulderX - 2,
          shoulderY,
          braceArm.jx,
          braceArm.jy,
          braceArm.ex,
          braceArm.ey,
          '#64748b',
          '#475569',
          isSecondRowArm ? 5.5 : 5,
          'hand'
        );
        addLimb(
          isSecondRowArm ? 'armB' : 'armF',
          'arm',
          shoulderX,
          shoulderY,
          rowArm.jx,
          rowArm.jy,
          rowArm.ex,
          rowArm.ey,
          '#38bdf8',
          '#38bdf8',
          isSecondRowArm ? 5 : 5.5,
          'hand'
        );
        frame.props.push({
          type: 'kettlebell',
          x: rowArm.ex,
          y: rowArm.ey + 7.5,
          r: 7.5,
          midground: isSecondRowArm
        });
      } else {
        const handX = this.lerp(shoulderX + 3, 94, p);
        const handY = this.lerp(shoulderY + 46, 103, p);
        const rowArm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
        addLimb(
          'arm',
          'arm',
          shoulderX,
          shoulderY,
          rowArm.jx,
          rowArm.jy,
          rowArm.ex,
          rowArm.ey,
          '#38bdf8',
          '#38bdf8',
          5.5,
          'hand'
        );
        frame.props.push({ type: 'barbell_end', x: rowArm.ex, y: rowArm.ey, r: 9 });
      }
    }
  } else if (
    poseType === 'hang_power_clean' ||
    poseType === 'kb_hang_power_clean' ||
    poseType === 'clean_snatch'
  ) {
    const isBarbellHangClean = poseType === 'hang_power_clean';
    const isHangClean = poseType !== 'clean_snatch';
    const sampleOlyNorm = normT;
    const isSecondCleanArm = poseType === 'kb_hang_power_clean' ? wantLeft : false;
    if (poseType === 'kb_hang_power_clean') {
      frame.props.push({
        type: 'hud_badge',
        text: isSecondCleanArm ? 'LEFT ARM' : 'RIGHT ARM',
        second: isSecondCleanArm
      });
    }

    let hx,
      hy,
      spine,
      ua,
      fa,
      rack = 0;
    if (isBarbellHangClean) {
      // Barbell Hang Power Clean: keeps forearm in front of torso (ua >= fa) so elbows whip
      // forward under the bar rather than hyperextending backward, with one smooth descent.
      if (sampleOlyNorm < 0.18) {
        const su = this.smoothstep(sampleOlyNorm / 0.18);
        hx = this.lerp(72, 95, su);
        hy = this.lerp(116, 102, su);
        spine = this.lerp(-0.72, -1.55, su);
        ua = this.lerp(1.54, 2.1, su);
        fa = this.lerp(1.58, 0.28, su);
        rack = 0;
      } else if (sampleOlyNorm < 0.34) {
        const su = this.smoothstep((sampleOlyNorm - 0.18) / 0.16);
        hx = this.lerp(95, 82, su);
        hy = this.lerp(102, 122, su);
        spine = this.lerp(-1.55, -1.38, su);
        ua = this.lerp(2.1, 0.08, su);
        fa = this.lerp(0.28, -2.85, su);
        rack = su;
      } else if (sampleOlyNorm < 0.56) {
        const su = this.smoothstep((sampleOlyNorm - 0.34) / 0.22);
        hx = this.lerp(82, 94, su);
        hy = this.lerp(122, 104, su);
        spine = this.lerp(-1.38, -1.54, su);
        ua = 0.08;
        fa = -2.85;
        rack = 1;
      } else if (sampleOlyNorm < 0.64) {
        hx = 94;
        hy = 104;
        spine = -1.54;
        ua = 0.08;
        fa = -2.85;
        rack = 1;
      } else {
        // Continuous uninterrupted lowering back to hang
        const u = (sampleOlyNorm - 0.64) / 0.36;
        const su = this.smoothstep(u);
        hx = this.lerp(94, 72, su);
        hy = this.lerp(104, 116, su);
        spine = this.lerp(-1.54, -0.72, su);
        ua = this.lerp(0.08, 1.54, Math.pow(su, 0.7));
        fa = this.lerp(-2.85, 1.58, Math.pow(su, 1.25));
        rack = this.lerp(1, 0, this.smoothstep(u / 0.45));
      }
    } else if (isHangClean) {
      // KB Hang Power Clean with one smooth, continuous lowering phase
      if (sampleOlyNorm < 0.18) {
        const su = this.smoothstep(sampleOlyNorm / 0.18);
        hx = this.lerp(72, 95, su);
        hy = this.lerp(116, 102, su);
        spine = this.lerp(-0.72, -1.55, su);
        ua = this.lerp(1.54, 1.85, su);
        fa = this.lerp(1.58, 0.72, su);
      } else if (sampleOlyNorm < 0.34) {
        const su = this.smoothstep((sampleOlyNorm - 0.18) / 0.16);
        hx = this.lerp(95, 82, su);
        hy = this.lerp(102, 122, su);
        spine = this.lerp(-1.55, -1.38, su);
        ua = this.lerp(1.85, 0.35, su);
        fa = this.lerp(0.72, -1.62, su);
      } else if (sampleOlyNorm < 0.56) {
        const su = this.smoothstep((sampleOlyNorm - 0.34) / 0.22);
        hx = this.lerp(82, 94, su);
        hy = this.lerp(122, 104, su);
        spine = this.lerp(-1.38, -1.54, su);
        ua = this.lerp(0.35, 0.42, su);
        fa = this.lerp(-1.62, -1.55, su);
      } else if (sampleOlyNorm < 0.64) {
        hx = 94;
        hy = 104;
        spine = -1.54;
        ua = 0.42;
        fa = -1.55;
      } else {
        // Continuous uninterrupted lowering back to hang
        const su = this.smoothstep((sampleOlyNorm - 0.64) / 0.36);
        hx = this.lerp(94, 72, su);
        hy = this.lerp(104, 116, su);
        spine = this.lerp(-1.54, -0.72, su);
        ua = this.lerp(0.42, 1.54, Math.pow(su, 0.75));
        fa = this.lerp(-1.55, 1.58, Math.pow(su, 1.2));
      }
    } else {
      // Barbell Squat Snatch: anatomical pull/turnover + smooth uninterrupted lowering close to torso
      if (sampleOlyNorm < 0.18) {
        const su = this.smoothstep(sampleOlyNorm / 0.18);
        hx = this.lerp(68, 95, su);
        hy = this.lerp(122, 102, su);
        spine = this.lerp(-0.62, -1.56, su);
        ua = this.lerp(1.52, 2.05, su);
        fa = this.lerp(1.55, 0.15, su);
      } else if (sampleOlyNorm < 0.34) {
        const su = this.smoothstep((sampleOlyNorm - 0.18) / 0.16);
        hx = this.lerp(95, 70, su);
        hy = this.lerp(102, 139, su);
        spine = this.lerp(-1.56, -1.24, su);
        ua = this.lerp(2.05, -1.5, Math.pow(su, 1.25));
        fa = this.lerp(0.15, -1.5, Math.pow(su, 0.8));
      } else if (sampleOlyNorm < 0.42) {
        const su = this.smoothstep((sampleOlyNorm - 0.34) / 0.08);
        hx = this.lerp(70, 72, su);
        hy = this.lerp(139, 136, su);
        spine = this.lerp(-1.24, -1.26, su);
        ua = -1.5;
        fa = -1.5;
      } else if (sampleOlyNorm < 0.62) {
        const su = this.smoothstep((sampleOlyNorm - 0.42) / 0.2);
        hx = this.lerp(72, 94, su);
        hy = this.lerp(136, 104, su);
        spine = this.lerp(-1.26, -1.55, su);
        ua = this.lerp(-1.5, -1.55, su);
        fa = this.lerp(-1.5, -1.55, su);
      } else {
        // Smooth, uninterrupted bar descent close to chest/hips down to mid-shin
        const su = this.smoothstep((sampleOlyNorm - 0.62) / 0.38);
        const hingeT = Math.pow(su, 1.3);
        hx = this.lerp(94, 68, hingeT);
        hy = this.lerp(104, 122, hingeT);
        spine = this.lerp(-1.55, -0.62, hingeT);
        ua = this.lerp(-1.55, 1.52, Math.pow(su, 0.55));
        fa = this.lerp(-1.55, 1.55, Math.pow(su, 1.5)) - 1.15 * Math.sin(su * Math.PI);
      }
    }

    const st = { hx, hy, spine, ua, fa, rack };
    frame.torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0.1);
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

    if (poseType === 'kb_hang_power_clean') {
      const freeArm = this.solveFK(shoulderX - 2, shoulderY, 1.52, 1.4, L_UPPER_ARM, L_FOREARM);
      const workArm = this.solveFK(shoulderX, shoulderY, st.ua, st.fa, L_UPPER_ARM, L_FOREARM);
      addLimb(
        isSecondCleanArm ? 'armF' : 'armB',
        'arm',
        shoulderX - 2,
        shoulderY,
        freeArm.jx,
        freeArm.jy,
        freeArm.ex,
        freeArm.ey,
        '#64748b',
        '#475569',
        isSecondCleanArm ? 5.4 : 5,
        'hand'
      );
      addLimb(
        isSecondCleanArm ? 'armB' : 'armF',
        'arm',
        shoulderX,
        shoulderY,
        workArm.jx,
        workArm.jy,
        workArm.ex,
        workArm.ey,
        '#38bdf8',
        '#38bdf8',
        isSecondCleanArm ? 5 : 5.4,
        'hand'
      );
      const rackT = this.clamp(-st.fa / 1.6, 0, 1);
      frame.props.push({
        type: 'kettlebell',
        x: workArm.ex - 5 * rackT,
        y: workArm.ey + this.lerp(7.5, 6.5, rackT),
        r: 7.2,
        midground: isSecondCleanArm
      });
    } else if (isBarbellHangClean) {
      const arm = this.solveFK(shoulderX, shoulderY, st.ua, st.fa, L_UPPER_ARM, L_FOREARM);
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
      const rackBlend = st.rack || 0;
      const barX = this.lerp(arm.ex, shoulderX + 6, rackBlend);
      const barY = this.lerp(arm.ey, shoulderY + 1, rackBlend);
      frame.props.push({ type: 'barbell_end', x: barX, y: barY, r: 9 });
    } else {
      const arm = this.solveFK(shoulderX, shoulderY, st.ua, st.fa, L_UPPER_ARM, L_FOREARM);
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
    }
  } else if (poseType === 'kb_snatch' || poseType === 'db_snatch') {
    // Alternating single-arm Snatch (Kettlebell or Dumbbell): switches smoothly at bottom handoff
    // Uses continuous overlapping curves (like clean_snatch) for fluid acceleration without mid-air stops.
    const snatchPeriod = 3600;
    const fullNorm = (((timestamp % snatchPeriod) + snatchPeriod) % snatchPeriod) / snatchPeriod;
    const isSecondArm = fullNorm >= 0.5;
    const repNorm = (fullNorm % 0.5) * 2;
    const isDB = poseType === 'db_snatch';
    frame.props.push({
      type: 'hud_badge',
      text: isSecondArm ? 'LEFT ARM' : 'RIGHT ARM',
      second: isSecondArm
    });

    const startHX = isDB ? 65 : 68;
    const startHY = isDB ? 128 : 119;
    const startSpine = isDB ? -0.45 : -0.56;
    const startArm = isDB ? 1.61 : 2.09;

    let hx,
      hy,
      spine,
      ua,
      fa,
      fua,
      ffa,
      bellAngle,
      bellDist = 8.4;

    if (repNorm < 0.58) {
      // Continuous Ascent: Drive upright -> smooth quarter-squat / soft catch -> tall lockout
      const driveT = this.smoothstep(this.clamp(repNorm / 0.28, 0, 1));
      const catchLo = isDB ? 0.22 : 0.24;
      const catchHi = isDB ? 0.56 : 0.54;
      const catchWave =
        repNorm >= catchLo && repNorm <= catchHi
          ? 0.5 - 0.5 * Math.cos(((repNorm - catchLo) / (catchHi - catchLo)) * Math.PI * 2)
          : 0;
      const armUp = this.smoothstep(this.clamp((repNorm - 0.06) / 0.4, 0, 1));
      const freeSwing = Math.sin(this.clamp(repNorm / 0.58, 0, 1) * Math.PI);

      hx = this.lerp(startHX, 95, driveT) - (isDB ? 11 : 6) * catchWave;
      hy = this.lerp(startHY, 102, driveT) + (isDB ? 17 : 8) * catchWave;
      spine = this.lerp(startSpine, -1.55, driveT) + (isDB ? 0.13 : 0.06) * catchWave;

      ua = this.lerp(startArm, -1.55, Math.pow(armUp, 0.7));
      fa = this.lerp(startArm, -1.55, Math.pow(armUp, 1.36));

      const freeReturn = this.smoothstep(this.clamp((repNorm - 0.1) / 0.46, 0, 1));
      fua = this.lerp(startArm, 1.78, freeReturn) + 0.5 * freeSwing;
      ffa = this.lerp(startArm, 1.9, freeReturn) + 0.5 * freeSwing;

      const bellFlip = this.smoothstep(this.clamp((repNorm - 0.22) / 0.24, 0, 1));
      bellAngle = this.lerp(2.09, 2.48, bellFlip) - 1.55 * Math.sin(bellFlip * Math.PI);
    } else if (repNorm < 0.66) {
      // Brief steady overhead lockout
      hx = 95;
      hy = 102;
      spine = -1.55;
      ua = -1.55;
      fa = -1.55;
      fua = 1.78;
      ffa = 1.9;
      bellAngle = 2.48;
    } else {
      // Smooth uninterrupted lowering close to torso back into bottom handoff
      const down = this.smoothstep((repNorm - 0.66) / 0.34);
      const hingeT = Math.pow(down, 1.18);
      hx = this.lerp(95, startHX, hingeT);
      hy = this.lerp(102, startHY, hingeT);
      spine = this.lerp(-1.55, startSpine, hingeT);

      ua = this.lerp(-1.55, startArm, Math.pow(down, 0.68));
      fa = this.lerp(-1.55, startArm, Math.pow(down, 1.32)) - 0.9 * Math.sin(down * Math.PI);

      fua = this.lerp(1.78, startArm, hingeT);
      ffa = this.lerp(1.9, startArm, hingeT);
      bellAngle = this.lerp(2.48, 2.09, down) - 1.1 * Math.sin(down * Math.PI);
    }

    frame.torso = this.torsoFromHip(hx, hy, spine, 1, 0.08);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hx - 3, hy, ankleX - 3, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hx, hy, ankleX, ankleY, L_THIGH, L_SHIN, -1);
    addLimb(
      'legB',
      'leg',
      hx - 3,
      hy,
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

    if (!isSecondArm) {
      const workArm = this.solveFK(shoulderX, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);
      const freeArm = this.solveFK(shoulderX - 2, shoulderY, fua, ffa, L_UPPER_ARM, L_FOREARM);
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
      const workLimb = addLimb(
        'armF',
        'arm',
        shoulderX,
        shoulderY,
        workArm.jx,
        workArm.jy,
        workArm.ex,
        workArm.ey,
        '#38bdf8',
        '#38bdf8',
        5.5,
        'hand'
      );
      const bellY = workArm.ey + Math.sin(bellAngle) * bellDist;
      // Below the hips the bell and the arm pass between the legs
      const isLow = !isDB && bellY > hy - 8;
      if (isLow) workLimb.betweenLegs = true;
      frame.props.push(
        isDB
          ? { type: 'dumbbell_near', x: workArm.ex, y: workArm.ey, angle: fa - startArm }
          : {
              type: 'kettlebell',
              x: workArm.ex + Math.cos(bellAngle) * bellDist,
              y: bellY,
              r: 7.5,
              midground: isLow
            }
      );
    } else {
      const workArm = this.solveFK(shoulderX - 2, shoulderY, ua, fa, L_UPPER_ARM, L_FOREARM);
      const freeArm = this.solveFK(shoulderX, shoulderY, fua, ffa, L_UPPER_ARM, L_FOREARM);
      addLimb(
        'armB',
        'arm',
        shoulderX - 2,
        shoulderY,
        workArm.jx,
        workArm.jy,
        workArm.ex,
        workArm.ey,
        '#64748b',
        '#475569',
        5.5,
        'hand'
      );
      frame.props.push(
        isDB
          ? { type: 'dumbbell_far', x: workArm.ex, y: workArm.ey, angle: fa - startArm }
          : {
              type: 'kettlebell',
              x: workArm.ex + Math.cos(bellAngle) * bellDist,
              y: workArm.ey + Math.sin(bellAngle) * bellDist,
              r: 7.5,
              midground: true
            }
      );
      addLimb(
        'armF',
        'arm',
        shoulderX,
        shoulderY,
        freeArm.jx,
        freeArm.jy,
        freeArm.ex,
        freeArm.ey,
        '#38bdf8',
        '#38bdf8',
        5,
        'hand'
      );
    }
  } else {
    const hipX = this.lerp(68, 95, p);
    const hipY = this.lerp(116, 104, p);
    const spineAngle = this.lerp(-0.55, -1.55, p);
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.14 * (1 - p));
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

    if (poseType === 'kb_swing') {
      // Two-handed pendulum Kettlebell Swing floating to eye level (-0.82 rad)
      const swingAngle = this.lerp(2.05, -0.82, p);
      const arm = this.solveFK(
        shoulderX,
        shoulderY,
        swingAngle,
        swingAngle,
        L_UPPER_ARM,
        L_FOREARM
      );
      const armLimb = addLimb(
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
      armLimb.betweenLegs = true;
      // The bell hangs from the hands in line with the arms
      frame.props.push({
        type: 'kettlebell',
        x: arm.ex + Math.cos(swingAngle) * 3,
        y: arm.ey + Math.sin(swingAngle) * 3 + 8.2,
        r: 7.5,
        angle: swingAngle - Math.PI / 2,
        midground: true
      });
    } else if (poseType === 'kb_deadlift') {
      // Kettlebell Deadlift: straight arms reach between the legs and end in front of the thighs
      const handX = this.lerp(94, 105, p);
      const handY = shoulderY + 47.5;
      const arm = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
      const armLimb = addLimb(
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
      armLimb.betweenLegs = true;
      frame.props.push({
        type: 'kettlebell',
        x: arm.ex,
        y: arm.ey + 10.5,
        r: 7.5,
        midground: true
      });
    } else if (poseType === 'db_deadlift') {
      // Dual Dumbbell Deadlift: bells track outside ankles to deck
      const handX = this.lerp(98, 97, p);
      const handY = shoulderY + 47.5;
      const armBack = this.solveIK(
        shoulderX - 2,
        shoulderY,
        handX - 2,
        handY,
        L_UPPER_ARM,
        L_FOREARM,
        1
      );
      const armFront = this.solveIK(shoulderX, shoulderY, handX, handY, L_UPPER_ARM, L_FOREARM, 1);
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
    } else {
      // Barbell Deadlift
      const handX = this.lerp(100, 98, p);
      const handY = shoulderY + 47.5;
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
      frame.props.push({ type: 'barbell_end', x: arm.ex, y: arm.ey, r: 9.5 });
    }
  }
  return frame;
}

// ===========================================================================
// 18. FLOOR OLYMPIC LIFTS & COMPLEXES: POWER/SQUAT CLEAN, POWER SNATCH, C&J
// ===========================================================================
export function olympicLift(ctx) {
  const { poseType, timestamp, wantLeft, frame, addLimb } = ctx;
  frame.floorY = 170;
  const ankleX = 92,
    ankleY = 166;
  const isCJ =
    poseType === 'bb_clean_and_jerk' ||
    poseType === 'db_clean_and_jerk' ||
    poseType === 'kb_clean_and_jerk';
  const isBB =
    poseType === 'bb_power_clean' ||
    poseType === 'bb_squat_clean' ||
    poseType === 'bb_power_snatch' ||
    poseType === 'bb_clean_and_jerk';
  const isKB = poseType === 'kb_clean' || poseType === 'kb_clean_and_jerk';
  const isDB =
    poseType === 'db_power_clean' ||
    poseType === 'db_hang_power_clean' ||
    poseType === 'db_clean_and_jerk';

  const cycleMs = isCJ
    ? 4600
    : poseType === 'kb_clean'
      ? 2100
      : poseType === 'db_power_clean' || poseType === 'db_hang_power_clean'
        ? 2400
        : poseType === 'bb_power_clean'
          ? 2900
          : poseType === 'bb_power_snatch'
            ? 2600
            : poseType === 'bb_squat_clean'
              ? 3000
              : 3800;
  const uNorm = (((timestamp % cycleMs) + cycleMs) % cycleMs) / cycleMs;

  if (isKB) {
    frame.props.push({
      type: 'hud_badge',
      text: wantLeft ? 'LEFT ARM' : 'RIGHT ARM',
      second: wantLeft
    });
  }

  let st;
  const spPt = (hx, hy, spine, ua, fa, rack = 0) => ({
    hx,
    hy,
    spine,
    ua,
    fa,
    fx: Math.cos(fa),
    fy: Math.sin(fa),
    ux: Math.cos(ua),
    uy: Math.sin(ua),
    rack
  });
  if (poseType === 'bb_power_snatch') {
    const snPts = [
      { hx: 64, hy: 126, ay: 166, spine: -0.36, bx: 107, by: 158, fd: 0.1 },
      { hx: 70, hy: 121, ay: 166, spine: -0.58, bx: 110, by: 141, fd: 0.1 },
      { hx: 78, hy: 114, ay: 166, spine: -0.88, bx: 111, by: 122, fd: 0.1 },
      { hx: 87, hy: 107, ay: 166, spine: -1.26, bx: 109, by: 109, fd: 0.1 },
      { hx: 98, hy: 98, ay: 162, spine: -1.66, bx: 115, by: 82, fd: -0.2 },
      { hx: 92, hy: 105, ay: 164, spine: -1.72, bx: 116, by: 48, fd: -0.3 },
      { hx: 83, hy: 120, ay: 166, spine: -1.39, bx: 98, by: 26, fd: 0.0 },
      { hx: 86, hy: 116, ay: 166, spine: -1.43, bx: 94, by: 21, fd: 0.0 },
      { hx: 94, hy: 104, ay: 166, spine: -1.55, bx: 95, by: 9, fd: 0.0 },
      { hx: 94, hy: 104, ay: 166, spine: -1.55, bx: 95, by: 9, fd: 0.0 },
      { hx: 91, hy: 107, ay: 166, spine: -1.48, bx: 112, by: 50, fd: -0.25 },
      { hx: 87, hy: 112, ay: 166, spine: -1.4, bx: 110, by: 104, fd: 0.1 },
      { hx: 80, hy: 115, ay: 166, spine: -1.04, bx: 110, by: 122, fd: 0.1 },
      { hx: 70, hy: 122, ay: 166, spine: -0.56, bx: 108, by: 142, fd: 0.1 },
      { hx: 64, hy: 126, ay: 166, spine: -0.36, bx: 107, by: 158, fd: 0.1 }
    ];
    const sp = this.sampleSpline(snPts, uNorm);
    st = {
      hx: sp.hx,
      hy: sp.hy,
      ay: Math.min(ankleY, sp.ay),
      spine: sp.spine,
      bx: sp.bx,
      by: sp.by,
      fd: this.clamp(sp.fd, -1, 1),
      rack: 0
    };
  } else if (isCJ) {
    let cjPts;
    if (isBB) {
      cjPts = [
        spPt(64, 126, -0.36, 1.6, 1.56, 0),
        spPt(73, 118, -0.68, 1.62, 1.5, 0),
        spPt(86, 108, -1.16, 1.68, 1.28, 0),
        spPt(96, 100, -1.56, 1.88, 0.15, 0),
        spPt(88, 112, -1.46, 1.15, -1.85, 0.6),
        spPt(82, 121, -1.38, 0.52, -2.68, 1),
        spPt(94, 104, -1.54, 0.48, -2.68, 1),
        spPt(86, 117, -1.5, 0.5, -2.68, 1),
        spPt(95, 101, -1.55, 0.1, -1.85, 0.4),
        spPt(83, 121, -1.44, -1.56, -1.56, 0),
        spPt(94, 104, -1.55, -1.56, -1.56, 0),
        spPt(94, 104, -1.55, -1.56, -1.56, 0),
        spPt(94, 104, -1.55, -0.55, -2.05, 0.3),
        spPt(89, 111, -1.52, 0.48, -2.68, 1),
        spPt(94, 104, -1.54, 0.65, -2.1, 0.6),
        spPt(92, 106, -1.48, 1.42, -0.45, 0),
        spPt(88, 110, -1.36, 1.68, 0.95, 0),
        spPt(78, 117, -0.88, 1.6, 1.56, 0),
        spPt(64, 126, -0.36, 1.6, 1.56, 0)
      ];
    } else if (isDB) {
      cjPts = [
        spPt(66, 126, -0.38, 1.6, 1.56, 0),
        spPt(75, 117, -0.72, 1.62, 1.5, 0),
        spPt(87, 107, -1.2, 1.68, 1.25, 0),
        spPt(94, 103.5, -1.56, 1.92, 0.15, 0),
        spPt(82, 121, -1.38, 0.98, -2.05, 1),
        spPt(94, 104, -1.54, 0.95, -2.05, 1),
        spPt(86, 117, -1.5, 0.95, -2.05, 1),
        spPt(94, 103.5, -1.55, 0.05, -1.56, 0.4),
        spPt(88, 112, -1.48, -0.95, -1.56, 0.1),
        spPt(82, 121, -1.44, -1.56, -1.56, 0),
        spPt(94, 104, -1.55, -1.56, -1.56, 0),
        spPt(94, 104, -1.55, -1.56, -1.56, 0),
        spPt(90, 109, -1.52, -0.35, -1.5, 0.4),
        spPt(89, 111, -1.52, 0.95, -2.05, 1),
        spPt(94, 104, -1.52, 1.6, -0.35, 0.3),
        spPt(91, 106, -1.45, 1.72, 0.7, 0),
        spPt(81, 114, -0.96, 1.58, 1.52, 0),
        spPt(66, 126, -0.38, 1.6, 1.56, 0)
      ];
    } else {
      cjPts = [
        spPt(68, 121, -0.56, 2.02, 1.98, 0),
        spPt(79, 113, -0.92, 1.72, 1.6, 0),
        spPt(94, 103.5, -1.55, 1.68, 0.55, 0.2),
        spPt(84, 117, -1.4, 1.24, -0.95, 0.8),
        spPt(94, 104, -1.54, 1.15, -1.45, 1),
        spPt(86, 117, -1.5, 1.15, -1.45, 1),
        spPt(94, 103.5, -1.55, 0.1, -1.56, 0.4),
        spPt(88, 112, -1.48, -0.95, -1.56, 0.1),
        spPt(83, 120, -1.44, -1.56, -1.56, 0),
        spPt(94, 104, -1.55, -1.56, -1.56, 0),
        spPt(94, 104, -1.55, -1.56, -1.56, 0),
        spPt(90, 109, -1.52, -0.25, -1.5, 0.4),
        spPt(89, 111, -1.52, 1.15, -1.45, 1),
        spPt(93, 105, -1.5, 1.28, -0.75, 0.6),
        spPt(91, 107, -1.46, 1.42, 0.05, 0.2),
        spPt(80, 114, -0.94, 1.66, 1.45, 0)
      ];
    }
    const sp = this.sampleSpline(cjPts, uNorm);
    st = {
      hx: sp.hx,
      hy: sp.hy,
      spine: sp.spine,
      ua: sp.ua,
      fa: isDB ? sp.fa : Math.atan2(sp.fy, sp.fx),
      rack: sp.rack
    };
  } else if (
    poseType === 'bb_power_clean' ||
    poseType === 'db_power_clean' ||
    poseType === 'db_hang_power_clean' ||
    poseType === 'kb_clean'
  ) {
    const spPt = (hx, hy, spine, ua, fa, rack = 0) => ({
      hx,
      hy,
      spine,
      ua,
      fa,
      fx: Math.cos(fa),
      fy: Math.sin(fa),
      rack
    });
    let pts;
    if (poseType === 'bb_power_clean') {
      pts = [
        spPt(64, 126, -0.36, 1.6, 1.56, 0),
        spPt(73, 118, -0.68, 1.62, 1.5, 0),
        spPt(86, 108, -1.16, 1.68, 1.28, 0),
        spPt(96, 100, -1.56, 1.88, 0.15, 0),
        spPt(88, 112, -1.46, 1.15, -1.85, 0.6),
        spPt(82, 121, -1.38, 0.52, -2.68, 1),
        spPt(91, 107, -1.52, 0.48, -2.68, 1),
        spPt(94, 104, -1.54, 0.48, -2.68, 1),
        spPt(94, 104, -1.54, 0.48, -2.68, 1),
        spPt(93, 105, -1.5, 1.38, -0.55, 0),
        spPt(89, 109, -1.38, 1.68, 0.9, 0),
        spPt(78, 117, -0.88, 1.6, 1.56, 0),
        spPt(67, 124, -0.45, 1.6, 1.56, 0),
        spPt(64, 126, -0.36, 1.6, 1.56, 0)
      ];
    } else if (isDB) {
      // Pull tall, catch with the dumbbells resting on the shoulders, lower close to the body
      const [start, pull, lower, settle] =
        poseType === 'db_power_clean'
          ? [
              spPt(66, 126, -0.38, 1.6, 1.56),
              spPt(75, 117, -0.72, 1.62, 1.5),
              spPt(81, 114, -0.96, 1.62, 1.45),
              spPt(68, 124, -0.45, 1.6, 1.56)
            ]
          : [
              spPt(72, 116, -0.72, 1.56, 1.56),
              spPt(77, 113, -0.92, 1.6, 1.5),
              spPt(84, 110, -1.1, 1.66, 1.35),
              spPt(74, 115, -0.8, 1.58, 1.54)
            ];
      pts = [
        start,
        pull,
        spPt(87, 107, -1.2, 1.68, 1.25),
        spPt(94, 103.5, -1.56, 1.98, 0.1),
        spPt(82, 121, -1.38, 0.98, -2.05, 1),
        spPt(90, 109, -1.5, 0.95, -2.05, 1),
        spPt(94, 104, -1.54, 0.95, -2.05, 1),
        spPt(94, 104, -1.54, 0.95, -2.05, 1),
        spPt(92, 105, -1.47, 1.72, 0.1),
        lower,
        settle,
        start
      ];
    } else {
      pts = [
        spPt(68, 121, -0.56, 2.02, 1.98, 0),
        spPt(79, 113, -0.92, 1.72, 1.6, 0),
        spPt(94, 103.5, -1.55, 1.68, 0.55, 0.2),
        spPt(84, 117, -1.4, 1.24, -0.95, 0.8),
        spPt(94, 104, -1.54, 1.15, -1.45, 1),
        spPt(94, 104, -1.54, 1.15, -1.45, 1),
        spPt(92, 106, -1.48, 1.38, -0.25, 0.4),
        spPt(80, 114, -0.94, 1.66, 1.45, 0)
      ];
    }
    const sp = this.sampleSpline(pts, uNorm);
    st = {
      hx: sp.hx,
      hy: sp.hy,
      spine: sp.spine,
      ua: sp.ua,
      fa: isDB ? sp.fa : Math.atan2(sp.fy, sp.fx),
      rack: sp.rack
    };
  } else {
    const sqCleanPts = [
      spPt(64, 126, -0.36, 1.6, 1.56, 0),
      spPt(73, 118, -0.68, 1.62, 1.5, 0),
      spPt(86, 108, -1.16, 1.68, 1.28, 0),
      spPt(96, 100, -1.56, 1.88, 0.15, 0),
      spPt(86, 115, -1.44, 1.15, -1.85, 0.6),
      spPt(70, 139, -1.22, 0.52, -2.68, 1),
      spPt(82, 122, -1.42, 0.48, -2.68, 1),
      spPt(94, 104, -1.54, 0.48, -2.68, 1),
      spPt(94, 104, -1.54, 0.48, -2.68, 1),
      spPt(93, 105, -1.5, 1.38, -0.55, 0),
      spPt(89, 109, -1.38, 1.68, 0.9, 0),
      spPt(78, 117, -0.88, 1.6, 1.56, 0),
      spPt(64, 126, -0.36, 1.6, 1.56, 0)
    ];
    const sp = this.sampleSpline(sqCleanPts, uNorm);
    st = {
      hx: sp.hx,
      hy: sp.hy,
      spine: sp.spine,
      ua: sp.ua,
      fa: Math.atan2(sp.fy, sp.fx),
      rack: sp.rack
    };
  }

  frame.torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0.08);
  const { shoulderX, shoulderY } = frame.torso;

  const curAnkleY = st.ay ?? ankleY;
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

  if (isDB) {
    const armBack = this.solveFK(shoulderX - 2, shoulderY, st.ua, st.fa, L_UPPER_ARM, L_FOREARM);
    const armFront = this.solveFK(shoulderX, shoulderY, st.ua, st.fa, L_UPPER_ARM, L_FOREARM);
    // Held at a right angle to the forearm; the wrist levels it when it rests on the shoulder
    const dbAngle = st.fa - Math.PI / 2 + 0.45 * st.rack;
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
    frame.props.push({ type: 'dumbbell_far', x: armBack.ex, y: armBack.ey, angle: dbAngle });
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
    frame.props.push({ type: 'dumbbell_near', x: armFront.ex, y: armFront.ey, angle: dbAngle });
  } else if (isKB) {
    const freeArm = this.solveFK(shoulderX - 2, shoulderY, 1.52, 1.4, L_UPPER_ARM, L_FOREARM);
    const workArm = this.solveFK(shoulderX, shoulderY, st.ua, st.fa, L_UPPER_ARM, L_FOREARM);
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
      wantLeft ? 5.4 : 5,
      'hand'
    );
    const workLimb = addLimb(
      wantLeft ? 'armB' : 'armF',
      'arm',
      shoulderX,
      shoulderY,
      workArm.jx,
      workArm.jy,
      workArm.ex,
      workArm.ey,
      '#38bdf8',
      '#38bdf8',
      wantLeft ? 5 : 5.4,
      'hand'
    );
    const rackT = st.rack || 0;
    const bellY = workArm.ey + 7.2;
    // Below the hips the bell and the arm pass between the legs
    const isLow = bellY > st.hy - 8;
    if (isLow && !wantLeft) workLimb.betweenLegs = true;
    frame.props.push({
      type: 'kettlebell',
      x: workArm.ex - 5 * rackT,
      y: bellY,
      r: 7.2,
      midground: isLow || wantLeft
    });
  } else {
    let arm;
    if (poseType === 'bb_power_snatch') {
      let dx = st.bx - shoulderX,
        dy = st.by - shoulderY;
      let dist = Math.hypot(dx, dy);
      const maxD = L_UPPER_ARM + L_FOREARM - 0.08;
      if (dist > maxD) {
        dx = (dx / dist) * maxD;
        dy = (dy / dist) * maxD;
        dist = maxD;
      }
      if (dist < 2) {
        dx = 2;
        dy = 0;
        dist = 2;
      }
      const ux = dx / dist,
        uy = dy / dist;
      const s1 = (dist * dist + L_UPPER_ARM * L_UPPER_ARM - L_FOREARM * L_FOREARM) / (2 * dist);
      const hMax = Math.sqrt(Math.max(0, L_UPPER_ARM * L_UPPER_ARM - s1 * s1));
      const h = st.fd * hMax;
      const jx = shoulderX + s1 * ux + h * -uy;
      const jy = shoulderY + s1 * uy + h * ux;
      const jz = Math.sqrt(Math.max(0, L_UPPER_ARM * L_UPPER_ARM - (s1 * s1 + h * h)));
      arm = { jx, jy, jz, ex: shoulderX + dx, ey: shoulderY + dy };
    } else {
      arm = this.solveFK(shoulderX, shoulderY, st.ua, st.fa, L_UPPER_ARM, L_FOREARM);
    }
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
      'hand',
      1,
      null,
      0,
      arm.jz ?? 0,
      0
    );
    const rackT = st.rack || 0;
    const alignBarToHand =
      poseType === 'bb_power_clean' ||
      poseType === 'bb_squat_clean' ||
      poseType === 'bb_clean_and_jerk' ||
      poseType === 'bb_power_snatch';
    const barX = alignBarToHand ? arm.ex : this.lerp(arm.ex, shoulderX + 6, rackT);
    const barY = alignBarToHand ? arm.ey : this.lerp(arm.ey, shoulderY + 1, rackT);
    frame.props.push({ type: 'barbell_end', x: barX, y: barY, r: 9 });
  }
  return frame;
}

// ===========================================================================
// 19. SUMO DEADLIFT HIGH PULL (FRONT VIEW - WIDE SUMO STANCE & HIGH ELBOWS)
// ===========================================================================
export function sdhp(ctx) {
  const { poseType, p, frame, addLimb } = ctx;
  frame.view = 'front';
  frame.floorY = 170;
  const isBB = poseType === 'bb_sdhp';
  if (!isBB) frame.armsCoverHead = true; // The hands end up in front of the chin

  const hipY = this.lerp(140, 106, p);
  const shoulderY = hipY - L_TORSO;
  const leftShoulderX = 86,
    rightShoulderX = 114;
  const leftHipX = 90,
    rightHipX = 110;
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

  const leftAnkleX = 72,
    rightAnkleX = 128,
    ankleY = 166;
  const legL = this.solveFrontLeg(leftHipX, hipY, leftAnkleX, ankleY, true);
  const legR = this.solveFrontLeg(rightHipX, hipY, rightAnkleX, ankleY, false);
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
    5.8,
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
    5.8,
    'foot_front'
  );

  const leftHandX = isBB ? 91 : 95;
  const rightHandX = isBB ? 109 : 105;
  const handY = this.lerp(shoulderY + 47.0, shoulderY - 2, p);
  const leftElbowX = this.lerp(isBB ? 88.5 : 91.5, isBB ? 74 : 76, p);
  const rightElbowX = this.lerp(isBB ? 111.5 : 108.5, isBB ? 126 : 124, p);
  const elbowY = this.lerp(shoulderY + 23.5, shoulderY - 14, p);

  const d1 = Math.hypot(leftElbowX - leftShoulderX, elbowY - shoulderY);
  const d2 = Math.hypot(leftHandX - leftElbowX, handY - elbowY);
  const elbowZ = Math.sqrt(Math.max(0, L_UPPER_ARM * L_UPPER_ARM - d1 * d1));
  // The hands stay in front of the elbows, so the forearms cover the upper arms
  const handZ = elbowZ + Math.sqrt(Math.max(0, L_FOREARM * L_FOREARM - d2 * d2));

  addLimb(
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
    5.2,
    'hand',
    1,
    null,
    0,
    elbowZ,
    handZ
  );
  addLimb(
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
    5.2,
    'hand',
    1,
    null,
    0,
    elbowZ,
    handZ
  );

  if (isBB) {
    frame.props.push({ type: 'crossfit_barbell_front', y: handY });
  } else {
    // In front of the hips and legs, with the hands over the handle
    frame.props.push({
      type: 'kettlebell',
      x: 100,
      y: handY + 10.5,
      r: 7.5,
      midground: true,
      behindHands: true
    });
  }
  return frame;
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const HINGE_POSES = {
  kb_swing: swingHingeRow,
  kb_snatch: swingHingeRow,
  db_snatch: swingHingeRow,
  kb_deadlift: swingHingeRow,
  db_deadlift: swingHingeRow,
  deadlift_row: swingHingeRow,
  rfe_rdl: swingHingeRow,
  kb_rfe_rdl: swingHingeRow,
  db_rfe_rdl: swingHingeRow,
  bb_rfe_rdl: swingHingeRow,
  kb_rdl: swingHingeRow,
  db_rdl: swingHingeRow,
  bb_rdl: swingHingeRow,
  bb_good_morning: swingHingeRow,
  kb_bent_row: swingHingeRow,
  db_bent_row: swingHingeRow,
  bb_bent_row: swingHingeRow,
  kb_hang_power_clean: swingHingeRow,
  db_hang_power_clean: olympicLift,
  hang_power_clean: swingHingeRow,
  clean_snatch: swingHingeRow,
  bb_power_clean: olympicLift,
  bb_squat_clean: olympicLift,
  db_power_clean: olympicLift,
  kb_clean: olympicLift,
  bb_power_snatch: olympicLift,
  bb_clean_and_jerk: olympicLift,
  db_clean_and_jerk: olympicLift,
  kb_clean_and_jerk: olympicLift,
  bb_sdhp: sdhp,
  kb_sdhp: sdhp
};
