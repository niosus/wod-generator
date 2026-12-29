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
  assert.ok(document.querySelector('#timerFocusCard [data-timer-action="reset"]'));
});

test('the iPhone app can open a link', async () => {
  loadIndexHtml();
  const { UI } = await import('../src/ui/ui.js');
  assert.equal(typeof UI.openSharedLink, 'function');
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
