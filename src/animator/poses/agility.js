/**
 * Pose handlers: side to side and there and back (lateral lunges, skater hops,
 * shuttle runs, burpee box jump-overs), and dumbbell step-ups.
 */
import { L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM, L_TORSO } from '../constants.js';
import { KinematicMath } from '../math.js';
import { boxJump } from './locomotion.js';
import { arm, cyc, leg, lin, seg, track } from './limbs.js';

const {
  lerp,
  smoothstep: ss,
  torsoFromHip,
  solveFK,
  solveIK,
  solveIK3D,
  solveFrontArm,
  sampleSpline
} = KinematicMath;
const PI = Math.PI;

// --- Front-view helpers -----------------------------------------------------
function frontBody(frame, mx, my, lean) {
  const sxm = mx + lean;
  const sym = my - Math.sqrt(L_TORSO * L_TORSO - lean * lean);
  frame.frontTorso = {
    leftShoulderX: sxm - 13,
    rightShoulderX: sxm + 13,
    shoulderY: sym,
    leftHipX: mx - 9,
    rightHipX: mx + 9,
    hipY: my,
    headX: sxm + lean * 0.3,
    headY: sym - 14
  };
  return { sxm, sym };
}

// --- Alternating lateral lunge (front view) ---------------------------------
function lateralLunge(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.view = 'front';
  const cy = cyc(timestamp, 4400);
  const second = cy >= 0.5;
  const s = second ? -1 : 1;
  const u = second ? (cy - 0.5) * 2 : cy * 2;
  frame.props.push({ type: 'hud_badge', text: second ? 'LEFT LUNGE' : 'RIGHT LUNGE', second });
  // Step out, sit back over that heel, hold, then push the floor away to return.
  const sit = u < 0.6 ? seg(u, 0.1, 0.5) : 1 - seg(u, 0.6, 0.9);
  const foot = u < 0.55 ? seg(u, 0.06, 0.3) : 1 - seg(u, 0.7, 0.94);
  const air = Math.sin(PI * (u < 0.55 ? lin(u, 0.06, 0.3) : lin(u, 0.7, 0.94)));
  const mx = 100 + s * 46 * sit;
  const my = 104.5 + 36 * sit ** 1.7;
  const lean = -s * 5 * sit;
  const { sxm, sym } = frontBody(frame, mx, my, lean);

  const plantHip = [mx - s * 9, my];
  const plantFoot = [100 - s * 9, 166];
  const d = Math.hypot(plantFoot[0] - plantHip[0], plantFoot[1] - plantHip[1]);
  // Hips travel back far enough that the planted leg stays straight.
  const hz = -Math.sqrt(Math.max(0, 63.9 * 63.9 - d * d));
  const plant = solveIK3D(
    plantHip[0],
    plantHip[1],
    hz,
    plantFoot[0],
    plantFoot[1],
    0,
    L_THIGH,
    L_SHIN,
    -s,
    0,
    0.4
  );
  const fx = 100 + s * lerp(9, 63, foot);
  const move = solveIK3D(mx + s * 9, my, hz, fx, 166 - 9 * air, 0, L_THIGH, L_SHIN, s * 0.45, 0, 1);
  const L = s > 0 ? plant : move;
  const R = s > 0 ? move : plant;
  leg(addLimb, 'legL', mx - 9, my, L, { end: 'foot_front', z1: hz });
  leg(addLimb, 'legR', mx + 9, my, R, { end: 'foot_front', z1: hz });

  const handY = sym + 25 - 13 * sit;
  arm(addLimb, 'armL', sxm - 13, sym, solveFrontArm(sxm - 13, sym, sxm - 7 + 2 * sit, handY, true));
  arm(
    addLimb,
    'armR',
    sxm + 13,
    sym,
    solveFrontArm(sxm + 13, sym, sxm + 7 - 2 * sit, handY, false)
  );
  return frame;
}

