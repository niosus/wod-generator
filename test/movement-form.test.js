// Form and tempo of the figures: rules that the kinematics audit can't know about,
// such as a straight body in a push-up or lowering a weight more slowly than lifting it.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { BiomechanicalStickAnimator: animator, MOVEMENTS_DB } = await import('../src/core/index.js');
const { footSole } = await import('../src/animator/foot.js');

const LEG = 64;
const ARM = 49;
const STEP_MS = 10;

/** Frames of one rep (or one rep per side), drawn every 10 ms. */
function frames(poseType, ms = 2400) {
  return Array.from({ length: ms / STEP_MS }, (_, i) =>
    animator.computePose(poseType, i * STEP_MS)
  );
}
const limb = (frame, kind) => frame.limbs.filter((l) => l.kind === kind).at(-1);
const reach = (l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);

const STRAIGHT_PUSHUPS = [
  'pushup',
  'diamond_pushup',
  'ring_pushup',
  'pbar_pushup',
  'hand_release_pushup',
  'box_decline_pushup',
  'ring_fallout'
];
const PIKES = ['pike_pushup', 'box_pike_pushup', 'couch_pike_pushup'];

for (const poseType of [...STRAIGHT_PUSHUPS, ...PIKES]) {
  test(`${poseType}: legs stay straight`, () => {
    const shortest = Math.min(...frames(poseType).map((f) => reach(limb(f, 'leg'))));
    assert.ok(shortest > LEG - 0.1, `hip to ankle is only ${shortest.toFixed(1)} of ${LEG}px`);
  });
}

for (const poseType of STRAIGHT_PUSHUPS) {
  test(`${poseType}: hips stay on the line from shoulders to ankles`, () => {
    for (const f of frames(poseType)) {
      const { hipX, hipY, shoulderX, shoulderY } = f.torso;
      const { x2, y2 } = limb(f, 'leg');
      const along = (hipX - shoulderX) / (x2 - shoulderX);
      const sag = hipY - (shoulderY + along * (y2 - shoulderY));
      assert.ok(Math.abs(sag) < 1, `hips are ${sag.toFixed(1)}px off the line`);
    }
  });
}

for (const poseType of [...STRAIGHT_PUSHUPS, 'knee_pushup', 'box_pike_pushup']) {
  test(`${poseType}: arms are straight at the top`, () => {
    const longest = Math.max(...frames(poseType).map((f) => reach(limb(f, 'arm'))));
    assert.ok(longest > ARM - 1.5, `shoulder to hand is at most ${longest.toFixed(1)} of ${ARM}px`);
  });
}

// The joint whose height shows whether the weight goes up or down
const HEIGHT = {
  shoulder: (f) => (f.torso ?? f.frontTorso).shoulderY,
  hip: (f) => (f.torso ?? f.frontTorso).hipY,
  hand: (f) => limb(f, 'arm').y2,
  ankle: (f) => limb(f, 'leg').y2
};
const LOWERS_SLOWLY = {
  shoulder: [
    ...STRAIGHT_PUSHUPS,
    ...PIKES,
    ...['knee_pushup', 'hspu', 'ring_dip', 'parallel_bar_dip', 'box_dip', 'couch_dip'],
    ...['pullup_front', 'chin_up_front', 'chest_to_bar_front', 'ring_pullup'],
    ...['inverted_row_side', 'bar_row_side', 'table_row_side', 'towel_row_side'],
    ...['squat', 'goblet_squat', 'db_front_squat', 'bb_front_squat', 'bb_back_squat'],
    ...['bb_overhead_squat', 'db_overhead_squat', 'kb_overhead_squat'],
    ...['bulgarian_split_squat', 'kb_bulgarian_split_squat'],
    ...['db_bulgarian_split_squat', 'bb_bulgarian_split_squat'],
    ...['kb_deadlift', 'db_deadlift', 'deadlift_row', 'kb_rdl', 'db_rdl', 'bb_rdl'],
    ...['rfe_rdl', 'kb_rfe_rdl', 'db_rfe_rdl', 'bb_rfe_rdl', 'bb_good_morning'],
    ...['back_extension', 'superman_pull_side', 'situp', 'med_ball_situp', 'vup', 'tuck_up'],
    ...['bb_sdhp', 'kb_sdhp']
  ],
  hip: ['glute_bridge', 'bb_hip_thrust'],
  hand: [
    ...['kb_strict_press', 'db_strict_press', 'bb_strict_press', 'overhead_press'],
    ...['bb_push_press', 'db_thruster', 'thruster', 'kb_bent_row', 'bb_bent_row']
  ],
  ankle: [
    ...['knee_raise_side', 'knees_to_elbows_side', 'toes_to_bar_side', 'hanging_leg_raise'],
    ...['ring_knee_raise', 'ring_leg_raise', 'pbar_knee_raise', 'pbar_leg_raise']
  ]
};

