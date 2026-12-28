/**
 * Pose handlers: lying down and upside down (floor presses, dead bugs, single-leg
 * bridges, wall handstand hold), and the moves that use a bench.
 */
import { L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM } from '../constants.js';
import { KinematicMath } from '../math.js';
import { arm, cyc, leg, seg } from './limbs.js';

const { lerp, torsoFromHip, torsoFromShoulder, solveFK, solveIK, solveIK3D } = KinematicMath;
const PI = Math.PI;

// --- Floor press: dumbbells, barbell, single-arm kettlebell (side view) ----
function floorPress(ctx) {
  const { poseType, timestamp, frame, addLimb, wantLeft } = ctx;
  frame.floorY = 168;
  const u = cyc(timestamp, 2600);
  // Lower under control, short pause with the upper arms on the floor, drive up, lock out.
  const up = u < 0.58 ? 1 - seg(u, 0.03, 0.55) : seg(u, 0.61, 0.93);
  const hipX = 110;
  const hipY = 160;
  frame.torso = torsoFromHip(hipX, hipY, PI + 0.02, 1, 0.03);
  const { shoulderX: sx, shoulderY: sy } = frame.torso;
  leg(addLimb, 'legB', hipX - 2, hipY, solveIK(hipX - 2, hipY, 153, 164, L_THIGH, L_SHIN, -1));
  leg(addLimb, 'legF', hipX, hipY, solveIK(hipX, hipY, 156, 164, L_THIGH, L_SHIN, -1));

  // Upper arm swings from the floor (45 degrees out from the ribs) to vertical;
  // the forearm stays stacked under the load the whole way.
  const press = (x, amt, dz) => {
    const a = lerp(0.28, -PI / 2, amt); // elevation of the upper arm
    const out = 0.72 * (1 - amt); // how far the elbow flares toward / away from the camera
    const jx = x + Math.cos(a) * L_UPPER_ARM * Math.cos(out);
    const jy = sy + Math.sin(a) * L_UPPER_ARM;
    const jz = Math.cos(a) * L_UPPER_ARM * Math.sin(out) * dz;
    const tilt = 0.1 * Math.sin(amt * PI);
    return {
      jx,
      jy,
      jz,
      ex: jx - Math.sin(tilt) * L_FOREARM,
      ey: jy - Math.cos(tilt) * L_FOREARM,
      ez: jz
    };
  };
  if (poseType === 'kb_floor_press') {
    const nearWorks = !wantLeft;
    const work = press(nearWorks ? sx : sx - 2, up, nearWorks ? 1 : -1);
    // The free hand rests on the stomach.
    const rest = solveIK3D(
      nearWorks ? sx - 2 : sx,
      sy,
      0,
      sx + 34,
      sy - 8,
      nearWorks ? -6 : 6,
      L_UPPER_ARM,
      L_FOREARM,
      0,
      0.2,
      nearWorks ? -1 : 1
    );
    arm(addLimb, 'armB', sx - 2, sy, nearWorks ? rest : work);
    arm(addLimb, 'armF', sx, sy, nearWorks ? work : rest);
    frame.props.push({
      type: 'kettlebell',
      x: work.ex - 5,
      y: work.ey + 6.5,
      r: 7.2,
      midground: !nearWorks
    });
  } else {
    const b = press(sx - 3, up, -1);
    const f = press(sx, up, 1);
    arm(addLimb, 'armB', sx - 3, sy, b);
    arm(addLimb, 'armF', sx, sy, f);
    if (poseType === 'bb_floor_press') {
      frame.props.push({ type: 'barbell_end', x: f.ex, y: f.ey - 1, r: 9 });
    } else {
      frame.props.push({ type: 'dumbbell_far', x: b.ex, y: b.ey });
      frame.props.push({ type: 'dumbbell_near', x: f.ex, y: f.ey });
    }
  }
  return frame;
}

