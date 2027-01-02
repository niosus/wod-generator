// The phone's timer bar and the wide timer card: what each format and phase shows.
import './setup-globals.js';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();
window.matchMedia = () => ({ matches: false, addEventListener() {} });

const { renderTimerSnapshot } = await import('../src/ui/timer/timer-dock.js');

const CARDS = ['wodTimerCompactCard', 'wodTimerDesktopCard'].map((id) =>
  document.getElementById(id)
);
const TARGETS = {
  EMOM: { liveTargetText: '12 Burpees', nextTargetText: '10 Cal Row', activeItemIndex: 0 },
  INTERVALS: { liveTargetText: 'Burpees', nextTargetText: '10s rest', activeItemIndex: 0 }
};

let ui;
beforeEach(() => {
  ui = { _isTimerOpen: true, _notifyExtensions() {} };
});

function render(format, status, more = {}) {
  renderTimerSnapshot(ui, {
    format,
    status,
    primaryDisplay: '15:00',
    secondaryDisplay: '',
    phaseLabel: 'Work',
    phaseTone: 'work',
    progressPct: 25,
    elapsedSec: 60,
    totalSec: 960,
    rounds: 0,
    ...TARGETS[format],
    ...more
  });
}

/** The parts that show, which have to be the same on both cards. */
function visible() {
  const [bar, card] = CARDS.map((el) =>
    [...el.querySelectorAll('[data-timer-part]:not([hidden])')].map((p) => p.dataset.timerPart)
  );
  assert.deepEqual(bar, card);
  return bar;
}
const texts = (selector) =>
  CARDS.map((card) => card.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim());

test('each format shows its own control', () => {
  render('AMRAP', 'running');
  assert.deepEqual(visible(), ['rounds']);
  render('AMRAP', 'countdown');
  assert.deepEqual(visible(), []);
  render('FOR_TIME', 'running');
  assert.deepEqual(visible(), ['finish']);
  render('EMOM', 'running');
  assert.deepEqual(visible(), ['now']);
  render('INTERVALS', 'running');
  assert.deepEqual(visible(), ['now']);
});

test('what is over shows no control for going on', () => {
  render('FOR_TIME', 'finished');
  assert.deepEqual(visible(), []);
  render('EMOM', 'finished');
  assert.deepEqual(visible(), []);
  render('AMRAP', 'finished'); // the last round can still be counted
  assert.deepEqual(visible(), ['rounds']);
});

test('only while paused is there Restart, and then nothing counts', () => {
  for (const status of ['idle', 'countdown', 'running', 'paused', 'finished']) {
    render('AMRAP', status);
    const isPaused = status === 'paused';
    for (const card of CARDS) {
      const restart = card.querySelector('[data-timer-action="restart"]');
      assert.equal(!restart.hasAttribute('data-away'), isPaused, status);
      const plus = card.querySelector('[data-timer-action="round-plus"]');
      assert.equal(plus.getAttribute('aria-disabled'), String(isPaused));
    }
    render('FOR_TIME', status);
    assert.deepEqual(visible(), status === 'running' ? ['finish'] : []);
  }
});

test('EMOM names the current movement and the next one', () => {
  render('EMOM', 'running');
  assert.deepEqual(
    texts('[data-timer-part="now"]'),
    Array(2).fill('Now 12 Burpees Next 10 Cal Row')
  );
  render('EMOM', 'running', { nextTargetText: null });
  for (const card of CARDS) assert.ok(card.querySelector('[data-timer-next]').hidden);
});

test('the target reads as its row does', () => {
  render('EMOM', 'running', {
    liveTargetText: '8 reps (4 L/R) Kettlebell Thrusters',
    nextTargetText: '12 reps Dead Bugs'
  });
  assert.deepEqual(
    texts('[data-timer-part="now"]'),
    Array(2).fill('Now 8 Kettlebell Thrusters Next 12 Dead Bugs')
  );
});

test('an EMOM with every movement each minute says so, without listing them', () => {
  render('EMOM', 'countdown', {
    activeItemIndex: 'all',
    liveTargetText: '12 Burpees',
    nextTargetText: '10 Cal Row'
  });
  assert.deepEqual(
    texts('[data-timer-part="now"]').map((text) => text.replace(/ Next.*/, '')),
    Array(2).fill('Now All movements every minute')
  );
  for (const card of CARDS) assert.ok(card.querySelector('[data-timer-next]').hidden);
});

test('the toggle is named after what it does', () => {
  for (const [status, name] of [
    ['idle', 'Start'],
    ['countdown', 'Pause'],
    ['running', 'Pause'],
    ['paused', 'Resume'],
    ['finished', 'Restart']
  ]) {
    render('AMRAP', status);
    assert.deepEqual(texts('[data-timer-action="toggle"]'), [name, name]);
  }
});

test('a phase has its word and its tone', () => {
  render('INTERVALS', 'running', { phaseLabel: 'Rest', phaseTone: 'rest' });
  assert.deepEqual(texts('[data-timer-phase]'), ['Rest', 'Rest']);
  for (const card of CARDS) {
    assert.equal(card.querySelector('[data-timer-phase]').dataset.tone, 'rest');
  }
  const progress = document.querySelector('#wodTimerDesktopCard [data-timer-progress]');
  assert.equal(progress.dataset.tone, 'rest');
  assert.equal(progress.style.transform, 'scaleX(0.25)');
});