/** Time spent going down divided by time spent going up. */
function loweringRatio(poseType, height, ms) {
  const ys = frames(poseType, ms).map(height);
  let down = 0;
  let up = 0;
  ys.forEach((y, i) => {
    const change = ys[(i + 1) % ys.length] - y; // canvas y grows downwards
    if (change > 0.02) down++;
    else if (change < -0.02) up++;
  });
  return down / up;
}

for (const [joint, poseTypes] of Object.entries(LOWERS_SLOWLY)) {
  for (const poseType of poseTypes) {
    test(`${poseType}: lowers more slowly than it lifts`, () => {
      const ratio = loweringRatio(poseType, HEIGHT[joint]);
      assert.ok(ratio > 1.4 && ratio < 2.4, `lowering takes ${ratio.toFixed(2)}x as long`);
    });
  }
}

// [height, loop length in ms]
const BENCH_AND_FLOOR_LOWER_SLOWLY = {
  incline_pushup: ['shoulder', 2400],
  bench_decline_pushup: ['shoulder', 2400],
  bench_dip: ['shoulder', 2400],
  bb_bench_press: ['hand', 2600],
  db_bench_press: ['hand', 2600],
  bb_floor_press: ['hand', 2600],
  db_floor_press: ['hand', 2600],
  kb_floor_press: ['hand', 2600],
  db_bench_row: ['hand', 2200],
  bench_hip_thrust: ['hip', 2400],
  single_leg_bridge: ['hip', 2400]
};
for (const [poseType, [joint, ms]] of Object.entries(BENCH_AND_FLOOR_LOWER_SLOWLY)) {
  test(`${poseType}: lowers more slowly than it lifts`, () => {
    const ratio = loweringRatio(poseType, HEIGHT[joint], ms);
    assert.ok(ratio > 1.4 && ratio < 2.4, `lowering takes ${ratio.toFixed(2)}x as long`);
  });
}

for (const poseType of ['pistol_squat', 'cossack_squat']) {
  test(`${poseType}: lowers more slowly than it lifts on both sides`, () => {
    const ratio = loweringRatio(poseType, HEIGHT.shoulder, 3800);
    assert.ok(ratio > 1.4 && ratio < 2.4, `lowering takes ${ratio.toFixed(2)}x as long`);
  });
}

for (const poseType of ['db_bent_row', 'kb_swing', 'wall_ball', 'jumping_jacks']) {
  test(`${poseType}: keeps an even rhythm`, () => {
    const ratio = loweringRatio(poseType, HEIGHT.hand);
    assert.ok(Math.abs(ratio - 1) < 0.05, `lowering takes ${ratio.toFixed(2)}x as long`);
  });
}

for (const poseType of ['db_walking_lunge', 'kb_rack_lunge', 'bb_front_rack_lunge']) {
  test(`${poseType}: stands still for a moment before the other leg steps`, () => {
    const side = (f) => f.props.find((p) => p.type === 'hud_badge').text;
    const all = frames(poseType, 4240);
    const switchAt = all.findIndex((f, i) => i > 0 && side(f) !== side(all[i - 1]));
    const hips = all.slice(switchAt, switchAt + 200 / STEP_MS).map((f) => f.torso.hipX);
    assert.ok(Math.max(...hips) - Math.min(...hips) < 0.01, 'the hips move during the pause');
  });
}

test('stepping_lunge: the rear toes stay planted and both feet stay above the floor', () => {
  const toes = (l) => {
    const { angle, front } = footSole(l);
    return [l.x2 + Math.cos(angle) * front, l.y2 + Math.sin(angle) * front];
  };
  const rear = frames('stepping_lunge', 2300).map((f) => f.limbs.find((l) => l.name === 'legB'));
  const [x0, y0] = toes(rear[0]);
  for (const leg of rear) {
    const [x, y] = toes(leg);
    assert.ok(Math.hypot(x - x0, y - y0) < 0.5, `rear toes slide to ${x.toFixed(1)}`);
  }
});