// --- Dead bug (side view) ---------------------------------------------------
function deadBug(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.floorY = 168;
  const u = cyc(timestamp, 4400);
  const reach = (v) => (v < 0.2 ? seg(v, 0.0, 0.2) : 1 - seg(v, 0.27, 0.47));
  const e1 = u < 0.5 ? reach(u) : 0; // near leg + far arm
  const e2 = u >= 0.5 ? reach(u - 0.5) : 0; // far leg + near arm
  frame.props.push({
    type: 'hud_badge',
    text: u < 0.5 ? 'RIGHT LEG' : 'LEFT LEG',
    second: u >= 0.5
  });
  const hipX = 106;
  const hipY = 160;
  frame.torso = torsoFromHip(hipX, hipY, PI + 0.02, 1, 0.03);
  const { shoulderX: sx, shoulderY: sy } = frame.torso;
  const bugLeg = (x, e, off) =>
    solveFK(x, hipY, lerp(-1.52 + off, -0.1, e), lerp(0.02 + off, -0.04, e), L_THIGH, L_SHIN);
  const bugArm = (x, e, off) =>
    solveFK(x, sy, lerp(-1.54 + off, -2.86, e), lerp(-1.6 + off, -2.92, e), L_UPPER_ARM, L_FOREARM);
  arm(addLimb, 'armB', sx - 2, sy, bugArm(sx - 2, e1, 0.07));
  leg(addLimb, 'legB', hipX - 2, hipY, bugLeg(hipX - 2, e2, 0.07), { surf: 230 });
  leg(addLimb, 'legF', hipX, hipY, bugLeg(hipX, e1, 0), { surf: 230 });
  arm(addLimb, 'armF', sx, sy, bugArm(sx, e2, 0));
  return frame;
}

// --- Single-leg glute bridge (side view) ------------------------------------
function singleLegBridge(ctx) {
  const { timestamp, frame, addLimb, wantLeft } = ctx;
  frame.floorY = 168;
  const u = cyc(timestamp, 2400);
  const p = u < 0.38 ? seg(u, 0.02, 0.36) : 1 - seg(u, 0.44, 0.98); // brief squeeze at the top
  frame.torso = torsoFromShoulder(42, 157, lerp(3.2, 2.66, p), 1, lerp(0.02, 0.5, p));
  const { hipX, hipY, shoulderX: sx, shoulderY: sy } = frame.torso;
  const work = (x) => solveIK(x, hipY, x === hipX ? 126 : 124, 164, L_THIGH, L_SHIN, -1);
  // The free leg stays straight, thighs level, and lines up with the body at the top.
  const a = lerp(-0.72, -0.5, p);
  const free = (x) => solveFK(x, hipY, a, a + 0.03, L_THIGH, L_SHIN);
  leg(
    addLimb,
    'legB',
    hipX - 2,
    hipY,
    wantLeft ? work(hipX - 2) : free(hipX - 2),
    wantLeft ? {} : { surf: 230 }
  );
  leg(
    addLimb,
    'legF',
    hipX,
    hipY,
    wantLeft ? free(hipX) : work(hipX),
    wantLeft ? { surf: 230 } : {}
  );
  arm(addLimb, 'arm', sx, sy, solveIK(sx, sy, sx + 48.6, 164, L_UPPER_ARM, L_FOREARM, 1));
  return frame;
}

// --- Wall handstand hold (side view) ----------------------------------------
function handstandHold(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  frame.props.push({ type: 'wall', x: 136, y1: 4, y2: 170 });
  // Back to the wall: arms locked, body in one line, heels resting on the wall.
  const breath = Math.sin(cyc(timestamp, 3400) * PI * 2);
  const sx = 118 + 0.3 * breath;
  const sy = 118.4;
  frame.torso = torsoFromShoulder(sx, sy, 1.63 + 0.006 * breath, 1, 0.04);
  const { hipX, hipY } = frame.torso;
  const up = (x, ax) => solveIK(x, hipY, ax, hipY - 63.3, L_THIGH, L_SHIN, -1);
  leg(addLimb, 'legB', hipX + 2, hipY, up(hipX + 2, 131), { surf: 200 });
  leg(addLimb, 'legF', hipX, hipY, up(hipX, 130), { surf: 200 });
  arm(addLimb, 'arm', sx, sy, solveIK(sx, sy, 118, 167, L_UPPER_ARM, L_FOREARM, 1));
  return frame;
}

// --- Bench moves (side view). drawn as the `bench` prop --------------
const BENCH_TOP = 140;
const addBench = (frame, x, w) =>
  frame.props.push({ type: 'bench', x, y: BENCH_TOP, w, floorY: frame.floorY });

