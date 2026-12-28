// Advanced modal, movements tab: every movement counted in reps on one scale, by how
// hard one rep is, in a lane per movement type. The top axis shows the reps it gives.
import { html, nothing, svg } from 'lit-html';
import { gearNames, PATTERNS } from '../../core/index.js';
import { repsForIntensity } from '../../generator/rep-rules.js';
import { icon } from '../icon.js';

/** Marked intensities, and the ends of the scale (px sizes below). */
const TICKS = [0.3, 0.5, 1, 2, 4, 7];
const SCALE_MIN = 0.27;
const SCALE_MAX = 8.2;
const DOT = 4.5;
const STEP = 10.5;
const PAD_X = 8;
const TOP = 44;
const BOTTOM = 42;
const LANE_LABEL = 22;
const LANE_GAP = 12;
/** How far from a dot a finger may land. */
const REACH = 24;

const isInReps = (mov) => (mov.unit || 'reps') === 'reps';
const repsOf = (mov) => Math.round(repsForIntensity(mov, 'AMRAP'));
/** Reps for the top axis: of a move that is only hard, not slow. */
const repsAt = (intensity) => repsOf({ intensity, repSec: 0 });

/** Dots of one lane, moved off its middle only as far as needed not to overlap. */
function swarm(movements, x) {
  const dots = [];
  for (const mov of [...movements].sort((a, b) => a.intensity - b.intensity)) {
    const cx = x(mov.intensity);
    let row = 0;
    while (dots.some((d) => d.row === row && Math.abs(d.cx - cx) < STEP)) {
      row = row > 0 ? -row : 1 - row;
    }
    dots.push({ mov, cx, row });
  }
  return dots;
}

/** Where every dot goes, for a chart `width` px wide. */
export function layoutIntensityChart(movements, width) {
  const span = Math.log(SCALE_MAX / SCALE_MIN);
  const x = (v) => PAD_X + (Math.log(v / SCALE_MIN) / span) * (width - 2 * PAD_X);
  const lanes = [];
  let bottom = TOP;
  for (const { id, label } of Object.values(PATTERNS)) {
    const own = movements.filter((m) => m.pattern === id && isInReps(m));
    if (own.length === 0) continue;
    const dots = swarm(own, x);
    const rows = dots.map((d) => d.row);
    const top = bottom;
    const middle = top + LANE_LABEL + DOT + 2 - Math.min(...rows) * STEP;
    bottom = middle + Math.max(...rows) * STEP + DOT + LANE_GAP;
    lanes.push({ label, top, dots: dots.map((d) => ({ ...d, cy: middle + d.row * STEP })) });
  }
  return { x, lanes, bottom, height: bottom + BOTTOM };
}

/** The id of the dot nearest to a point in the chart, or null when none is in reach. */
export function nearestDot({ lanes }, px, py) {
  let best = null;
  let reach = REACH;
  for (const { mov, cx, cy } of lanes.flatMap((lane) => lane.dots)) {
    const distance = Math.hypot(cx - px, cy - py);
    if (distance <= reach) {
      reach = distance;
      best = mov.id;
    }
  }
  return best;
}

/** The dot an arrow key leads to: along the lane, or to the closest one in the next lane. */
export function dotForKey({ lanes }, selectedId, key) {
  const from = lanes.findIndex((lane) => lane.dots.some((d) => d.mov.id === selectedId));
  if (from < 0) return lanes[0]?.dots[0]?.mov.id ?? null;
  const { dots } = lanes[from];
  const at = dots.findIndex((d) => d.mov.id === selectedId);
  if (key === 'ArrowLeft') return dots[Math.max(0, at - 1)].mov.id;
  if (key === 'ArrowRight') return dots[Math.min(dots.length - 1, at + 1)].mov.id;
  const next = lanes[from + (key === 'ArrowUp' ? -1 : 1)];
  if (!next) return selectedId;
  const gap = (d) => Math.abs(d.cx - dots[at].cx);
  return next.dots.reduce((a, b) => (gap(b) < gap(a) ? b : a)).mov.id;
}

