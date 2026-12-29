// Workout card templates rendered into a real DOM (happy-dom): escaping of shared
// link text, and lit re-renders that survive lucide.createIcons().
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { rollMany } from './helpers/structure.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const { render } = await import('lit-html');
const core = await import('../src/core/index.js');
const { WorkoutSharing, MOVEMENTS_DB, CLASSICAL_BENCHMARKS, WorkoutGenerator } = core;
const { optionsOf, rowOptionsTemplate, wodRowTemplate } = await import('../src/ui/workout-row.js');
const { renderWorkoutCard } = await import('../src/ui/workout-card.js');
const { rowReps, withoutInterval } = await import('../src/ui/labels.js');
const { icon } = await import('../src/ui/icon.js');
const { renderLucideIcons } = await import('../src/ui/lucide-icons.js');

const XSS = '<img src=x onerror=alert(1)>';
const ATTR_XSS = `"><img src=x onerror=alert(2)>`;
const legacyLink = (data) =>
  'u.' + WorkoutSharing.toBase64Url(new TextEncoder().encode(JSON.stringify(data)));
const knownId = MOVEMENTS_DB[3].id;
const otherId = MOVEMENTS_DB[5].id;

const freshContainer = () => {
  document.body.innerHTML = '';
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
};

/** The row opts with one question open. */
const opened = (item, question) => ({ open: { question, options: optionsOf(item, question) } });

async function decodeHostileItem() {
  const wod = await WorkoutSharing.decodeWod(
    legacyLink({
      v: 1,
      t: XSS,
      f: 'AMRAP',
      m: 12,
      it: [
        {
          id: knownId,
          fk: 'AMRAP',
          rd: XSS,
          pt: XSS,
          lb: XSS,
          emb: XSS,
          alt: { id: otherId, txt: ATTR_XSS },
          sc: { id: otherId, txt: XSS, nt: XSS }
        }
      ]
    })
  );
  assert.ok(wod, 'payload should decode');
  assert.equal(wod.items[0].prescriptionText, XSS);
  return { ...wod.items[0], isOptionalGear: true };
}

test('legacy u. link with HTML in its text renders as plain text, not markup', async () => {
  const item = await decodeHostileItem();
  const el = freshContainer();
  render(wodRowTemplate(item, 0, opened(item, 'scale')), el);

  assert.equal(el.querySelector('img'), null, 'no <img> element is created');
  assert.ok(
    el.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'),
    'text is serialized escaped'
  );
  assert.equal(el.querySelector('[data-wod-prescription-text]').textContent.trim(), XSS);
  assert.match(el.querySelector('[data-wod-reps-badge]').textContent, /<img src=x onerror=alert/);
  assert.equal(el.querySelector('[data-wod-option-text]').textContent.trim(), XSS);

  render(wodRowTemplate(item, 0, opened(item, 'gear')), el);
  assert.equal(el.querySelector('img'), null);
  const option = el.querySelector('[data-swap-item-index]');
  assert.ok(option, 'the swap is rendered');
  assert.equal(option.getAttribute('title'), `Swap to ${ATTR_XSS}`, 'attribute cannot be closed');
  assert.equal(option.querySelector('[data-wod-option-text]').textContent, ATTR_XSS);
  assert.equal(option.attributes.length, 5, 'no attribute injected into the option');
});

test('options rendered on their own also escape their text', async () => {
  const item = await decodeHostileItem();
  const el = freshContainer();
  render(rowOptionsTemplate(item, 0, opened(item, 'gear').open), el);
  assert.equal(el.querySelector('img'), null);
  assert.equal(el.querySelector('button').getAttribute('title'), `Swap to ${ATTR_XSS}`);
});

test('icon() matches what lucide.createIcons() makes of <i data-lucide>', () => {
  const el = freshContainer();
  el.innerHTML = '<i data-lucide="repeat" class="w-2.5 h-2.5"></i>';
  renderLucideIcons();
  const fromLucide = el.querySelector('svg');

  const litEl = freshContainer();
  render(icon('repeat', 'w-2.5 h-2.5'), litEl);
  const fromLit = litEl.querySelector('svg');

  const attrs = (svg) =>
    Object.fromEntries(Array.from(svg.attributes).map((a) => [a.name, a.value]));
  assert.deepEqual(attrs(fromLit), attrs(fromLucide));
  assert.equal(fromLit.innerHTML.replace(/<!--.*?-->/g, ''), fromLucide.innerHTML);
});

test('rows keep re-rendering after lucide.createIcons() runs over the page', () => {
  const movement = MOVEMENTS_DB.find((m) => m.equipment !== 'bodyweight');
  const alternative = MOVEMENTS_DB.find((m) => m.equipment === 'bodyweight');
  const item = {
    movement,
    repsDisplay: '10',
    prescriptionText: `10 ${movement.name}`,
    isMissingGear: true,
    alternativeOptions: [{ movement: alternative, text: alternative.name }],
    scaleDown: { movement: alternative, text: 'easier' }
  };
  const el = freshContainer();
  const opts = { animated: true, delayStyle: 'animation-delay: 90ms;' };

  const open = { ...opts, ...opened(item, 'gear') };
  render(wodRowTemplate(item, 0, open), el);
  const svgCount = el.querySelectorAll('svg').length;
  assert.ok(svgCount >= 2, 'row icons are inline SVG');
  assert.equal(el.querySelectorAll('i[data-lucide]').length, 0, 'no <i data-lucide> in lit DOM');

  renderLucideIcons();
  const rowEl = el.querySelector('[data-wod-row-index]');

  // Second render: close the row.
  render(wodRowTemplate(item, 0, opts), el);
  assert.equal(el.querySelector('[data-wod-row-index]'), rowEl, 'row element is reused');
  assert.equal(el.querySelector('[data-swap-item-index]'), null);
  assert.ok(el.querySelector('[data-ask="gear"] svg.lucide-repeat'));

  renderLucideIcons();

  // Third render: open it again with new text; classes added outside lit survive.
  rowEl.classList.add('wod-row-active');
  render(wodRowTemplate({ ...item, prescriptionText: '12 reps' }, 0, open), el);
  assert.ok(el.querySelector('[data-swap-item-index]'));
  assert.equal(el.querySelector('[data-wod-prescription-text]').textContent.trim(), '12 reps');
  assert.equal(el.querySelectorAll('svg').length, svgCount);
  assert.ok(rowEl.classList.contains('wod-row-active'));
  assert.equal(rowEl.getAttribute('style'), 'animation-delay: 90ms;');
});

