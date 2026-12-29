// App shell in a real DOM (happy-dom): the toast shows its message as text and
// re-renders, the theme toggle reflects the theme, and the timer-reset guard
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

test('theme toggle shows the chosen theme and the Auto reset button', () => {
  document.body.innerHTML = `
    <button id="themeToggleBtn"><i id="themeToggleIcon" data-lucide="sun"></i><span id="themeToggleLabel"></span></button>
    <button id="themeAutoResetBtn" class="hidden"></button>`;
  assert.equal(header.renderTheme('dark'), true);
  assert.equal(document.documentElement.classList.contains('dark'), true);
  assert.equal(document.getElementById('themeToggleLabel').textContent, 'Dark');
  assert.equal(document.getElementById('themeAutoResetBtn').classList.contains('hidden'), false);
  assert.equal(header.nextTheme('dark'), 'light');

  assert.equal(header.renderTheme('light'), false);
  assert.equal(document.documentElement.classList.contains('dark'), false);
  assert.equal(document.getElementById('themeToggleLabel').textContent, 'Light');
  assert.equal(header.nextTheme('light'), 'dark');
});

test('settings guard asks once for a burst, and Escape keeps the timer', async () => {
  document.body.innerHTML = `
    <dialog id="timerResetDialog" class="hidden" data-surface="dialog"><div id="timerResetCard">
      <p id="timerResetDialogDesc"></p>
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