// --- Skater hops (front view) -----------------------------------------------
function skater(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.view = 'front';
  const cy = cyc(timestamp, 2300);
  const mirror = cy >= 0.5;
  const u = mirror ? (cy - 0.5) * 2 : cy * 2;
  // Described for standing on the screen-left foot and leaping right; mirrored for the way back.
  const TO = 0.64; // take-off
  const m = (x) => (mirror ? 200 - x : x);
  const dir = mirror ? -1 : 1;
  let hx;
  let hy;
  if (u < TO) {
    const v = u / TO;
    const h00 = 2 * v ** 3 - 3 * v ** 2 + 1;
    const h10 = v ** 3 - 2 * v ** 2 + v;
    const h01 = -2 * v ** 3 + 3 * v ** 2;
    const h11 = v ** 3 - v ** 2;
    hx = h00 * 72 + h10 * -44 + h01 * 80 + h11 * 70;
    hy = 110 + 21 * Math.sin(PI * v) ** 1.25;
  } else {
    const f = (u - TO) / (1 - TO);
    hx = lerp(80, 128, f);
    hy = 110 - 4 * 13 * f * (1 - f);
  }
  const [lean] = track(
    [
      [0, -3],
      [0.3, -9],
      [TO, 2],
      [1, 3]
    ],
    u
  );
  const { sxm, sym } = frontBody(frame, m(hx), hy, lean * dir);

  // Standing foot: planted, then trails behind after the leap.
  const stand =
    u < TO
      ? [60, 166, 0]
      : track(
          [
            [TO, 60, 166, 0],
            [0.82, 74, 150, -14],
            [1, 104, 154, -20]
          ],
          u
        );
  // Free foot: sweeps behind the standing leg, then swings out to land.
  const free = track(
    [
      [0, 96, 154, -20],
      [0.3, 31, 157, -24],
      [0.46, 48, 152, -24],
      [TO, 98, 144, -4],
      [0.84, 128, 150, 0],
      [1, 140, 166, 0]
    ],
    u
  );
  // Screen-left limbs belong to the left side unless mirrored.
  const hip = (k) => m(hx + k * 9);
  const a = solveIK3D(
    hip(-1),
    hy,
    0,
    m(stand[0]),
    stand[1],
    stand[2],
    L_THIGH,
    L_SHIN,
    dir * -0.35,
    0,
    1
  );
  const b = solveIK3D(
    hip(1),
    hy,
    0,
    m(free[0]),
    free[1],
    free[2],
    L_THIGH,
    L_SHIN,
    dir * 0.5,
    0.2,
    0.7
  );
  const legs = {
    [mirror ? 'R' : 'L']: [hip(-1), a, stand[2]],
    [mirror ? 'L' : 'R']: [hip(1), b, free[2]]
  };
  for (const n of ['L', 'R']) {
    leg(addLimb, `leg${n}`, legs[n][0], hy, legs[n][1], {
      end: 'foot_front',
      zo: legs[n][2] < -6 ? -1 : 0
    });
  }

  // The arm opposite the standing leg reaches down across; the other swings back.
  const reach = track(
    [
      [0, 18, 40, 12],
      [0.3, -14, 41, 16],
      [TO, 18, 34, 14],
      [1, 27, 42, -6]
    ],
    u
  );
  const back = track(
    [
      [0, -27, 42, -6],
      [0.3, -42, 31, -14],
      [TO, -30, 34, 4],
      [1, -18, 40, 12]
    ],
    u
  );
  const shX = (k) => sxm + dir * k * 13;
  const c = solveIK3D(
    shX(1),
    sym,
    0,
    sxm + dir * reach[0],
    sym + reach[1],
    reach[2],
    L_UPPER_ARM,
    L_FOREARM,
    dir * 0.6,
    0.2,
    -0.8
  );
  const e = solveIK3D(
    shX(-1),
    sym,
    0,
    sxm + dir * back[0],
    sym + back[1],
    back[2],
    L_UPPER_ARM,
    L_FOREARM,
    -dir * 0.6,
    0.2,
    -0.8
  );
  const arms = { [mirror ? 'L' : 'R']: [shX(1), c], [mirror ? 'R' : 'L']: [shX(-1), e] };
  for (const n of ['L', 'R']) arm(addLimb, `arm${n}`, arms[n][0], sym, arms[n][1]);
  return frame;
}

