// The start buttons, and the workout's list while the timer runs: the row whose turn
// it is stays in view.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();
window.innerWidth = 390;

const { setIconState, setText, syncTimerRowHighlights, updateTimeCapBadgeState } = await import(
  '../src/ui/timer/timer-dock.js'
);
const { AppState } = await import('../src/state/app-state.js');

test('the start buttons show the length, and the time left once the timer has started', () => {
  const ui = { _setText: setText, _setIconState: setIconState };
  const phone = document.getElementById('wodTimeCapBadge');
  const wide = document.getElementById('wodStartBtn');
  const shown = (isOpen, snap) => {
    updateTimeCapBadgeState(ui, isOpen, snap);
    const label = phone.getAttribute('aria-label');
    assert.equal(wide.getAttribute('aria-label'), label);
    return [phone.textContent.trim(), wide.textContent.trim(), label];
  };
  const snap = (status) => ({ status, elapsedSec: 300, totalSec: 1200 });

  AppState.currentWod = { minutes: 20, format: 'AMRAP', items: [{}] };
  assert.deepEqual(shown(false, null), ['20:00', 'Start', 'Start timer, 20:00']);
  AppState.currentWod = { minutes: 20, format: 'FOR_TIME', items: [{}] };
  assert.deepEqual(shown(false, null), ['20:00', 'Start', 'Start timer, 20:00 cap']);
  assert.deepEqual(shown(true, snap('running')), ['15:00', '15:00', 'Timer, 15:00 left']);
  assert.equal(phone.getAttribute('aria-expanded'), 'true');
  assert.deepEqual(shown(false, snap('paused')), ['15:00', '15:00', 'Continue timer, 15:00 left']);
  assert.equal(shown(false, { ...snap('paused'), elapsedSec: 720 })[0], '8:00');
  assert.deepEqual(shown(false, snap('finished')), ['20:00', 'Start', 'Start timer, 20:00 cap']);

  AppState.currentWod = { minutes: 0, items: [] };
  updateTimeCapBadgeState(ui, false, null);
  assert.ok(phone.classList.contains('hidden') && wide.classList.contains('hidden'));
});

for (const [reduce, behavior] of [
  [false, 'smooth'],
  [true, 'instant']
]) {
  test(`the row whose turn it is comes into view, ${behavior} with reduced motion ${reduce}`, () => {
    window.matchMedia = () => ({ matches: reduce });
    document.body.innerHTML = `
      <div id="wodMovementsList">
        <div data-wod-row-index="0"></div>
        <div data-wod-row-index="1"></div>
      </div>`;
    const calls = [];
    document.querySelector('[data-wod-row-index="1"]').scrollIntoView = (how) => calls.push(how);
    // With the full-screen timer open the row's figure doesn't play.
    const ui = { _isTimerOpen: true, _isTimerFocusOpen: true };
    syncTimerRowHighlights(ui, { format: 'EMOM', status: 'running', activeItemIndex: 1 });
    assert.deepEqual(calls, [{ behavior, block: 'nearest' }]);
  });
}
