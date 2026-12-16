/**
 * Pose handlers: erg.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM } from '../constants.js';

// ===========================================================================
// 13. ERGS: BIKEERG, ROWERG & SKIERG (SIDE VIEW)
// ===========================================================================
export function erg(ctx) {
  const { poseType, normT, theta, frame, addLimb } = ctx;
  frame.floorY = 170;

  if (poseType === 'bike_erg') {
    const crankX = 90,
      crankY = 138;
    const wheelX = 148,
      wheelY = 128;
    const seatX = 77,
      seatY = 100;
    const barX = 134,
      barY = 78;
    frame.props.push({
      type: 'bike_erg',
      crankX,
      crankY,
      wheelX,
      wheelY,
      seatX,
      seatY,
      barX,
      barY,
      theta
    });

    const hipX = seatX + 2,
      hipY = seatY - 4;
    const spineAngle = -0.82 + 0.02 * Math.sin(theta * 2); // Forward Concept2 riding posture with subtle breathing cadence
    frame.torso = this.torsoFromHip(hipX, hipY, spineAngle, 1, 0.22);
    const { shoulderX, shoulderY } = frame.torso;

    const pedal1X = crankX + Math.cos(theta * 2) * 15;
    const pedal1Y = crankY + Math.sin(theta * 2) * 15;
    const pedal2X = crankX + Math.cos(theta * 2 + Math.PI) * 15;
    const pedal2Y = crankY + Math.sin(theta * 2 + Math.PI) * 15;

    const legBack = this.solveIK(hipX, hipY, pedal2X, pedal2Y, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, pedal1X, pedal1Y, L_THIGH, L_SHIN, -1);
    const arm = this.solveIK(shoulderX, shoulderY, barX, barY, L_UPPER_ARM, L_FOREARM, 1);

    addLimb(
      'legB',
      'leg',
      hipX,
      hipY,
      legBack.jx,
      legBack.jy,
      legBack.ex,
      legBack.ey,
      '#64748b',
      '#475569',
      5.2,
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
      5.2,
      'hand'
    );
  } else if (poseType === 'row_erg') {
    // Continuous C^1 Catmull-Rom rowing cycle (no recovery pause):
    // Athletic catch compression (stretched arms, slight heel lift around pinned toe)
    // -> Leg drive (heel plants flat, hips drive back, arms stay long)
    // -> Finish (legs extended, slight layback, handle to lower ribs) -> Fluid recovery
    const rowPts = [
      { hx: 74, spine: -1.04, wx: 142, wy: 114, fa: -0.78 },
      { hx: 58, spine: -1.16, wx: 120, wy: 114, fa: -0.94 },
      { hx: 46, spine: -1.84, wx: 52, wy: 112, fa: -0.94 },
      { hx: 48, spine: -1.42, wx: 98, wy: 114, fa: -0.94 },
      { hx: 59, spine: -1.18, wx: 123, wy: 114, fa: -0.92 },
      { hx: 68, spine: -1.07, wx: 136, wy: 114, fa: -0.84 }
    ];
    const st = this.sampleSpline(rowPts, normT);
    const toeX = 114.2,
      toeY = 139.5; // fixed ball/toe contact on the angled footplate
    const footAngle = st.fa;
    const ankleX = toeX - Math.cos(footAngle) * 10.5;
    const ankleY = toeY - Math.sin(footAngle) * 10.5;
    const hipX = st.hx,
      hipY = 144;

    frame.torso = this.torsoFromHip(hipX, hipY, st.spine, 1, 0.12);
    const { shoulderX, shoulderY } = frame.torso;

    frame.props.push({ type: 'row_erg', handX: st.wx, handY: st.wy, hipX, hipY, theta });

    const legBack = this.solveIK(hipX - 2, hipY, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hipX, hipY, ankleX, ankleY, L_THIGH, L_SHIN, -1);
    const arm = this.solveIK(shoulderX, shoulderY, st.wx, st.wy, L_UPPER_ARM, L_FOREARM, 1);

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
      null,
      0,
      0,
      0,
      0,
      footAngle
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
      null,
      0,
      0,
      0,
      0,
      footAngle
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
  } else {
    // SKIERG: 50 spm cadence (1200ms/stroke); explosive 450ms long-arm pull-down, brisk 750ms bent-arm recovery
    const skiT = (normT * 2) % 1;
    const skiPts = [
      { hx: 82, hy: 104, spine: -1.46, wx: 118, wy: 34 },
      { hx: 75, hy: 111, spine: -1.15, wx: 134, wy: 84 },
      { hx: 68, hy: 118, spine: -0.82, wx: 112, wy: 120 },
      { hx: 66, hy: 120, spine: -0.76, wx: 88, wy: 133 },
      { hx: 69, hy: 117, spine: -0.92, wx: 102, wy: 114 },
      { hx: 74, hy: 112, spine: -1.12, wx: 112, wy: 82 },
      { hx: 79, hy: 107, spine: -1.3, wx: 114, wy: 56 },
      { hx: 81.5, hy: 104.5, spine: -1.42, wx: 116, wy: 40 }
    ];
    const st = this.sampleSpline(skiPts, skiT);
    const ankleX = 84,
      ankleY = 166;
    frame.torso = this.torsoFromHip(st.hx, st.hy, st.spine, 1, 0.1);
    const { shoulderX, shoulderY } = frame.torso;

    frame.props.push({ type: 'ski_erg', handX: st.wx, handY: st.wy, theta });

    const legBack = this.solveIK(st.hx - 2, st.hy, ankleX - 2, ankleY, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(st.hx, st.hy, ankleX, ankleY, L_THIGH, L_SHIN, -1);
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
      5.2,
      'hand'
    );
  }
  return frame;
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const ERG_POSES = {
  bike_erg: erg,
  row_erg: erg,
  ski_erg: erg,
};