// --- Side-view body that can turn around its vertical axis ------------------
// yaw 0 faces right, PI faces left; in between, joints swing through depth so the
// turn is smooth instead of a flip. Feet are given in world space (they stay planted).
function turningBody(ctx, st) {
  const { frame, addLimb } = ctx;
  const c = Math.cos(st.yaw);
  const s = Math.sin(st.yaw);
  frame.torso = torsoFromHip(st.hx, st.hy, st.spine, 1, (st.neck ?? 0) * c);
  frame.torso.facingDir = Math.abs(c) > 0.999 ? Math.sign(c) : c;
  const { shoulderX: sx, shoulderY: sy } = frame.torso;
  const dir = c >= 0 ? 1 : -1;
  const footEnd = Math.abs(c) < 0.55 ? 'foot_front' : 'foot';
  const oneLeg = (name, x, f) =>
    leg(addLimb, name, x, st.hy, solveIK3D(x, st.hy, 0, f.x, f.y, 0, L_THIGH, L_SHIN, c, 0, s), {
      end: footEnd,
      dir,
      surf: f.surf ?? null
    });
  // Hands are offsets from the shoulder in the body's own forward direction.
  const oneArm = (name, x, h) => {
    const l = solveIK(0, 0, h.x, h.y, L_UPPER_ARM, L_FOREARM, 1);
    arm(addLimb, name, x, sy, {
      jx: x + l.jx * c,
      jy: sy + l.jy,
      jz: l.jx * s,
      ex: x + l.ex * c,
      ey: sy + l.ey,
      ez: l.ex * s
    });
  };
  if (st.handB) oneArm('armB', sx - 2, st.handB);
  oneLeg('legB', st.hx - 2 * dir * Math.abs(c), st.footB);
  oneLeg('legF', st.hx, st.footF);
  oneArm('armF', sx, st.handF);
  return frame;
}

// --- Shuttle run (side view, camera follows) --------------------------------
const RUN_LEG = [
  { thigh: 0.58, shin: 2.1 },
  { thigh: 1.05, shin: 1.48 },
  { thigh: 1.32, shin: 1.85 },
  { thigh: 2.12, shin: 2.32 },
  { thigh: 1.62, shin: 2.95 },
  { thigh: 1.0, shin: 2.5 }
];
const RUN_ARM = [
  { upper: 2.22, forearm: 0.7 },
  { upper: 1.85, forearm: 0.4 },
  { upper: 1.35, forearm: -0.1 },
  { upper: 0.82, forearm: -0.48 },
  { upper: 1.25, forearm: -0.15 },
  { upper: 1.8, forearm: 0.35 }
];
function shuttleRun(ctx) {
  const { timestamp, frame } = ctx;
  const TRIP = 2500;
  const t2 = cyc(timestamp, TRIP * 2) * 2;
  const back = t2 >= 1;
  const ms = (back ? t2 - 1 : t2) * TRIP;
  // 0-1360 run, brake and drop, touch the line, then rise while turning.
  const RUN = 1360;
  const w = ms < 700 ? 1 - ss(ms / 240) : ss((ms - (RUN - 130)) / 260); // 0 = running, 1 = planted
  const down = ms < 700 ? 0 : ss((ms - RUN + 60) / 420) * (1 - ss((ms - 1980) / 420));
  const turn = ss((ms - 2030) / 400);

  // Distance covered by the camera: speed ramps up, holds, and ramps to zero.
  const speed = 0.2;
  const dist = (x) => {
    const a = 300;
    const b = 1180;
    const e = 330;
    if (x < a) return (speed * x * x) / (2 * a);
    if (x < b) return speed * (a / 2 + x - a);
    const q = Math.min(x - b, e);
    return speed * (a / 2 + b - a + q - (q * q) / (2 * e));
  };
  const total = dist(TRIP);
  const world = back ? total - dist(ms) : dist(ms);

  const ph = 0.5 + ms / 800;
  const bounce = Math.cos(ph * PI * 4) * 3.5;
  const hx = 100;
  const hy = lerp(lerp(104.5 - bounce, 112, w), 135, down);
  const f = back ? -1 : 1;
  const gait = (o) => {
    const k = sampleSpline(RUN_LEG, ph + o);
    const l = solveFK(0, hy, k.thigh, k.shin, L_THIGH, L_SHIN);
    return [l.ex, Math.min(166, l.ey)];
  };
  // Planted feet: where each foot is in the split stance, in this trip's own direction.
  const early = ms < 700;
  const gF = gait(0);
  const gB = gait(0.5);
  const pF = early ? -24 : 24;
  const pB = early ? 28 : -28;
  const footF = { x: hx + f * lerp(gF[0], pF, w), y: lerp(gF[1], 166, w) };
  const footB = {
    x: hx + f * lerp(gB[0], pB, w),
    y: lerp(gB[1], early ? 166 : lerp(164, 166, turn), w)
  };

  const armAt = (o) => {
    const k = sampleSpline(RUN_ARM, ph + o);
    const l = solveFK(0, 0, k.upper, k.forearm, L_UPPER_ARM, L_FOREARM);
    return { x: l.ex, y: l.ey };
  };
  const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  const ready = { x: 16, y: 32 };
  let handF = mix(armAt(0), ready, w);
  let handB = mix(armAt(0.5), { x: -4, y: 38 }, w);
  handF = mix(handF, { x: 5, y: 47 }, down);
  handB = mix(handB, { x: -26, y: 24 }, down);

  const fold = lerp(-1.36, -0.4, down); // spine angle in the running direction
  const lean = -PI / 2 + (fold + PI / 2) * Math.cos(turn * PI);
  const spine = back ? -PI - lean : lean;
  frame.props.push({ type: 'shuttle_lane', left: 40 - world, right: 160 + total - world, world });
  return turningBody(ctx, {
    hx,
    hy,
    spine,
    yaw: (back ? PI : 0) + turn * PI,
    neck: lerp(-0.18, -0.35, down),
    footF,
    footB,
    handF,
    handB
  });
}