function benchPress(ctx) {
  const { poseType, timestamp, frame, addLimb } = ctx;
  const bar = poseType === 'bb_bench_press';
  addBench(frame, 36, 84);
  const u = cyc(timestamp, 2600);
  // Lower to the chest, light touch, drive up, lock out.
  const up = u < 0.58 ? 1 - seg(u, 0.04, 0.56) : seg(u, 0.6, 0.92);
  const hipX = 112;
  const hipY = 135.5;
  frame.torso = torsoFromHip(hipX, hipY, PI + 0.01, 1, 0.02);
  const { shoulderX: sx, shoulderY: sy } = frame.torso;
  leg(addLimb, 'legB', hipX - 2, hipY, solveIK(hipX - 2, hipY, 135, 166, L_THIGH, L_SHIN, -1));
  leg(addLimb, 'legF', hipX, hipY, solveIK(hipX, hipY, 138, 166, L_THIGH, L_SHIN, -1));
  // On a bench the elbows can travel below the body, unlike on the floor.
  const press = (x, dz) => {
    const a = lerp(bar ? 0.6 : 0.68, -PI / 2, up);
    const out = 0.9 * (1 - up);
    const jx = x + Math.cos(a) * L_UPPER_ARM * Math.cos(out);
    const jy = sy + Math.sin(a) * L_UPPER_ARM;
    const jz = Math.cos(a) * L_UPPER_ARM * Math.sin(out) * dz;
    const tilt = 0.1 * Math.sin(up * PI);
    return {
      jx,
      jy,
      jz,
      ex: jx - Math.sin(tilt) * L_FOREARM,
      ey: jy - Math.cos(tilt) * L_FOREARM,
      ez: jz
    };
  };
  const b = press(sx - 3, -1);
  const f = press(sx, 1);
  arm(addLimb, 'armB', sx - 3, sy, b);
  arm(addLimb, 'armF', sx, sy, f);
  if (bar) frame.props.push({ type: 'barbell_end', x: f.ex, y: f.ey - 1, r: 9 });
  else {
    frame.props.push({ type: 'dumbbell_far', x: b.ex, y: b.ey });
    frame.props.push({ type: 'dumbbell_near', x: f.ex, y: f.ey });
  }
  return frame;
}

function benchRow(ctx) {
  const { timestamp, frame, addLimb, wantLeft } = ctx;
  addBench(frame, 42, 104);
  const u = cyc(timestamp, 2200);
  const pull = u < 0.38 ? seg(u, 0.02, 0.36) : 1 - seg(u, 0.41, 0.99);
  const hipX = 84;
  const hipY = 104;
  frame.torso = torsoFromHip(hipX, hipY, -0.335 - 0.02 * pull, 1, 0.1);
  const { shoulderX: sx, shoulderY: sy } = frame.torso;
  // One knee and hand rest on the bench; the other foot stands on the floor.
  const kneel = (x) => ({ jx: x + 1, jy: hipY + 31.98, ex: x - 31, ey: hipY + 32.2 });
  const stand = (x) => solveIK(x, hipY, x - 5, 166, L_THIGH, L_SHIN, -1);
  const prop = (x) => solveIK(x, sy, x + 3, 137, L_UPPER_ARM, L_FOREARM, 1);
  const row = (x) =>
    solveIK(
      x,
      sy,
      lerp(x + 1, x - 25, pull),
      lerp(sy + 48, sy + 23, pull),
      L_UPPER_ARM,
      L_FOREARM,
      1
    );
  const nearWorks = !wantLeft;
  const ab = nearWorks ? prop(sx - 2) : row(sx - 2);
  const af = nearWorks ? row(sx) : prop(sx);
  arm(addLimb, 'armB', sx - 2, sy, ab);
  leg(
    addLimb,
    'legB',
    hipX - 2,
    hipY,
    nearWorks ? kneel(hipX - 2) : stand(hipX - 2),
    nearWorks ? { end: 'foot_pointed' } : {}
  );
  leg(
    addLimb,
    'legF',
    hipX,
    hipY,
    nearWorks ? stand(hipX) : kneel(hipX),
    nearWorks ? {} : { end: 'foot_pointed' }
  );
  arm(addLimb, 'armF', sx, sy, af);
  const w = nearWorks ? af : ab;
  frame.props.push({ type: nearWorks ? 'dumbbell_near' : 'dumbbell_far', x: w.ex, y: w.ey });
  return frame;
}

