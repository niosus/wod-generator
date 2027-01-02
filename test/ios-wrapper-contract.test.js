// What the iPhone app (wodroll-app) relies on in the page: the places its
// overlay adds buttons to, and how the page knows it runs inside the app.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadIndexHtml } from './helpers/app-dom.js';

test('the iPhone app finds the places for its buttons', () => {
  const { document } = loadIndexHtml();
  const nav = document.querySelector('#appHeader nav');
  assert.equal(document.getElementById('themeToggleBtn').parentElement.parentElement, nav);
  assert.ok(document.getElementById('shareWodBtn').parentElement);
  assert.ok(document.querySelector('#wodTimerCompactCard [data-timer-context-btn]'));
  assert.ok(document.getElementById('wodTimerDesktopCard'));
  assert.ok(document.querySelector('.timer-full-controls'));
  assert.ok(document.getElementById('wodTitle'));
});

test('the iPhone app finds what it opens a link with', async () => {
  loadIndexHtml();
  const { UI } = await import('../src/ui/ui.js');
  const { WorkoutSharing } = UI._getExtensionContext();
  assert.equal(typeof WorkoutSharing.readSharedLink, 'function');
  for (const name of [
    'closeAllModals',
    '_hasTimerInProgress',
    '_confirmTimerReset',
    '_runWithTimerResetAllowed',
    'closeWorkoutTimer',
    'confirmTimerStop',
    'confirmTimerRestart'
  ]) {
    assert.equal(typeof UI[name], 'function', name);
  }
});

// Capacitor injects window.Capacitor before the page's scripts run.
const capacitor = (native) => ({ isNativePlatform: () => native });

// The inline head script that runs before first paint, against a fresh page.
function runHeadScript(native) {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [, source] = html.match(/<script id="nativeViewportScript">([\s\S]*?)<\/script>/);
  const window = loadIndexHtml();
  if (native !== undefined) window.Capacitor = capacitor(native);
  new Function('window', 'document', source)(window, window.document);
  return window;
}

test('only the iPhone app gets the native-app class', () => {
  for (const [native, expected] of [
    [true, true],
    [false, false],
    [undefined, false]
  ]) {
    const { document } = runHeadScript(native);
    assert.equal(document.documentElement.classList.contains('native-app'), expected);
  }
});

test('the timer tells the app how many rounds or sets a workout has', async () => {
  const { CLASSICAL_BENCHMARKS, WorkoutGenerator, WorkoutTimer } = await import(
    '../src/core/index.js'
  );
  const fran = CLASSICAL_BENCHMARKS.find((b) => b.id === 'fran');
  WorkoutTimer.setWorkout(WorkoutGenerator.formatBenchmarkWod(fran));
  const { rounds, roundTarget, roundWord, isLastRound, setNow } = WorkoutTimer.getSnapshot();
  assert.deepEqual(
    { rounds, roundTarget, roundWord, isLastRound, setNow },
    { rounds: 0, roundTarget: 3, roundWord: 'set', isLastRound: false, setNow: '21' }
  );
});