// --- Burpee box jump-over (side view, camera follows) -----------------------
function burpeeBoxJumpOver(ctx) {
  const { timestamp, frame } = ctx;
  const REP = 3700;
  const t2 = cyc(timestamp, REP * 2) * 2;
  const back = t2 >= 1;
  const ms = (back ? t2 - 1 : t2) * REP;
  // Written for the rep that starts left of the box; the return rep is its mirror image.
  const BOX = { l: 160, r: 194, top: 134 };
  const MID = 177;
  const S = 106; // where the feet stand
  const E = 2 * MID - S;
  const [hx, spine] = (() => {
    if (ms < 1800) {
      return track(
        [
          [0, S, -1.55],
          [380, 91, -0.45],
          [660, 84, -0.42],
          [900, 83, -0.2],
          [1150, 83, -0.62],
          [1480, 94, -0.95],
          [1800, 112, -1.36]
        ],
        ms
      );
    }
    if (ms < 2130)
      return [lerp(112, 173, lin(ms, 1800, 2130)), lerp(-1.36, -1.2, lin(ms, 1800, 2130))];
    if (ms < 2430)
      return track(
        [
          [2130, 173, -1.2],
          [2270, 176, -1.22],
          [2430, 183, -1.34]
        ],
        ms
      );
    if (ms < 2760)
      return [lerp(183, E - 5, lin(ms, 2430, 2760)), lerp(-1.34, -1.24, lin(ms, 2430, 2760))];
    return track(
      [
        [2760, E - 5, -1.24],
        [2890, E - 4, -1.22],
        [3230, E, -1.55],
        [REP, E, -1.55]
      ],
      ms
    );
  })();
  const arc = (a, b, h, t) => lerp(a, b, t) - 4 * h * t * (1 - t);
  let hy;
  let ax;
  let ay;
  if (ms < 1480) {
    [hy] = track(
      [
        [0, 104.5],
        [380, 139],
        [520, 127],
        [660, 138],
        [900, 155],
        [1150, 147],
        [1310, 124],
        [1480, 131]
      ],
      ms
    );
    const out = lin(ms, 380, 660);
    const inn = lin(ms, 1150, 1480);
    ax = ms < 1150 ? lerp(S, 26, ss(out)) - 3 * seg(ms, 660, 900) : lerp(23, S, ss(inn));
    ay =
      ms < 1150
        ? lerp(166, 164, ss(out)) - 10 * Math.sin(out * PI)
        : lerp(164, 166, ss(inn)) - 15 * Math.sin(inn * PI);
  } else if (ms < 1800) {
    const q = lin(ms, 1480, 1800);
    hy = lerp(131, 101, q * q * (2 - q));
    ax = lerp(S, S + 2, q ** 3);
    ay = lerp(166, 162, q ** 3);
  } else if (ms < 2130) {
    const q = lin(ms, 1800, 2130);
    hy = arc(101, 100, 19, q);
    ax = lerp(S + 2, MID, q);
    ay = arc(162, 130, 27, q);
  } else if (ms < 2430) {
    [hy] = track(
      [
        [2130, 100],
        [2270, 108],
        [2430, 88]
      ],
      ms
    );
    ax = MID;
    ay = lerp(130, 127, lin(ms, 2350, 2430) ** 2);
  } else if (ms < 2760) {
    const q = lin(ms, 2430, 2760);
    hy = arc(88, 116, 14, q);
    ax = lerp(MID, E, q);
    ay = arc(127, 166, 22, q);
  } else {
    [hy] = track(
      [
        [2760, 116],
        [2890, 126],
        [3230, 104.5],
        [REP, 104.5]
      ],
      ms
    );
    ax = E;
    ay = 166;
  }
  // Hands: a swing relative to the shoulder, blended with a fixed spot on the floor.
  const [ang, len] = track(
    [
      [0, 1.4, 41],
      [380, 1.6, 45],
      [1300, 1.6, 45],
      [1520, 1.95, 44],
      [1800, -0.25, 42],
      [2000, -0.1, 41],
      [2130, 0.6, 42],
      [2280, 1.35, 43],
      [2430, 0.4, 42],
      [2620, 0.2, 42],
      [2760, 0.7, 42],
      [3230, 1.4, 41],
      [REP, 1.4, 41]
    ],
    ms
  );
  const grip = seg(ms, 60, 380) * (1 - seg(ms, 1160, 1400));
  const shX = hx + Math.cos(spine) * L_TORSO;
  const shY = hy + Math.sin(spine) * L_TORSO;
  const hand = {
    x: lerp(Math.cos(ang) * len, 127 - shX, grip),
    y: lerp(Math.sin(ang) * len, 164 - shY, grip)
  };
  const turn = seg(ms, 3200, REP);

  const PAN = 2 * (MID - 100);
  const cam = PAN * seg(ms, 1650, 2950);
  const view = (x) => (back ? 2 * MID - x - (PAN - cam) : x - cam);
  const over = ax > BOX.l - 4 && ax < BOX.r + 4;
  frame.props.push({
    type: 'plyo_box',
    x: back ? view(BOX.r) : view(BOX.l),
    y: BOX.top,
    w: BOX.r - BOX.l,
    h: 170 - BOX.top
  });
  const surf = over ? BOX.top : 170;
  return turningBody(ctx, {
    hx: view(hx),
    hy,
    spine: back ? -PI - spine : spine,
    yaw: (back ? PI : 0) + turn * PI,
    neck: 0.05,
    footF: { x: view(ax), y: ay, surf },
    footB: { x: view(ax - lerp(2.5, -2.5, turn)), y: ay, surf },
    handF: hand
  });
}

