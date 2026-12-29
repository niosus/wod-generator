// The workout's list while the timer runs: on a phone the row whose turn it is stays in view.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = loadIndexHtml();

const { syncTimerRowHighlights } = await import('../src/ui/timer/timer-dock.js');

for (const [reduce, behavior] of [
  [false, 'smooth'],
  [true, 'instant']
]) {
  test(`the row whose turn it is comes into view, ${behavior} with reduced motion ${reduce}`, () => {
    window.matchMedia = (query) => ({ matches: reduce && query.includes('reduced-motion') });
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
