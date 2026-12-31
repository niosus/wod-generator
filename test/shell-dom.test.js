// App shell in a real DOM (happy-dom): the toast shows its message as text and
// re-renders, the theme button switches and names the theme, and the timer-reset guard
// asks once and keeps the timer on Escape.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;
globalThis.HTMLDialogElement = window.HTMLDialogElement;

const { showToast } = await import('../src/ui/shell/toast.js');
const header = await import('../src/ui/shell/header.js');
const { nextTheme } = header;
const guard = await import('../src/ui/shell/timer-reset-guard.js');

test('toast shows its message as text, not markup, and re-renders', () => {
  document.body.innerHTML = '';
  showToast('<img src=x onerror=alert(1)> copied & shared');
  const toast = document.getElementById('wodRollToast');
  assert.equal(toast.querySelector('img'), null);
  assert.equal(
    toast.querySelector('p').textContent,
    '<img src=x onerror=alert(1)> copied & shared'
  );

  showToast('Could not copy.', 'error');
  assert.equal(document.querySelectorAll('#wodRollToast p').length, 1);
  assert.equal(toast.querySelector('p').textContent, 'Could not copy.');
  assert.match(toast.innerHTML, /bg-rose-bg/);
  assert.equal(toast.classList.contains('opacity-0'), false);
});

/** The color scheme the device is set to. */
const setDevice = (scheme) => {
  window.matchMedia = (query) => ({ matches: query === `(prefers-color-scheme: ${scheme})` });
};

test('the theme button follows the device again when the result is the same', () => {
  setDevice('light');
  assert.equal(nextTheme('system'), 'dark');
  assert.equal(nextTheme('dark'), 'system');
  setDevice('dark');
  assert.equal(nextTheme('system'), 'light');
  assert.equal(nextTheme('light'), 'system');
});

test('the icon of the theme button pops in when light or dark changes', (t) => {
  setDevice('light');
  document.body.innerHTML = `
    <button id="themeToggleBtn"><span data-theme-icon><i id="themeToggleIcon" data-lucide="sun"></i></span></button>`;
  const popped = [];
  t.mock.method(window.Element.prototype, 'animate', function (frames) {
    popped.push([this.matches('[data-theme-icon]'), frames[0].transform]);
    return { finished: Promise.resolve(), cancel() {} };
  });
  header.renderTheme('light');
  assert.equal(popped.length, 0); // the page opens
  header.renderTheme('dark');
  assert.deepEqual(popped, [[true, 'scale(0.9)']]);
  header.renderTheme('dark');
  assert.equal(popped.length, 1);
  header.renderTheme('light');
  assert.equal(popped.length, 2);
});

test('the theme button says and shows what it does', () => {
  setDevice('light');
  document.body.innerHTML = `
    <button id="themeToggleBtn"><i id="themeToggleIcon" data-lucide="sun"></i></button>`;
  const button = document.getElementById('themeToggleBtn');
  assert.equal(header.renderTheme('dark'), true);
  assert.equal(document.documentElement.classList.contains('dark'), true);
  assert.equal(button.getAttribute('aria-label'), 'Switch to light theme');
  assert.ok(button.querySelector('[data-lucide="moon"]'));

  assert.equal(header.renderTheme('system'), false);
  assert.equal(document.documentElement.classList.contains('dark'), false);
  assert.equal(button.getAttribute('aria-label'), 'Switch to dark theme');
  assert.ok(button.querySelector('[data-lucide="sun"]'));
});

test('settings guard asks once for a burst, and Escape keeps the timer', async () => {
  document.body.innerHTML = `
    <dialog id="timerResetDialog" class="hidden" data-surface="dialog"><div id="timerResetCard">
      <h2 id="timerResetDialogTitle"></h2><p id="timerResetDialogDesc"></p>
      <button id="timerResetKeepBtn"></button><button id="timerResetConfirmBtn"></button>
    </div></dialog>`;
  const dialog = document.getElementById('timerResetDialog');
  let opened = 0;
  dialog.showModal = () => {
    opened += 1;
    dialog.setAttribute('open', '');
  };
  dialog.close = () => dialog.removeAttribute('open');

  const state = {
    equipmentStates: { bodyweight: 'available' },
    includeHardMovements: false,
    excludedMovements: new Set(['a']),
    mode: 'smart',
    format: 'ANY',
    duration: 'medium',
    saveToStorage() {}
  };
  guard.setAcceptedSettings(guard.captureGeneratorSettings(state));
  state.mode = 'benchmark';

  let kept = null;
  const deps = {
    timerInProgress: () => true,
    onReset: () => assert.fail('Escape must keep the timer'),
    onKeep: (accepted) => {
      kept = accepted;
    }
  };
  assert.equal(guard.guardSettingsChange(deps), true);
  assert.equal(guard.guardSettingsChange(deps), true, 'second change joins the open prompt');
  assert.equal(opened, 1);
  assert.equal(document.activeElement.id, 'timerResetKeepBtn');
  assert.equal(
    document.getElementById('timerResetDialogDesc').textContent,
    'Changing this will reset your running timer.'
  );

  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(guard.getPendingPrompt(), null);
  assert.equal(dialog.hasAttribute('open'), false);
  assert.equal(kept.mode, 'smart');
  guard.restoreGeneratorSettings(state, kept);
  assert.equal(state.mode, 'smart');

  assert.equal(guard.guardSettingsChange({ ...deps, timerInProgress: () => false }), false);
  let reran = false;
  guard.runWithTimerResetAllowed(() => {
    reran = !guard.guardWorkoutReplace({ timerInProgress: () => true, rerun() {}, message: '' });
  });
  assert.equal(reran, true, 'the guard is lifted inside runWithTimerResetAllowed');
});

test('a hidden timer with time left counts as in progress', () => {
  for (const s of ['countdown', 'running', 'paused']) {
    assert.equal(guard.hasTimerInProgress({ getStatus: () => s }), true);
  }
  for (const s of ['idle', 'finished']) {
    assert.equal(guard.hasTimerInProgress({ getStatus: () => s }), false);
  }
});