for (const [poseType, ms] of [
  ['db_power_clean', 2400],
  ['db_hang_power_clean', 2400],
  ['db_clean_and_jerk', 4600]
]) {
  test(`${poseType}: dumbbells rest on the shoulders and the feet stay down`, () => {
    const all = frames(poseType, ms);
    const nearest = Math.min(...all.map((f) => reach(limb(f, 'arm'))));
    assert.ok(nearest < 6, `the hand stays ${nearest.toFixed(1)}px from the shoulder`);
    const lift = Math.max(...all.map((f) => 166 - limb(f, 'leg').y2));
    assert.ok(lift < 0.5, `the feet lift ${lift.toFixed(1)}px off the floor`);
  });
}

const DUMBBELL_LOOPS = { db_snatch: 3600, devil_press: 4100, man_maker: 5500 };
const nearDumbbell = (f) => f.props.find((p) => p.type === 'dumbbell_near');
const handSpeed = (all, i) => {
  const [a, b] = [nearDumbbell(all[i]), nearDumbbell(all[i + 1])];
  return Math.hypot(b.x - a.x, b.y - a.y) / STEP_MS;
};

for (const [poseType, ms] of Object.entries(DUMBBELL_LOOPS)) {
  test(`${poseType}: the dumbbells turn with the hand and lie flat on the floor`, () => {
    for (const f of frames(poseType, ms)) {
      for (const type of ['dumbbell_near', 'dumbbell_far']) {
        const bell = f.props.find((p) => p.type === type);
        if (!bell) continue;
        const arm = f.limbs
          .filter((l) => l.kind === 'arm')
          .sort(
            (a, b) =>
              Math.hypot(a.x2 - bell.x, a.y2 - bell.y) - Math.hypot(b.x2 - bell.x, b.y2 - bell.y)
          )[0];
        // Both ends look the same, so half a turn makes no difference
        const tilt = Math.atan2(arm.y2 - arm.jy, arm.x2 - arm.jx) - (bell.angle ?? 0);
        const height = f.floorY - bell.y;
        if (poseType !== 'db_snatch' && height < 6.5) assert.ok(Math.abs(bell.angle) < 0.01);
        if (height > 35) assert.ok(Math.abs(Math.cos(tilt)) < 0.15, `off by ${Math.cos(tilt)}`);
      }
    }
  });
}

for (const poseType of ['devil_press', 'man_maker']) {
  const ms = DUMBBELL_LOOPS[poseType];

  test(`${poseType}: one loop is one rep, without a jump at the end`, () => {
    const start = animator.computePose(poseType, 0);
    const end = animator.computePose(poseType, ms - 0.01);
    assert.ok(Math.abs(start.torso.hipY - end.torso.hipY) < 0.01);
    assert.ok(Math.abs(nearDumbbell(start).y - nearDumbbell(end).y) < 0.01);
  });

  test(`${poseType}: the push-up goes as deep as a hand-release push-up`, () => {
    const lowest = (type, time) =>
      Math.max(...frames(type, time).map((f) => f.torso.shoulderY - f.floorY));
    const gap = lowest('hand_release_pushup') - lowest(poseType, ms);
    assert.ok(gap < 1, `the shoulders stop ${gap.toFixed(1)}px higher`);
  });

  test(`${poseType}: the dumbbells swing back between the legs before they go up`, () => {
    const behind = frames(poseType, ms).some((f) => {
      const { x, y } = nearDumbbell(f);
      return limb(f, 'leg').x2 > 95 && x < limb(f, 'leg').x2 - 5 && y > f.torso.hipY;
    });
    assert.ok(behind);
  });

  test(`${poseType}: the dumbbells rest on the shoulders before the press`, () => {
    const all = frames(poseType, ms);
    const racked = all.map((f) => f.torso.shoulderY < 110 && reach(limb(f, 'arm')) < 14);
    const first = racked.indexOf(true);
    const last = racked.lastIndexOf(true);
    assert.ok(first > 0 && (last - first) * STEP_MS >= 180, 'there is no rack position');
    const hips = all.slice(first, last).map((f) => f.torso.hipY);
    assert.ok(Math.max(...hips) - hips.at(-1) > 1, 'the legs do not start the press');
    const top = all.findIndex((f, i) => i > last && nearDumbbell(f).y < 11);
    assert.ok(top > last, 'the dumbbells do not go overhead after the rack');
  });

  test(`${poseType}: the body only stands still overhead`, () => {
    const all = frames(poseType, ms);
    let still = 0;
    for (let i = 0; i < all.length - 1; i++) {
      const [a, b] = [all[i].torso, all[i + 1].torso];
      const body = Math.hypot(b.shoulderX - a.shoulderX, b.shoulderY - a.shoulderY) / STEP_MS;
      const feet = Math.abs(limb(all[i + 1], 'leg').x2 - limb(all[i], 'leg').x2) / STEP_MS;
      const far = all[i].props.find((p) => p.type === 'dumbbell_far');
      const farNext = all[i + 1].props.find((p) => p.type === 'dumbbell_far');
      const farHand = far ? Math.hypot(farNext.x - far.x, farNext.y - far.y) / STEP_MS : 0;
      const quiet = Math.max(body, feet, farHand, handSpeed(all, i)) < 0.02;
      still = quiet && nearDumbbell(all[i]).y > 15 ? still + STEP_MS : 0;
      assert.ok(still <= 60, `stands still at ${i * STEP_MS} ms`);
    }
  });
}