const AXIS_TITLE = 'fill-zinc-600 dark:fill-zinc-400 text-xs';
const AXIS_VALUE = 'fill-zinc-950 dark:fill-zinc-50 text-xs font-semibold tabular-nums';
const DOT_ON = 'fill-volt-700 dark:fill-volt stroke-volt-700 dark:stroke-volt';
const DOT_OFF = 'fill-white dark:fill-zinc-900 stroke-zinc-500';

const pickedTemplate = (mov) => html`
    <div class="sticky top-0 z-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 p-3 min-h-16 flex items-center justify-between gap-3" aria-live="polite">
      ${
        mov
          ? html`<div class="min-w-0">
              <div class="text-sm font-semibold text-zinc-950 dark:text-zinc-50">${mov.name}</div>
              <div class="text-xs text-zinc-600 dark:text-zinc-400">Intensity ${mov.intensity}, about ${repsOf(mov)} reps. ${gearNames(mov) || 'Bodyweight'}</div>
            </div>
            <button type="button" data-demo-mov=${mov.id} aria-label="Form and scaling for ${mov.name}" class="touch-target shrink-0 h-9 px-3 rounded-lg text-sm font-semibold text-zinc-950 dark:text-zinc-50 bg-white dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 inline-flex items-center gap-1 transition">
              <span>Form</span>
              ${icon('chevron-right', 'w-4 h-4')}
            </button>`
          : html`<span class="text-sm text-zinc-600 dark:text-zinc-400">Tap a dot to see the movement.</span>`
      }
    </div>`;

/**
 * @param {object} opts
 * @param {ReturnType<typeof layoutIntensityChart>} opts.layout
 * @param {number} opts.width px
 * @param {string|null} opts.selectedId
 * @param {(mov: object) => boolean} opts.isOn whether workouts can use the movement
 */
export function intensityChartTemplate({ layout, width, selectedId, isOn }) {
  const { x, lanes, bottom, height } = layout;
  const picked = lanes.flatMap((lane) => lane.dots).find((d) => d.mov.id === selectedId);
  return html`
    <p class="text-sm text-zinc-600 dark:text-zinc-400 max-w-prose">
      How hard one rep is, with an air squat as 1. Harder movements get fewer reps. Hollow dots
      aren't in your workouts. Movements counted in seconds, metres or calories aren't shown.
    </p>
    ${pickedTemplate(picked?.mov)}
    <svg
      data-intensity-chart
      width=${width}
      height=${height}
      class="block cursor-pointer rounded-lg"
      tabindex="0"
      role="slider"
      aria-label="Movements by intensity"
      aria-valuemin="0"
      aria-valuemax="10"
      aria-valuenow=${picked?.mov.intensity ?? 0}
      aria-valuetext=${picked?.mov.name ?? 'No movement selected'}
    >
      <text x=${PAD_X} y="12" class=${AXIS_TITLE}>Reps in an AMRAP round</text>
      <text x=${PAD_X} y=${height - 4} class=${AXIS_TITLE}>Intensity of one rep</text>
      ${TICKS.map(
        (v) => svg`
          <line x1=${x(v)} x2=${x(v)} y1=${TOP - 6} y2=${bottom} class="stroke-zinc-200 dark:stroke-zinc-800"></line>
          <text x=${x(v)} y=${TOP - 12} text-anchor="middle" class=${AXIS_VALUE}>${repsAt(v)}</text>
          <text x=${x(v)} y=${bottom + 16} text-anchor="middle" class=${AXIS_VALUE}>${v}</text>`
      )}
      ${lanes.map(
        ({ label, top, dots }) => svg`
          <text x=${PAD_X} y=${top + 14} class="fill-zinc-950 dark:fill-zinc-50 text-sm font-semibold">${label}</text>
          ${dots.map(
            ({ mov, cx, cy }) =>
              svg`<circle data-dot=${mov.id} cx=${cx} cy=${cy} r=${DOT} stroke-width="1.5" class=${isOn(mov) ? DOT_ON : DOT_OFF}></circle>`
          )}`
      )}
      ${
        picked
          ? svg`<circle data-picked cx=${picked.cx} cy=${picked.cy} r=${DOT + 4} fill="none" stroke-width="2.5" class="stroke-zinc-950 dark:stroke-zinc-50"></circle>`
          : nothing
      }
    </svg>
  `;
}