test('the countdown bar is one animation that follows the clock of the timer', (t) => {
  const made = [];
  t.mock.method(window.Element.prototype, 'animate', function (_frames, timing) {
    const animation = { currentTime: 0, isCancelled: false, finished: Promise.resolve() };
    animation.cancel = () => {
      animation.isCancelled = true;
    };
    if (this.matches('[data-timer-progress]')) made.push({ animation, timing });
    return animation;
  });
  for (const card of CARDS) card._lastSnapKey = null;
  const countdown = (progressPct) =>
    render('AMRAP', 'countdown', { phaseTone: 'countdown', progressPct });

  countdown(10);
  assert.equal(made.length, 1); // the wide card has a bar, the phone's has none
  const [{ animation, timing }] = made;
  assert.equal(timing.duration, 3000);
  assert.equal(animation.currentTime, 300);

  // A tick that is a little late does not move it, a jump does.
  animation.currentTime = 650;
  countdown(20);
  assert.equal(animation.currentTime, 650);
  countdown(50);
  assert.equal(animation.currentTime, 1500);
  assert.equal(made.length, 1);

  render('AMRAP', 'running');
  assert.equal(animation.isCancelled, true);
});

test('the clock always has four digits, so nothing beside it moves', () => {
  render('AMRAP', 'countdown', { primaryDisplay: '0:03' });
  assert.deepEqual(texts('[data-timer-clock]'), ['00:03', '00:03']);
});

test('rounds: the count and its word', () => {
  render('AMRAP', 'running', { rounds: 1 });
  assert.deepEqual(texts('[data-round-counter]'), ['1', '1']);
  assert.deepEqual(texts('[data-timer-round-word]'), ['round', 'round']);
  render('AMRAP', 'running', { rounds: 12 });
  assert.deepEqual(texts('[data-round-counter]'), ['12', '12']);
  assert.deepEqual(texts('[data-timer-round-word]'), ['rounds', 'rounds']);
  const names = CARDS.map(
    (card) => card.querySelector('[data-timer-action="round-plus"]').ariaLabel
  );
  assert.deepEqual(names, ['12 rounds. Add a round', 'Add a round']);
});

test('an icon that takes the place of another one pops in, and only that one', (t) => {
  const popped = [];
  t.mock.method(window.Element.prototype, 'animate', function () {
    if (this.matches('[data-timer-toggle-icon]')) popped.push(this);
    return { finished: Promise.resolve(), cancel() {} };
  });
  const names = () => popped.splice(0).map((el) => el.dataset.timerToggleIcon);
  for (const card of CARDS) card._lastSnapKey = null; // as when the timer opens
  render('AMRAP', 'countdown');
  assert.deepEqual(names(), []);
  render('AMRAP', 'running');
  assert.deepEqual(names(), []);
  render('AMRAP', 'paused');
  assert.deepEqual(names(), ['play', 'play']); // on the bar and on the card
  render('AMRAP', 'running', { primaryDisplay: '14:59' });
  assert.deepEqual(names(), ['pause', 'pause']);
  render('AMRAP', 'running', { primaryDisplay: '14:58' });
  assert.deepEqual(names(), []);
});

const HELEN = { roundTarget: 3, roundWord: 'round', isLastRound: false, setNow: '' };

test('a For Time workout with rounds shows its count, and Finish on the last', () => {
  render('FOR_TIME', 'running', { ...HELEN, rounds: 1 });
  assert.deepEqual(visible(), ['rounds']);
  assert.deepEqual(texts('[data-timer-round-target]'), ['of 3', 'of 3']);
  assert.deepEqual(texts('[data-timer-round-word]'), ['rounds', 'rounds']);
  const names = () =>
    CARDS.map((card) => card.querySelector('[data-timer-action="round-plus"]').ariaLabel);
  const last = () => CARDS.map((card) => card.querySelector('[data-timer-last]').hidden);
  assert.deepEqual(last(), [true, true]);
  assert.deepEqual(names(), ['1 of 3 rounds. Add a round', 'Add a round']);

  render('FOR_TIME', 'running', { ...HELEN, rounds: 2, isLastRound: true });
  assert.deepEqual(visible(), ['rounds']);
  assert.deepEqual(last(), [false, false]);
  assert.deepEqual(names(), ['Finish, 2 of 3 rounds', 'Finish']);
  for (const card of CARDS) assert.ok(card.hasAttribute('data-last'));

  render('FOR_TIME', 'finished', { ...HELEN, rounds: 3 });
  assert.deepEqual(visible(), []);
  render('FOR_TIME', 'finished', { ...HELEN, rounds: 2 }); // the time cap
  assert.deepEqual(visible(), ['rounds']);
  assert.deepEqual(last(), [true, true]);
});

test('sets say the current one where it is known', () => {
  const fran = { ...HELEN, roundWord: 'set', rounds: 1 };
  render('FOR_TIME', 'running', { ...fran, setNow: '15' });
  assert.deepEqual(texts('[data-timer-round-word]'), ['Now 15', 'Now 15']);
  render('FOR_TIME', 'running', fran);
  assert.deepEqual(texts('[data-timer-round-word]'), ['sets', 'sets']);
  render('AMRAP', 'running', { rounds: 1 });
  assert.deepEqual(texts('[data-timer-round-target]'), ['', '']);
});