function benchPushup(ctx) {
  const { poseType, timestamp, frame, addLimb } = ctx;
  const incline = poseType === 'incline_pushup';
  const p = 0.5 - 0.5 * Math.cos(cyc(timestamp, 2400) * PI * 2);
  const toe = incline ? [32, 167] : [50, 137];
  const hand = incline ? [129, 138] : [155, 166];
  if (incline) addBench(frame, 120, 50);
  else addBench(frame, 20, 46);
  const a = incline ? lerp(-0.655, -0.3, p) : lerp(-0.085, 0.26, p);
  const sole = a + PI * 0.52;
  const ankle = [toe[0] - Math.cos(sole) * 10.5, toe[1] - Math.sin(sole) * 10.5];
  const hipX = ankle[0] + Math.cos(a) * 63.8;
  const hipY = ankle[1] + Math.sin(a) * 63.8;
  frame.torso = torsoFromHip(hipX, hipY, a, 1, incline ? -0.05 : lerp(-0.06, -0.22, p));
  const { shoulderX: sx, shoulderY: sy } = frame.torso;
  leg(
    addLimb,
    'legB',
    hipX - 2,
    hipY,
    solveIK(hipX - 2, hipY, ankle[0] - 2, ankle[1], L_THIGH, L_SHIN, -1),
    { sole }
  );
  leg(addLimb, 'legF', hipX, hipY, solveIK(hipX, hipY, ankle[0], ankle[1], L_THIGH, L_SHIN, -1), {
    sole
  });
  arm(addLimb, 'arm', sx, sy, solveIK(sx, sy, hand[0], hand[1], L_UPPER_ARM, L_FOREARM, 1));
  return frame;
}

function benchDip(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  addBench(frame, 16, 48);
  const p = 0.5 - 0.5 * Math.cos(cyc(timestamp, 2400) * PI * 2);
  frame.torso = torsoFromShoulder(
    lerp(69, 76, p),
    lerp(91.5, 115, p),
    lerp(-1.54, -1.5, p),
    1,
    0.06
  );
  const { hipX, hipY, shoulderX: sx, shoulderY: sy } = frame.torso;
  leg(addLimb, 'legB', hipX - 2, hipY, solveIK(hipX - 2, hipY, 122, 166, L_THIGH, L_SHIN, -1));
  leg(addLimb, 'legF', hipX, hipY, solveIK(hipX, hipY, 124, 166, L_THIGH, L_SHIN, -1));
  arm(addLimb, 'arm', sx, sy, solveIK(sx, sy, 60, 139, L_UPPER_ARM, L_FOREARM, 1));
  return frame;
}

function benchHipThrust(ctx) {
  const { timestamp, frame, addLimb } = ctx;
  addBench(frame, 20, 46);
  const u = cyc(timestamp, 2400);
  const p = u < 0.38 ? seg(u, 0.02, 0.36) : 1 - seg(u, 0.44, 0.98); // brief squeeze at the top
  // Upper back pivots on the bench edge; chin stays tucked.
  frame.torso = torsoFromShoulder(58, 134.5, PI + lerp(0.56, 0.0, p), 1, lerp(0.12, 0.5, p));
  const { hipX, hipY, shoulderX: sx, shoulderY: sy } = frame.torso;
  leg(addLimb, 'legB', hipX - 2, hipY, solveIK(hipX - 2, hipY, 134, 166, L_THIGH, L_SHIN, -1));
  leg(addLimb, 'legF', hipX, hipY, solveIK(hipX, hipY, 137, 166, L_THIGH, L_SHIN, -1));
  const nx = Math.sin(frame.torso.spineAngle) * 6;
  const ny = -Math.cos(frame.torso.spineAngle) * 6;
  arm(
    addLimb,
    'arm',
    sx,
    sy,
    solveIK(sx, sy, lerp(sx, hipX, 0.84) - nx, lerp(sy, hipY, 0.84) - ny, L_UPPER_ARM, L_FOREARM, 1)
  );
  return frame;
}

/** poseType -> handler. Types sharing a handler are explicit aliases. */
export const BENCH_AND_FLOOR_POSES = {
  db_floor_press: floorPress,
  bb_floor_press: floorPress,
  kb_floor_press: floorPress,
  dead_bug: deadBug,
  single_leg_bridge: singleLegBridge,
  handstand_hold: handstandHold,
  bb_bench_press: benchPress,
  db_bench_press: benchPress,
  db_bench_row: benchRow,
  incline_pushup: benchPushup,
  bench_decline_pushup: benchPushup,
  bench_dip: benchDip,
  bench_hip_thrust: benchHipThrust
};
