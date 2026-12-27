/**
 * Pose handlers: locomotion.
 * Each handler receives the pose context (see helpers.js) with `this` bound to
 * the kinematic math context, mutates `ctx.frame` and returns it.
 */
import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM } from '../constants.js';
import { repWithTurn, sampleMotion, turnInPlace, turnStepLift } from './helpers.js';

// ===========================================================================
// 15. MOUNTAIN CLIMBERS (SIDE VIEW - RIGID 46px SPINE & REAR FOOT ON FLOOR)
// ===========================================================================
export function mountainClimber(ctx) {
  const { timestamp, frame, addLimb } = ctx;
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
export function boxJump(ctx) {
  const { poseType, timestamp, frame, addLimb } = ctx;
  // Poses below are written for a floor at 170; the scene is drawn lower so the
  // head stays in view when standing on, or jumping off, the box.
  const drop = 22;
  frame.floorY = 170 + drop;
  frame.props.push({ type: 'plyo_box', x: 118, y: 122 + drop, w: 52, h: 48 });

  if (poseType === 'box_step_up') {
    // One rep: step up, stand, step down (the same path backwards), stand.
    const UP_MS = 1560;
    const TOP_MS = 200;
    const DOWN_MS = 1350;
    const FLOOR_MS = 100;
    const repMs = UP_MS + TOP_MS + DOWN_MS + FLOOR_MS;
    const cycleMs = repMs * 2;
    const t = ((timestamp % cycleMs) + cycleMs) % cycleMs;
    const isRep2 = t >= repMs;
    const local = isRep2 ? t - repMs : t;
    const sinceTop = local - UP_MS - TOP_MS;
    const climb =
      sinceTop <= 0 ? Math.min(local, UP_MS) : UP_MS * (1 - Math.min(1, sinceTop / DOWN_MS));
    frame.props.push({
      type: 'hud_badge',
      text: isRep2 ? 'LEFT LEAD' : 'RIGHT LEAD',
      second: isRep2
    });

    const LOADED = 910;
    const leadX = isRep2 ? 80 : 82;
    const trailX = isRep2 ? 82 : 80;

    // The body leans in until the chest is over the lead foot (t = LOADED) before the
    // lead leg pushes the hips up.
    const body = sampleMotion(
      [
        { t: 0, hx: 82, hy: 103.5, spine: -1.54, ua: 1.5, fa: 1.32 },
        { t: 480, hx: 81, hy: 104.5, spine: -1.42, ua: 1.42, fa: 1.12 },
        { t: LOADED, hx: 110, hy: 101, spine: -0.98, ua: 1.66, fa: 1.3 },
        { t: 1110, hx: 120, hy: 82, spine: -1.06, ua: 1.5, fa: 1.0 },
        { t: 1360, hx: 131, hy: 59, spine: -1.42, ua: 1.44, fa: 1.12 },
        { t: UP_MS, hx: 133, hy: 54.5, spine: -1.54, ua: 1.5, fa: 1.32 }
      ],
      climb
    );
    const lead = sampleMotion(
      [
        { t: 0, x: leadX, y: 166, sole: 0 },
        { t: 180, x: leadX + 1, y: 149, sole: 0.45 },
        { t: 340, x: 102, y: 119, sole: 0.15 },
        { t: 440, x: 121, y: 110, sole: 0 },
        { t: 560, x: 134, y: 118, sole: 0 },
        { t: UP_MS, x: 134, y: 118, sole: 0 }
      ],
      climb
    );
    // The heel peels up around planted toes, then the foot follows the body onto the box.
    const HEEL_UP = 0.85;
    let trail;
    if (climb <= LOADED) {
      const { sole } = sampleMotion(
        [
          { t: 0, sole: 0 },
          { t: 520, sole: 0 },
          { t: LOADED, sole: HEEL_UP, v: { sole: 0.0009 } }
        ],
        climb
      );
      trail = {
        x: trailX + 10.5 * (1 - Math.cos(sole)),
        y: 166 - 10.5 * Math.sin(sole),
        sole
      };
    } else {
      trail = sampleMotion(
        [
          {
            t: LOADED,
            x: trailX + 10.5 * (1 - Math.cos(HEEL_UP)),
            y: 166 - 10.5 * Math.sin(HEEL_UP),
            sole: HEEL_UP,
            v: { x: 0.007, y: -0.0062, sole: 0.0009 }
          },
          { t: 1030, x: trailX + 7, y: 148, sole: 1.0 },
          { t: 1190, x: trailX + 15, y: 124, sole: 0.95 },
          { t: 1310, x: 110, y: 107, sole: 0.55 },
          { t: 1430, x: 124, y: 109, sole: 0.12 },
          { t: UP_MS, x: 129, y: 118, sole: 0 }
        ],
        climb
      );
    }
    const front = isRep2 ? trail : lead;
    const back = isRep2 ? lead : trail;

    const { hx, spine, ua, fa } = body;
    const hy = body.hy + drop;
    frame.torso = this.torsoFromHip(hx, hy, spine, 1, 0.08);
    const { shoulderX, shoulderY } = frame.torso;

    const legBack = this.solveIK(hx - 2, hy, back.x, back.y + drop, L_THIGH, L_SHIN, -1);
    const legFront = this.solveIK(hx, hy, front.x, front.y + drop, L_THIGH, L_SHIN, -1);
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
      null,
      0,
      0,
      0,
      0,
      back.sole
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
      null,
      0,
      0,
      0,
      0,
      front.sole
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

  // Sole angle for a foot moving between floor and box: it eases from one surface
  // to the other across the box edge instead of switching at a single x.
  const soleOverBox = (leg) => {
    const ay = leg.ey - drop;
    const perp = Math.atan2(leg.ey - leg.jy, leg.ex - leg.jx) - Math.PI * 0.48;
    const airOver = (surfaceY) => this.clamp((surfaceY - 4 - ay) / 10, 0, 1);
    const onBox = this.smoothstep((leg.ex - 98) / 28);
    return perp * this.lerp(airOver(170), airOver(122), onBox);
  };

  // The way up keeps its timing (phases below are fractions of 2400 ms); the jump down follows it.
  const DOWN_AT = 1632;
  const cycleMs = 3700;
  const ms = ((timestamp % cycleMs) + cycleMs) % cycleMs;
  const normT = ms / 2400;
  let hx, hy, spine, ax, ay, ua, fa;
  let sole = null;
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
    hy = this.lerp(84, 55, u);
    spine = this.lerp(-1.24, -1.55, u);
    ax = 140;
    ay = 118;
    ua = this.lerp(0.35, 1.48, u);
    fa = this.lerp(-0.45, 1.32, u);
  } else {
    // Phase 5: Stand -> dip -> spring back off the box -> fall -> absorb -> stand up
    const t = ms - DOWN_AT;
    const TAKEOFF = 640;
    const FLIGHT = 540;
    const LAND = TAKEOFF + FLIGHT;
    const GRAVITY = 0.000755; // px/ms2: real gravity at the figure's height
    const RISE = 0.11; // px/ms the figure leaves the box with
    const BACK = -0.1; // px/ms it travels away from the box
    const landSpeed = GRAVITY * FLIGHT - RISE;
    const fall = -RISE * FLIGHT + (GRAVITY * FLIGHT * FLIGHT) / 2;
    const landX = 130 + BACK * FLIGHT;

    const body = sampleMotion(
      [
        { t: 0, hx: 140, spine: -1.55, ua: 1.48, fa: 1.32 },
        { t: 140, hx: 140, spine: -1.55, ua: 1.48, fa: 1.32 },
        { t: 440, hx: 133, spine: -1.24, ua: 1.86, fa: 1.62 },
        { t: TAKEOFF, hx: 130, spine: -1.4, ua: 1.35, fa: 0.85, v: { hx: BACK } },
        { t: TAKEOFF + 300, hx: 130 + BACK * 300, spine: -1.36, ua: 0.8, fa: 0.3, v: { hx: BACK } },
        { t: LAND, hx: landX, spine: -1.26, ua: 1.15, fa: 0.75, v: { hx: BACK } },
        { t: LAND + 190, hx: landX - 9, spine: -0.98, ua: 1.36, fa: 1.0 },
        { t: LAND + 700, hx: 72, spine: -1.48, ua: 1.42, fa: 1.12 },
        { t: cycleMs - DOWN_AT, hx: 72, spine: -1.48, ua: 1.42, fa: 1.12 }
      ],
      t
    );
    ({ hx, spine, ua, fa } = body);

    // Feet: heels peel up around planted toes, trail in the air, land toes first
    const HEEL_UP = 0.42;
    const TOES_FIRST = 0.14;
    ({ sole } = sampleMotion(
      [
        { t: 0, sole: 0 },
        { t: 460, sole: 0 },
        { t: TAKEOFF, sole: HEEL_UP },
        { t: TAKEOFF + 220, sole: 0.6 },
        { t: LAND, sole: TOES_FIRST },
        { t: LAND + 90, sole: 0 },
        { t: cycleMs - DOWN_AT, sole: 0 }
      ],
      t
    ));
    const TAKEOFF_AX = 140 + 10.5 * (1 - Math.cos(HEEL_UP));
    const TAKEOFF_AY = 118 - 10.5 * Math.sin(HEEL_UP);
    const LAND_AY = 166 - 10.5 * Math.sin(TOES_FIRST);
    if (t < TAKEOFF) {
      hy = sampleMotion(
        [
          { t: 0, hy: 55 },
          { t: 140, hy: 55 },
          { t: 440, hy: 71 },
          { t: TAKEOFF, hy: 57, v: { hy: -RISE } }
        ],
        t
      ).hy;
      ax = 140 + 10.5 * (1 - Math.cos(sole));
      ay = 118 - 10.5 * Math.sin(sole);
    } else if (t < LAND) {
      const f = t - TAKEOFF;
      const u = f / FLIGHT;
      const drift = -RISE * f + (GRAVITY * f * f) / 2;
      hy = 57 + drift;
      ax = this.lerp(TAKEOFF_AX, 74, u);
      ay = TAKEOFF_AY + drift * ((LAND_AY - TAKEOFF_AY) / fall) - 6 * Math.sin(u * Math.PI) ** 2;
    } else {
      hy = sampleMotion(
        [
          { t: LAND, hy: 57 + fall, v: { hy: landSpeed } },
          { t: LAND + 190, hy: 133 },
          { t: LAND + 700, hy: 106 },
          { t: cycleMs - DOWN_AT, hy: 106 }
        ],
        t
      ).hy;
      ax = 74 + 10.5 * (Math.cos(TOES_FIRST) - Math.cos(sole));
      ay = 166 - 10.5 * Math.sin(sole);
    }
  }

  hy += drop;
  ay += drop;
  frame.torso = this.torsoFromHip(hx, hy, spine, 1, 0.08);
  const { shoulderX, shoulderY } = frame.torso;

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
    null,
    0,
    0,
    0,
    0,
    sole ?? soleOverBox(legBack)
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
    null,
    0,
    0,
    0,
    0,
    sole ?? soleOverBox(legFront)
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
export function jumpRope(ctx) {
  const { poseType, timestamp, frame, addLimb } = ctx;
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
export function jumpingJacks(ctx) {
  const { normT, frame, addLimb } = ctx;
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
export function carry(ctx) {
  const { poseType, timestamp, wantLeft, frame, addLimb } = ctx;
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
export function boxJumpOver(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.floorY = 170;
  frame.props.push({ type: 'plyo_box', x: 80, y: 130, w: 40, h: 40 });
  const { isRep2, u, turn } = repWithTurn(timestamp, 2100);
  const stepLift = turnStepLift(turn);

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
  turnInPlace(frame, ax, turn);
  return frame;
}

export function highKnees(ctx) {
  const { timestamp, frame, addLimb } = ctx;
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

export function broadJump(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.floorY = 170;
  frame.props.push({ type: 'jump_lines' });
  const { isRep2, u, turn } = repWithTurn(timestamp, 1800);
  const stepLift = turnStepLift(turn);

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
    ua = this.lerp(0.02, 1.06, f);
    fa = this.lerp(-0.35, 0.64, f);
  } else if (u < 0.94) {
    const d = (u - 0.62) / 0.32;
    if (d < 0.3) {
      const s = this.smoothstep(d / 0.3);
      hx = this.lerp(140, 142, s);
      hy = this.lerp(114, 124, s);
      spine = this.lerp(-1.08, -1.12, s);
      ax = 150;
      ay = 166;
      ua = this.lerp(1.06, 1.12, s);
      fa = this.lerp(0.64, 0.72, s);
    } else {
      const s = this.smoothstep((d - 0.3) / 0.7);
      hx = this.lerp(142, 150, s);
      hy = this.lerp(124, 104, s);
      spine = this.lerp(-1.12, -1.52, s);
      ax = 150;
      ay = 166;
      ua = this.lerp(1.12, 1.48, s);
      fa = this.lerp(0.72, 1.32, s);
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
  turnInPlace(frame, ax, turn);
  return frame;
}

export function bearCrawl(ctx) {
  const { timestamp, frame, addLimb } = ctx;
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
export function run(ctx) {
  const { timestamp, frame, addLimb } = ctx;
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

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const LOCOMOTION_POSES = {
  mountain_climber: mountainClimber,
  box_jump: boxJump,
  box_step_up: boxJump,
  single_unders: jumpRope,
  double_unders: jumpRope,
  jump_rope: jumpRope,
  jumping_jacks: jumpingJacks,
  db_farmers_carry: carry,
  kb_farmers_carry: carry,
  kb_suitcase_carry: carry,
  db_suitcase_carry: carry,
  kb_overhead_carry: carry,
  db_overhead_carry: carry,
  box_jump_over: boxJumpOver,
  high_knees: highKnees,
  broad_jump: broadJump,
  bear_crawl: bearCrawl,
  run
};