test('each question has its own options, and an option says what gear it needs', () => {
  const ringPushups = MOVEMENTS_DB.find((m) => m.equipment === 'gym_rings');
  const easier = MOVEMENTS_DB.find((m) => m.equipment === 'bodyweight');
  const kettlebell = MOVEMENTS_DB.find((m) => m.equipment === 'kettlebell' && !m.needs);
  const item = {
    movement: ringPushups,
    repsDisplay: '8',
    prescriptionText: 'Ring Push-Ups',
    isOptionalGear: true,
    alternativeOptions: [
      { movement: easier, text: '12 Push-Ups' },
      { movement: kettlebell, text: '9 Swings' }
    ],
    scaleDown: { movement: easier, text: '12 Push-Ups' }
  };
  const el = freshContainer();
  const asks = () => [...el.querySelectorAll('[data-ask]')].map((b) => b.textContent.trim());
  const options = () =>
    [...el.querySelectorAll('.wod-option-text')].map((o) => o.textContent.trim().split(/\s{2,}/));

  render(wodRowTemplate(item, 0), el);
  assert.deepEqual(asks(), ['Too hard?', 'No gymnastic rings?']);
  assert.deepEqual(options(), []);

  // The same movement answers both questions, so both offer it.
  render(wodRowTemplate(item, 0, opened(item, 'scale')), el);
  assert.deepEqual(options(), [['12 Push-Ups', 'No gear']]);
  assert.equal(el.querySelector('[data-choice-pose]').dataset.choicePose, easier.poseType);
  render(wodRowTemplate(item, 0, opened(item, 'gear')), el);
  assert.deepEqual(options(), [
    ['12 Push-Ups', 'No gear'],
    ['9 Swings', 'Kettlebell']
  ]);

  // Closed fields of old saved workouts are not read any more.
  render(wodRowTemplate({ ...item, scaleDismissed: true, altDismissed: true }, 0), el);
  assert.equal(asks().length, 2);
});

test('the top of a row is one button that opens the details', () => {
  const movement = MOVEMENTS_DB.find((m) => m.difficulty === 'hard');
  const item = {
    movement,
    repsDisplay: '12 reps (6 L/R)',
    prescriptionText: movement.name,
    loadBadge: '24/16 kg',
    emomMinuteBadge: 'MIN 2'
  };
  const el = freshContainer();
  render(wodRowTemplate(item, 3), el);
  const [button, ...others] = el.querySelectorAll('button');
  assert.equal(others.length, 0);
  assert.equal(button.dataset.demoMov, movement.id);
  assert.equal(button.dataset.wodRow, '3');
  const name = button.textContent.replace(/\s+/g, ' ').trim();
  assert.ok(name.startsWith(`12 ${movement.name} Min 2 24/16 kg 6 per side Rx+`), name);
  assert.ok(button.querySelector('[data-wod-row-meta]'), 'where the timer puts "Now" and "Next"');
});

test('Tabata rows leave the interval to the prescription header', () => {
  assert.equal(withoutInterval('Pull-Ups (20s Work / 10s Rest)'), 'Pull-Ups');
  assert.equal(withoutInterval('Bar Inverted Rows (20s:10s)'), 'Bar Inverted Rows');
  assert.equal(
    withoutInterval('Cossack Squats (20s:10s — Alt L/R each rep)'),
    'Cossack Squats (Alt L/R each rep)'
  );
  assert.equal(withoutInterval('16 Twists (8 L / 8 R)'), '16 Twists (8 L / 8 R)');
  assert.equal(rowReps('8x 20s:10s'), '');
  assert.equal(rowReps('8x 20s:10s (Alt L/R)'), 'Alternate sides');
  assert.equal(rowReps('10 reps (5 L/R)'), '10 reps (5 L/R)');
});

test('the line under the title says what kind of workout it is', () => {
  document.body.innerHTML = `
    <div id="wodCardContainer">
      <h1 id="wodTitle"></h1>
      <p id="wodPrescriptionHeader"></p>
      <div id="wodMovementsList"></div>
      <p id="wodStimulusText"></p>
      <p id="wodLogicText"></p>
    </div>`;
  const line = document.getElementById('wodPrescriptionHeader');
  const lineOf = (wod) => {
    renderWorkoutCard(wod, { animate: false, playPreview: false });
    return line.textContent;
  };
  const benchmark = (id) =>
    WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === id));
  assert.match(lineOf(benchmark('cindy')), /, Girls benchmark$/);
  assert.match(lineOf(benchmark('murph')), /, Hero benchmark$/);
  for (const format of ['AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS']) {
    const [wod] = rollMany(core, 'full', 1, 21, { format });
    assert.match(lineOf(wod), /, Generated workout$/);
    assert.doesNotMatch(lineOf({ ...wod, items: [] }), /workout/, 'nothing was generated');
  }
});
