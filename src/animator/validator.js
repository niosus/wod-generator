import { L_TORSO, L_THIGH, L_SHIN, L_UPPER_ARM, L_FOREARM, L_NECK } from './constants.js';
import { computePose as defaultComputePose } from './poses.js';
import { footSole } from './foot.js';

// Largest move any drawn point may make within 1 ms. The fastest real movement
// (a med ball slam) stays near 1.2px; the near and far limb swap roles by 2px.
const MAX_JUMP_PX = 3;
const JUMP_WINDOW_MS = 1;
const SAMPLE_MS = 10;
const CANVAS_PX = 200;
// A hairline of the outline may touch the edge; more than that reads as cut off.
const MAX_CUT_PX = 1;
// Drawn radii, including half the outline that carries the ink
const HEAD_R = 10.9;
const JOINT_R = 3;
const HAND_R = 3.6;
const FOOT_R = 2.1;

/**
 * Every point of the figure and its held weights as drawn on the 200px canvas:
 * `[name, x, y, radius]`, with radius 0 for points only used to track motion.
 */
function drawnPoints(f) {
  const points = [];
  const scale = f.scale || 1;
  const ox = f.originX ?? 100;
  const oy = f.originY ?? f.floorY;
  const add = (name, x, y, r) => {
    if (x == null || y == null) return;
    points.push([name, ox + (x - ox) * scale, oy + (y - oy) * scale, r * scale]);
  };
  if (f.view === 'side') {
    const t = f.torso;
    add('hip', t.hipX, t.hipY, JOINT_R);
    add('shoulder', t.shoulderX, t.shoulderY, JOINT_R);
    add('head', t.headX, t.headY, HEAD_R);
  } else {
    const t = f.frontTorso;
    add('left hip', t.leftHipX, t.leftHipY ?? t.hipY, JOINT_R);
    add('right hip', t.rightHipX, t.rightHipY ?? t.hipY, JOINT_R);
    add('left shoulder', t.leftShoulderX, t.leftShoulderY ?? t.shoulderY, JOINT_R);
    add('right shoulder', t.rightShoulderX, t.rightShoulderY ?? t.shoulderY, JOINT_R);
    add('head', t.headX, t.headY, HEAD_R);
  }
  for (const limb of f.limbs) {
    const isLeg = limb.kind === 'leg';
    add(`${limb.name} ${isLeg ? 'knee' : 'elbow'}`, limb.jx, limb.jy, JOINT_R);
    add(`${limb.name} ${isLeg ? 'ankle' : 'hand'}`, limb.x2, limb.y2, isLeg ? FOOT_R : HAND_R);
    if (limb.endType === 'foot' || limb.endType === 'foot_pointed') {
      const { angle, front } = footSole(limb);
      add(
        `${limb.name} toes`,
        limb.x2 + Math.cos(angle) * front,
        limb.y2 + Math.sin(angle) * front,
        FOOT_R
      );
    }
  }
  f.props.forEach((p, i) => {
    const isBall = p.type === 'med_ball' || p.type === 'kettlebell';
    add(`${p.type} ${i}`, p.x, p.y, isBall ? p.r : 0);
  });
  return points;
}