// --- Dumbbell step-ups: the box step-up with a dumbbell in each hand ---------
function dbStepUp(ctx) {
  const frame = boxJump.call(this, { ...ctx, poseType: 'box_step_up' });
  const legs = frame.limbs.filter((l) => l.kind !== 'arm');
  frame.limbs.length = 0;
  const { shoulderX: sx, shoulderY: sy } = frame.torso;
  const hang = (x, dx) => solveIK(x, sy, x + dx, sy + 48.4, L_UPPER_ARM, L_FOREARM, 1);
  const b = hang(sx - 2, 1);
  const f = hang(sx, 2);
  arm(ctx.addLimb, 'armB', sx - 2, sy, b);
  frame.limbs.push(...legs);
  arm(ctx.addLimb, 'armF', sx, sy, f);
  frame.props.push({ type: 'dumbbell_far', x: b.ex, y: b.ey + 1 });
  frame.props.push({ type: 'dumbbell_near', x: f.ex, y: f.ey + 1 });
  return frame;
}

/** poseType -> handler. */
export const AGILITY_POSES = {
  lateral_lunge: lateralLunge,
  skater_hop: skater,
  shuttle_run: shuttleRun,
  burpee_box_jump_over: burpeeBoxJumpOver,
  db_step_up: dbStepUp
};
