// A page for the developer (npm run dev, then /tools/reps.html), not part of the build:
// set a movement's reps by hand and see how far it is from the line.
import '../css/fonts.css';
import '../css/styles.css';
import { html, nothing, render } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
import { MOVEMENTS_DB, REP_ADJUSTMENTS } from '../src/data/index.js';
import { repsOnLine } from '../src/generator/rep-rules.js';
import {
  chartTemplate,
  dotForKey,
  layoutIntensityChart,
  nearestDot
} from '../src/ui/settings/intensity-chart.js';

const main = document.querySelector('main');
const movements = MOVEMENTS_DB.filter((m) => (m.unit || 'reps') === 'reps').sort(
  (a, b) => a.intensity - b.intensity || a.name.localeCompare(b.name)
);
const page = { query: '', onlyAdjusted: false, picked: null, status: '', error: '' };
let layout;

const lineReps = (mov) => Math.round(repsOnLine(mov));
const isShown = (mov) =>
  mov.name.toLowerCase().includes(page.query.trim().toLowerCase()) &&
  (!page.onlyAdjusted || mov.id in REP_ADJUSTMENTS);

// Saves run one after another, so the last change is the one that stays.
let saving = Promise.resolve();
function save() {
  const body = JSON.stringify(REP_ADJUSTMENTS);
  saving = saving.then(async () => {
    try {
      const headers = { 'content-type': 'application/json' };
      const reply = await fetch('/__rep-adjustments', { method: 'POST', headers, body });
      if (!reply.ok) throw new Error(await reply.text());
      Object.assign(page, { status: 'Saved. Reload the app to use it there.', error: '' });
    } catch (error) {
      Object.assign(page, { status: '', error: `Not saved: ${error.message}` });
    }
    draw();
  });
}

/** Set a movement's reps; the line's own count, or nothing, puts it back on the line. */
function setReps(mov, reps) {
  if (Number.isInteger(reps) && reps >= 1 && reps <= 100 && reps !== lineReps(mov)) {
    REP_ADJUSTMENTS[mov.id] = reps;
  } else {
    delete REP_ADJUSTMENTS[mov.id];
  }
  page.picked = mov.id;
  draw();
  save();
}

function pick(id, { focus = false } = {}) {
  if (!id) return;
  page.picked = id;
  if (!isShown(movements.find((m) => m.id === id))) {
    Object.assign(page, { query: '', onlyAdjusted: false });
  }
  draw();
  const row = main.querySelector(`tr[data-id="${id}"]`);
  row?.scrollIntoView({ block: 'nearest' });
  if (focus) row?.querySelector('input').select();
}

function onChartClick(e) {
  const chart = e.target.closest('svg');
  if (!chart) return;
  const { left, top } = chart.getBoundingClientRect();
  pick(nearestDot(layout, e.clientX - left, e.clientY - top), { focus: true });
}
function onChartKey(e) {
  if (!/^Arrow/.test(e.key)) return;
  e.preventDefault();
  pick(dotForKey(layout, page.picked, e.key));
}

const rowTemplate = (
  mov
) => html`<tr data-id=${mov.id} class=${mov.id === page.picked ? 'picked' : ''}>
  <td>${mov.name}</td>
  <td>${mov.intensity}</td>
  <td>${lineReps(mov)}</td>
  <td>
    <input type="number" min="1" max="100" step="1" aria-label="Reps of ${mov.name}"
      .value=${live(String(REP_ADJUSTMENTS[mov.id] ?? lineReps(mov)))}
      @focus=${() => mov.id !== page.picked && pick(mov.id)}
      @change=${(e) => setReps(mov, e.target.valueAsNumber)} />
  </td>
  <td>
    ${
      mov.id in REP_ADJUSTMENTS
        ? html`<button type="button" aria-label="Put ${mov.name} back on the line" @click=${() => setReps(mov)}>Reset</button>`
        : nothing
    }
  </td>
</tr>`;

function draw() {
  const width = Math.max(280, main.querySelector('#chart')?.clientWidth ?? 0);
  layout = layoutIntensityChart(movements, width);
  const shown = movements.filter(isShown);
  render(
    html`<section>
        <h1>Adjust reps</h1>
        <p class="text-sm text-zinc-600 dark:text-zinc-400 max-w-prose">
          Every movement gets its reps in a round from the line. Click a dot or type a number to
          set one by hand. Changes are saved in src/data/rep-adjustments.js. Filled dots are off the line.
        </p>
        <div id="chart" @click=${onChartClick} @keydown=${onChartKey}>
          ${chartTemplate({ layout, width, selectedId: page.picked, isOn: (m) => m.id in REP_ADJUSTMENTS })}
        </div>
      </section>
      <section class="side">
        <div class="bar bg-white dark:bg-zinc-950">
          <input type="search" placeholder="Find a movement" aria-label="Find a movement"
            .value=${live(page.query)}
            @input=${(e) => {
              page.query = e.target.value;
              draw();
            }} />
          <label><input type="checkbox" .checked=${live(page.onlyAdjusted)}
            @change=${(e) => {
              page.onlyAdjusted = e.target.checked;
              draw();
            }} />Off the line (${Object.keys(REP_ADJUSTMENTS).length})</label>
        </div>
        <p role="status" class="text-sm">${page.status}</p>
        <p role="alert" class="text-sm">${page.error}</p>
        <table>
          <thead><tr><th>Movement</th><th>Intensity</th><th>Line</th><th>Reps</th><th></th></tr></thead>
          <tbody>${shown.map(rowTemplate)}</tbody>
        </table>
        ${shown.length === 0 ? html`<p class="text-sm">No movement matches.</p>` : nothing}
      </section>`,
    main
  );
}

draw();
new ResizeObserver(draw).observe(main.querySelector('#chart'));