/** Length of the pose's loop, found by comparing frames; 0 for a still pose. */
function findCycleMs(compute) {
  const probes = [37, 411, 903, 1777, 2503];
  const key = (ms) =>
    drawnPoints(compute(ms))
      .map(([, x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
      .join(' ');
  const wanted = probes.map(key);
  if (new Set([...wanted, key(0), key(60), key(300)]).size === 1) return 0;
  for (let ms = 100; ms <= 12000; ms += 10) {
    if (probes.every((p, i) => key(p + ms) === wanted[i])) return ms;
  }
  return 12000;
}

/**
 * Finds points that jump instead of moving. A fast movement covers less
 * distance the closer two frames are; a jump doesn't. So each step that moves a
 * point too far is halved until it is 1 ms long, and what is left is a jump.
 */
function checkSmoothness(compute, cycleMs) {
  const violations = [];
  const at = (ms) => new Map(drawnPoints(compute(ms)).map(([name, x, y]) => [name, [x, y]]));
  const largestMove = (a, b) => {
    let worst = { px: 0, name: '' };
    for (const [name, [x, y]] of b) {
      const before = a.get(name);
      if (!before) continue;
      const px = Math.hypot(x - before[0], y - before[1]);
      if (px > worst.px) worst = { px, name };
    }
    return worst;
  };
  const search = (t0, a, t1, b) => {
    const { px, name } = largestMove(a, b);
    if (px <= MAX_JUMP_PX) return;
    if (t1 - t0 <= JUMP_WINDOW_MS) {
      violations.push(`at ${Math.round(t1)}ms: ${name} jumps ${px.toFixed(1)}px`);
      return;
    }
    const mid = (t0 + t1) / 2;
    const m = at(mid);
    search(t0, a, mid, m);
    search(mid, m, t1, b);
  };
  let prev = at(0);
  // One step past the end, so the loop's own seam is checked too
  for (let t = 0; t < cycleMs + SAMPLE_MS; t += SAMPLE_MS) {
    const next = at(t + SAMPLE_MS);
    search(t, prev, t + SAMPLE_MS, next);
    prev = next;
  }
  return violations;
}

/** Finds body parts and balls that leave the canvas; reports each one's worst moment. */
function checkInView(compute, cycleMs) {
  const worst = new Map();
  for (let t = 0; t <= cycleMs; t += SAMPLE_MS) {
    for (const [name, x, y, r] of drawnPoints(compute(t))) {
      if (r === 0) continue;
      const px = Math.max(r - x, r - y, x + r - CANVAS_PX, y + r - CANVAS_PX);
      if (px > (worst.get(name)?.px ?? MAX_CUT_PX)) worst.set(name, { px, t });
    }
  }
  return [...worst].map(
    ([name, { px, t }]) => `at ${t}ms: ${name} is cut off by ${px.toFixed(1)}px`
  );
}

/**
 * How far the shoulders may slide along the ribs. With straight arms, an active hang can
 * only lift the body by pulling the shoulder blades down.
 */
const SHOULDER_SLIDE_PX = { active_bar_hang: 1.1 };

function validatePose(poseType, numSteps = 120, cycleMs = null) {
  const poseCompute =
    this && typeof this.computePose === 'function'
      ? this.computePose.bind(this)
      : defaultComputePose;
  const violations = [];
  for (const side of ['right', 'left']) {
    const compute = (ms) => poseCompute(poseType, ms, { side });
    const period = cycleMs || findCycleMs(compute);
    const found = [
      ...checkSkeleton(compute, numSteps, period, SHOULDER_SLIDE_PX[poseType]),
      ...checkSmoothness(compute, period),
      ...checkInView(compute, period)
    ];
    for (const v of found) {
      const text = side === 'left' ? `left side, ${v}` : v;
      // Most poses look the same for both sides: report those once.
      if (side === 'right' || !violations.includes(v)) violations.push(text);
    }
  }
  return { poseType, ok: violations.length === 0, violations };
}

/** Bone lengths, floor and box contact, knee direction, on `numSteps` frames of the cycle. */
function checkSkeleton(compute, numSteps, cycleMs, shoulderSlide = 0) {
  const violations = [];
  for (let i = 0; i < numSteps; i++) {
    const f = compute((i / numSteps) * cycleMs);

    if (f.view === 'side') {
      const torsoLen = Math.hypot(
        f.torso.shoulderX - f.torso.hipX,
        f.torso.shoulderY - f.torso.hipY,
        (f.torso.shoulderZ ?? 0) - (f.torso.hipZ ?? 0)
      );
      if (Math.abs(torsoLen - L_TORSO) > 0.05)
        violations.push(`frame ${i}: torso ${torsoLen.toFixed(2)}px != ${L_TORSO}px`);
      const neckLen = Math.hypot(
        f.torso.headX - f.torso.shoulderX,
        f.torso.headY - f.torso.shoulderY,
        (f.torso.headZ ?? 0) - (f.torso.shoulderZ ?? 0)
      );
      if (Math.abs(neckLen - L_NECK) > 0.05)
        violations.push(`frame ${i}: neck ${neckLen.toFixed(2)}px != ${L_NECK}px`);
      if (f.torso.headY + 9.5 > f.floorY + 1.0)
        violations.push(`frame ${i}: head penetrates floor`);
      if (f.torso.shoulderY > f.floorY + 0.5 || f.torso.hipY > f.floorY + 0.5)
        violations.push(`frame ${i}: torso penetrates floor`);
    } else {
      const midSX = (f.frontTorso.leftShoulderX + f.frontTorso.rightShoulderX) / 2;
      const midSY =
        ((f.frontTorso.leftShoulderY ?? f.frontTorso.shoulderY) +
          (f.frontTorso.rightShoulderY ?? f.frontTorso.shoulderY)) /
        2;
      const midHX = (f.frontTorso.leftHipX + f.frontTorso.rightHipX) / 2;
      const midHY =
        ((f.frontTorso.leftHipY ?? f.frontTorso.hipY) +
          (f.frontTorso.rightHipY ?? f.frontTorso.hipY)) /
        2;
      const torsoH = Math.hypot(midHX - midSX, midHY - midSY);
      if (Math.abs(torsoH - L_TORSO) > 0.05 + shoulderSlide)
        violations.push(`frame ${i}: front torso ${torsoH.toFixed(2)}px != ${L_TORSO}px`);
    }

    for (const limb of f.limbs) {
      const d1 = Math.hypot(limb.jx - limb.x1, limb.jy - limb.y1, (limb.jz ?? 0) - (limb.z1 ?? 0));
      const d2 = Math.hypot(limb.x2 - limb.jx, limb.y2 - limb.jy, (limb.z2 ?? 0) - (limb.jz ?? 0));
      const exp1 = limb.kind === 'leg' ? L_THIGH : L_UPPER_ARM;
      const exp2 = limb.kind === 'leg' ? L_SHIN : L_FOREARM;
      if (Math.abs(d1 - exp1) > 0.1 || Math.abs(d2 - exp2) > 0.1) {
        violations.push(
          `frame ${i} (${limb.name}): segments ${d1.toFixed(1)}/${d2.toFixed(1)} != ${exp1}/${exp2}`
        );
      }
      if (limb.jy > f.floorY + 1.0 || limb.y2 > f.floorY + 1.0) {
        violations.push(`frame ${i} (${limb.name}): limb penetrates floor`);
      }
      const boxProp = f.props.find((p) => p.type === 'plyo_box');
      if (
        boxProp &&
        limb.kind === 'leg' &&
        limb.x2 > boxProp.x + 1 &&
        limb.x2 < boxProp.x + boxProp.w - 1 &&
        limb.y2 > boxProp.y + 1
      ) {
        violations.push(`frame ${i} (${limb.name}): foot inside plyo box`);
      }
      // Side-view knee non-hyperextension invariant:
      // In side view (both upright facing-right and inverted facing-left), anatomical knee flexion has cross >= 0.
      if (f.view === 'side' && limb.kind === 'leg') {
        const facing = f.torso && f.torso.facingDir < 0 ? -1 : 1;
        const tx = limb.jx - limb.x1,
          ty = limb.jy - limb.y1;
        const sx = limb.x2 - limb.jx,
          sy = limb.y2 - limb.jy;
        const cross = (tx * sy - ty * sx) * facing;
        if (cross < -35) {
          violations.push(
            `frame ${i} (${limb.name}): knee hyperextension (cross=${cross.toFixed(1)})`
          );
        }
      }
    }
  }
  return violations;
}

function validateAllPoses(poseTypes) {
  const poseValidator =
    this && typeof this.validatePose === 'function' ? this.validatePose.bind(this) : validatePose;
  const results = {};
  let passed = 0;
  for (const pt of poseTypes) {
    const r = poseValidator(pt);
    results[pt] = r;
    if (r.ok) passed++;
    else
      console.warn(
        `[Kinematics] ${pt}: ${r.violations.length} violation(s)`,
        r.violations.slice(0, 5)
      );
  }
  return { total: poseTypes.length, passed, results };
}

export { validatePose, validateAllPoses };
