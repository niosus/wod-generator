// Share sheet in a real DOM (happy-dom): rows come from the registry, state
// changes re-render in place, late results never touch a newer sheet, and the
// markup/CSS the sheet depends on stays in step with the other modals.
import './setup-globals.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const { SHARE_ACTIONS, getAvailableShareGroups, getShareCapabilities } = await import(
  '../src/sharing/share-actions.js'
);
const { icon } = await import('../src/ui/icon.js');
const { render } = await import('lit-html');
const { shareSheetTemplate } = await import('../src/ui/modals/share-modal.js');

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const allCaps = getShareCapabilities({
  navigator: { share() {}, canShare: () => true, clipboard: { write() {} } },
  File: class {},
  ClipboardItem: class {},
  document: {},
  URL: { createObjectURL() {} }
});

test('every share action icon (and the done check) is a registered lit icon', () => {
  const host = document.createElement('div');
  for (const name of [...SHARE_ACTIONS.map((a) => a.icon), 'check']) {
    render(icon(name, 'w-4 h-4'), host); // throws on an unknown icon
    assert.ok(host.querySelector(`svg.lucide-${name}`), name);
  }
});

test('sheet renders one row per available action, grouped, and re-renders in place', () => {
  const host = document.createElement('div');
  const groups = getAvailableShareGroups(allCaps);
  render(shareSheetTemplate(groups), host);

  const rows = [...host.querySelectorAll('[data-share-action]')];
  assert.deepEqual(
    rows.map((r) => r.dataset.shareAction),
    SHARE_ACTIONS.map((a) => a.id)
  );
  assert.equal(host.querySelectorAll('p').length, groups.length);
  assert.ok(
    rows.every((r) => r.dataset.state === 'idle' && r.getAttribute('aria-busy') === 'false')
  );

  const copyLink = rows.find((r) => r.dataset.shareAction === 'copy-link');
  render(shareSheetTemplate(groups, new Map([['copy-link', 'done']])), host);
  const after = host.querySelector('[data-share-action="copy-link"]');
  assert.equal(after, copyLink, 'same element, patched in place (keeps focus)');
  assert.equal(after.dataset.state, 'done');
  assert.ok(after.querySelector('svg.lucide-check'));
  assert.match(after.textContent, /Copied!/);

  render(shareSheetTemplate(groups, new Map([['copy-link', 'busy']])), host);
  assert.equal(after.getAttribute('aria-busy'), 'true');
  render(shareSheetTemplate(groups), host);
  assert.equal(after.dataset.state, 'idle');
  assert.ok(after.querySelector('svg.lucide-link'));
});

test('markup: one workout Share button, a labelled dialog sheet, no leftover Copy button', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="shareWodBtn"'));
  assert.ok(!html.includes('copyWodBtn'));
  assert.match(
    html,
    /<dialog id="shareModal" aria-labelledby="shareModalTitle"[^>]*class="app-modal /
  );
  for (const id of [
    'shareModalBody',
    'shareModalCard',
    'shareModalSubtitle',
    'closeShareModalBtn',
    'shareModalTitle'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  assert.ok(!read('css/styles.css').includes('copyWodBtn'));
});

test('css: every full-screen modal gets safe-area padding', () => {
  const html = read('index.html');
  const css = read('css/styles.css');
  const safeArea = css.slice(css.indexOf('@supports (padding: env(safe-area-inset-top))'));
  const modalIds = [...html.matchAll(/<dialog id="(\w+Modal)"[^>]*class="app-modal /g)].map(
    (m) => m[1]
  );
  assert.ok(modalIds.includes('shareModal'));
  for (const id of modalIds) {
    // The timer focus modal and the demo modal have their own padding rules.
    if (!/#(?:advanced|movementDemo|benchmarks|scale|timerFocus|share)Modal/.test(`#${id}`))
      continue;
    assert.ok(safeArea.includes(`#${id}`), `#${id} missing from safe-area CSS`);
  }
});
