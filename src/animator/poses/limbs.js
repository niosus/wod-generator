/**
 * Short forms for the pose files that place limbs from solver results: timing
 * (`cyc`, `seg`, `lin`, `track`) and limbs in the figure's near and far colors.
 */
import { KinematicMath } from '../math.js';

const { clamp, smoothstep } = KinematicMath;

/** 0..1 position of time `t` in a loop of `ms`. */
export const cyc = (t, ms) => (((t % ms) + ms) % ms) / ms;
/** Slow wave from -1 to 1 for holds: one calm breath in and out. */
export const breathWave = (t) => Math.sin(cyc(t, 3600) * Math.PI * 2);
/** 0..1 progress of u through [a, b], eased. */
export const seg = (u, a, b) => smoothstep((u - a) / (b - a));
export const lin = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
/** Smooth curve through timed keys `[t, ...values]` that never overshoots a key. */
export function track(keys, u) {
  let i = 0;
  while (i < keys.length - 2 && u >= keys[i + 1][0]) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const h = b[0] - a[0];
  const s = clamp((u - a[0]) / h, 0, 1);
  const s2 = s * s;
  const s3 = s2 * s;
  const slope = (j, d) => {
    if (j <= 0 || j >= keys.length - 1) return 0;
    const p = keys[j - 1];
    const c = keys[j];
    const n = keys[j + 1];
    const l = (c[d] - p[d]) / (c[0] - p[0]);
    const r = (n[d] - c[d]) / (n[0] - c[0]);
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r); // never overshoots a key
  };
  return a.slice(1).map((_, k) => {
    const d = k + 1;
    return (
      (2 * s3 - 3 * s2 + 1) * a[d] +
      (s3 - 2 * s2 + s) * h * slope(i, d) +
      (-2 * s3 + 3 * s2) * b[d] +
      (s3 - s2) * h * slope(i + 1, d)
    );
  });
}
const NEAR_LEG = ['#bef264', '#94a3b8', 6];
const FAR_LEG = ['#64748b', '#475569', 5.4];
const NEAR_ARM = ['#38bdf8', '#38bdf8', 5.2];
const FAR_ARM = ['#64748b', '#475569', 4.8];

export function leg(add, name, x, y, l, o = {}) {
  const c = name.endsWith('B') ? FAR_LEG : NEAR_LEG;
  add(
    name,
    'leg',
    x,
    y,
    l.jx,
    l.jy,
    l.ex,
    l.ey,
    ...c,
    o.end || 'foot',
    o.dir ?? 1,
    o.surf ?? null,
    o.z1 || 0,
    l.jz || 0,
    l.ez || 0,
    o.zo || 0,
    o.sole ?? null
  );
}
export function arm(add, name, x, y, a, o = {}) {
  const c = name.endsWith('B') ? FAR_ARM : NEAR_ARM;
  add(
    name,
    'arm',
    x,
    y,
    a.jx,
    a.jy,
    a.ex,
    a.ey,
    ...c,
    'hand',
    1,
    null,
    o.z1 || 0,
    a.jz || 0,
    a.ez || 0,
    o.zo || 0
  );
}