/** Draws a frame and returns when each line (x1, y1, x2, y2) or circle (x, y, r) was last drawn. */
function drawnLines(frame) {
  const lines = new Map();
  let from = null;
  let order = 0;
  const key = (...points) => points.map((n) => n.toFixed(2)).join(',');
  const ctx = new Proxy(
    { measureText: () => ({ width: 10 }) },
    {
      get: (target, name) => {
        if (name === 'moveTo') return (x, y) => (from = [x, y]);
        if (name === 'lineTo') {
          return (x, y) => {
            lines.set(key(...from, x, y), ++order);
            from = [x, y];
          };
        }
        if (name === 'arc') return (x, y, radius) => lines.set(key(x, y, radius), ++order);
        return name in target ? target[name] : () => {};
      },
      set: (target, name, value) => {
        target[name] = value;
        return true;
      }
    }
  );
  animator.renderFrame(ctx, frame, true);
  return (...shape) => {
    const at = lines.get(key(...shape));
    assert.ok(at, 'the shape was not drawn');
    return at;
  };
}
const upper = (l) => [l.x1, l.y1, l.jx, l.jy];
const lower = (l) => [l.jx, l.jy, l.x2, l.y2];

for (const poseType of ['kb_swing', 'kb_deadlift', 'kb_snatch', 'kb_clean', 'kb_clean_and_jerk']) {
  test(`${poseType}: the near leg covers the arm that reaches between the legs`, () => {
    const frame = animator.computePose(poseType, 0);
    const at = drawnLines(frame);
    const leg = limb(frame, 'leg');
    const arm = limb(frame, 'arm');
    assert.ok(at(...upper(leg)) > at(...lower(arm)), 'the forearm is drawn over the thigh');
    assert.ok(frame.props.find((p) => p.type === 'kettlebell').midground, 'the bell is in front');
  });
}

test('chin_up_front: the upper arms cover the forearms at the top', () => {
  const frame = animator.computePose('chin_up_front', 1200);
  const at = drawnLines(frame);
  for (const arm of frame.limbs.filter((l) => l.kind === 'arm')) {
    assert.ok(at(...upper(arm)) > at(...lower(arm)));
    assert.ok(arm.jz < 0, 'the elbow points at the viewer');
  }
});

for (const poseType of ['bb_sdhp', 'kb_sdhp', 'superman_pull_side']) {
  test(`${poseType}: the forearm covers the upper arm at the top`, () => {
    const frame = animator.computePose(poseType, 1200);
    const arm = limb(frame, 'arm');
    const at = drawnLines(frame);
    assert.ok(at(...lower(arm)) > at(...upper(arm)));
  });
}

test('kb_sdhp: the bell covers the legs, and the hands cover the bell and the head', () => {
  for (const frame of frames('kb_sdhp')) {
    const at = drawnLines(frame);
    const { x, y, r } = frame.props.find((p) => p.type === 'kettlebell');
    const { headX, headY } = frame.frontTorso;
    const arms = frame.limbs.filter((l) => l.kind === 'arm').map((l) => at(...lower(l)));
    const legs = frame.limbs.filter((l) => l.kind === 'leg').map((l) => at(...upper(l)));
    assert.ok(at(x, y, r) > Math.max(...legs), 'a leg is drawn over the bell');
    assert.ok(Math.min(...arms) > at(x, y, r), 'the bell is drawn over a forearm');
    assert.ok(Math.min(...arms) > at(headX, headY, 9.8), 'the head is drawn over a forearm');
  }
});

test('workouts plan the time a man maker takes in the animation', () => {
  const { repSec, poseType } = MOVEMENTS_DB.find((m) => m.id === 'man_makers');
  assert.equal(repSec * 1000, DUMBBELL_LOOPS[poseType]);
});

