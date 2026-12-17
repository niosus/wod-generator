// Workout card templates rendered into a real DOM (happy-dom): escaping of shared
// link text, and lit re-renders that survive lucide.createIcons().
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const { render } = await import('lit-html');
const { WorkoutSharing, MOVEMENTS_DB } = await import('../src/core/index.js');
const { wodRowTemplate, altChipsTemplate } = await import('../src/ui/workout-card.js');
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
  render(wodRowTemplate(item, 0), el);

  assert.equal(el.querySelector('img'), null, 'no <img> element is created');
  assert.ok(
    el.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'),
    'text is serialized escaped'
  );
  assert.equal(el.querySelector('[data-wod-prescription-text]').textContent.trim(), XSS);
  assert.match(el.querySelector('[data-wod-reps-badge]').textContent, /<img src=x onerror=alert/);
  assert.equal(el.querySelector('[data-wod-scale-text]').textContent.trim(), XSS);

  const chip = el.querySelector('[data-swap-item-index]');
  assert.ok(chip, 'the alternative chip is rendered');
  assert.equal(chip.getAttribute('title'), `Swap to ${ATTR_XSS}`, 'attribute cannot be closed');
  assert.equal(chip.querySelector('span').textContent, ATTR_XSS);
  assert.equal(chip.attributes.length, 5, 'no attribute injected into the chip');
});

test('alternative chips re-rendered on their own also escape their text', async () => {
  const item = await decodeHostileItem();
  const el = freshContainer();
  render(altChipsTemplate(item, 0), el);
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
    altDismissed: false,
    alternativeOptions: [{ movement: alternative, text: alternative.name }],
    scaleDown: { movement: alternative, text: 'easier' }
  };
  const el = freshContainer();
  const opts = { animated: true, delayStyle: 'animation-delay: 90ms;' };

  render(wodRowTemplate(item, 0, opts), el);
  const svgCount = el.querySelectorAll('svg').length;
  assert.ok(svgCount >= 4, 'row icons are inline SVG');
  assert.equal(el.querySelectorAll('i[data-lucide]').length, 0, 'no <i data-lucide> in lit DOM');

  renderLucideIcons();
  const rowEl = el.querySelector('[data-wod-row-index]');

  // Second render: dismiss the alternatives bar.
  render(wodRowTemplate({ ...item, altDismissed: true }, 0, opts), el);
  assert.equal(el.querySelector('[data-wod-row-index]'), rowEl, 'row element is reused');
  assert.equal(el.querySelector('[data-wod-alt-section]'), null);
  assert.ok(el.querySelector('[data-restore-alt-index="0"] svg.lucide-repeat'));
  assert.ok(rowEl.classList.contains('border-zinc-200/90'));
  assert.ok(!rowEl.classList.contains('border-amber-600/65'));

  renderLucideIcons();

  // Third render: bring it back with new text; classes added outside lit survive.
  rowEl.classList.add('wod-row-active');
  render(wodRowTemplate({ ...item, prescriptionText: '12 reps' }, 0, opts), el);
  assert.ok(el.querySelector('[data-wod-alt-section]'));
  assert.equal(el.querySelector('[data-wod-prescription-text]').textContent.trim(), '12 reps');
  assert.equal(el.querySelectorAll('svg').length, svgCount);
  assert.ok(rowEl.classList.contains('wod-row-active'));
  assert.ok(rowEl.classList.contains('border-amber-600/65'));
  assert.equal(rowEl.getAttribute('style'), 'animation-delay: 90ms;');
});