// ---- Holds breathe or sway, but what holds the body up stays where it is ----
const HOLDS = {
  bar_hang: ['armL', 'armR'],
  active_bar_hang: ['armL', 'armR'],
  plank: ['armB', 'armF', 'legB', 'legF'],
  straight_arm_plank: ['armB', 'armF', 'legB', 'legF'],
  knee_plank: ['armB', 'armF', 'legB', 'legF'],
  side_plank: ['armF', 'legB', 'legF']
};
const HOLD_MS = 3600;

for (const [poseType, supports] of Object.entries(HOLDS)) {
  test(`${poseType}: the body moves a little, the hands and feet stay put`, () => {
    const all = frames(poseType, HOLD_MS);
    const range = (values) => Math.max(...values) - Math.min(...values);
    const hips = all.map((f) => f.torso ?? { hipX: f.frontTorso.leftHipX, ...f.frontTorso });
    const moved = Math.hypot(
      range(hips.map((h) => h.hipX)),
      range(hips.map((h) => h.leftHipY ?? h.hipY))
    );
    assert.ok(moved > 1.5 && moved < 6, `the hips move ${moved.toFixed(2)}px`);
    for (const name of supports) {
      const ends = all.map((f) => f.limbs.find((l) => l.name === name));
      const slide = Math.hypot(range(ends.map((l) => l.x2)), range(ends.map((l) => l.y2)));
      assert.ok(slide < 0.25, `${name} slides ${slide.toFixed(2)}px`);
    }
    const [start, end] = [0, HOLD_MS].map((ms) => animator.computePose(poseType, ms));
    assert.deepEqual(end, start, 'the loop closes');
  });
}

for (const poseType of ['bar_hang', 'active_bar_hang', 'straight_arm_plank']) {
  test(`${poseType}: the elbows stay straight`, () => {
    for (const f of frames(poseType, HOLD_MS)) {
      for (const arm of f.limbs.filter((l) => l.kind === 'arm')) {
        assert.ok(reach(arm) > ARM - 0.1, `${arm.name} reaches only ${reach(arm).toFixed(1)}px`);
      }
    }
  });
}

// ---- Moves that hang start from straight arms ----
const armReaches = (poseType, ms) =>
  frames(poseType, ms).map((f) => {
    const l = limb(f, 'arm');
    return Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
  });

for (const poseType of [
  ...['pullup_front', 'chest_to_bar_front', 'chin_up_front', 'ring_pullup'],
  ...['muscle_up_front', 'ring_muscle_up_front']
]) {
  test(`${poseType}: the arms are straight at the bottom`, () => {
    const longest = Math.max(...armReaches(poseType));
    // Chin-ups grip narrower than the shoulders, so their arms can't quite line up
    assert.ok(longest > ARM - 0.4, `the arms reach only ${longest.toFixed(1)} of ${ARM}px`);
  });
}

for (const poseType of [
  ...['knee_raise_side', 'hanging_leg_raise', 'ring_knee_raise', 'ring_leg_raise'],
  ...['knees_to_elbows_side', 'toes_to_bar_side']
]) {
  test(`${poseType}: the arms stay straight for the whole rep`, () => {
    const shortest = Math.min(...armReaches(poseType));
    assert.ok(shortest > ARM - 0.1, `the arms reach only ${shortest.toFixed(1)} of ${ARM}px`);
  });
}

for (const poseType of ['muscle_up_front', 'ring_muscle_up_front']) {
  const MUSCLE_UP_MS = 2350;
  const shoulders = () => frames(poseType, MUSCLE_UP_MS).map((f) => f.torso);

  test(`${poseType}: only stops at the top`, () => {
    const all = shoulders();
    const speed = (ms) => {
      const [a, b] = [all[ms / STEP_MS], all[ms / STEP_MS + 1]];
      return Math.hypot(b.shoulderX - a.shoulderX, b.shoulderY - a.shoulderY) / (STEP_MS / 1000);
    };
    // From the swing up to the lockout, then from the lockout down to the hang
    for (const [from, to] of [
      [330, 1320],
      [1530, 2320]
    ]) {
      for (let ms = from; ms <= to; ms += STEP_MS) {
        assert.ok(speed(ms) > 40, `slows to ${speed(ms).toFixed(0)}px/s at ${ms}ms`);
      }
    }
  });

  test(`${poseType}: locks the arms out above the bar`, () => {
    const highest = shoulders().reduce((a, b) => (b.shoulderY < a.shoulderY ? b : a));
    const bar = limb(animator.computePose(poseType, 0), 'arm').y2;
    assert.ok(bar - highest.shoulderY > ARM - 0.2);
  });
}
