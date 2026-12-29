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
  assert.equal(host.querySelectorAll('[role="group"][aria-label]').length, groups.length);
  assert.ok(
    rows.every((r) => r.dataset.state === 'idle' && r.getAttribute('aria-busy') === 'false')
  );

  const copyText = rows.find((r) => r.dataset.shareAction === 'copy-text');
  render(shareSheetTemplate(groups, new Map([['copy-text', 'done']])), host);
  const after = host.querySelector('[data-share-action="copy-text"]');
  assert.equal(after, copyText, 'same element, patched in place (keeps focus)');
  assert.equal(after.dataset.state, 'done');
  assert.ok(after.querySelector('svg.lucide-check'));
  assert.match(after.textContent, /Copied!/);

  render(shareSheetTemplate(groups, new Map([['copy-text', 'busy']])), host);
  assert.equal(after.getAttribute('aria-busy'), 'true');
  render(shareSheetTemplate(groups), host);
  assert.equal(after.dataset.state, 'idle');
  assert.ok(after.querySelector('svg.lucide-copy'));
});

test('the image and its theme are shown above what can be done with it', () => {
  const host = document.createElement('div');
  const groups = getAvailableShareGroups(allCaps);
  const show = (image) => render(shareSheetTemplate(groups, new Map(), image), host);

  show({ theme: 'dark', src: '' });
  assert.equal(host.querySelector('.share-preview img'), null, 'not drawn yet');
  const chosen = () => host.querySelector('[role="radio"][aria-checked="true"]').dataset.value;
  assert.equal(chosen(), 'dark');

  show({ theme: 'light', src: 'blob:light' });
  const img = host.querySelector('.share-preview img');
  assert.equal(img.getAttribute('src'), 'blob:light');
  assert.ok(img.alt);
  assert.equal(chosen(), 'light');
  const order = [...host.querySelectorAll('.share-preview, [data-segmented], [data-share-action]')];
  assert.deepEqual(
    order.map((el) => el.dataset.shareAction ?? el.dataset.segmented ?? 'preview'),
    ['share-text', 'copy-text', 'preview', 'share-theme', 'share-image', 'copy-image', 'save-image']
  );

  show({ theme: 'light', src: '', failed: true });
  assert.match(host.querySelector('.share-preview').textContent, /could not/i);

  render(shareSheetTemplate(getAvailableShareGroups(getShareCapabilities({}))), host);
  assert.equal(host.querySelector('.share-preview'), null, 'no image actions, no image');
});

test('markup: one workout Share button, a labelled dialog sheet, no leftover Copy button', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="shareWodBtn"'));
  assert.ok(!html.includes('copyWodBtn'));
  assert.match(
    html,
    /<dialog id="shareModal" aria-labelledby="shareModalTitle"[^>]*class="app-modal /
  );
  for (const id of ['shareModalBody', 'shareModalCard', 'closeShareModalBtn', 'shareModalTitle']) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  assert.ok(!read('css/styles.css').includes('copyWodBtn'));
});

test('every app modal is a sheet or dialog, which keep clear of the safe areas', () => {
  const dialogs = [...read('index.html').matchAll(/<dialog id="(\w+)"[^>]*>/g)];
  assert.ok(dialogs.some(([, id]) => id === 'shareModal'));
  for (const [tag, id] of dialogs) {
    assert.match(tag, /data-surface="(sheet|full|dialog)"/, id);
    assert.match(tag, /class="app-modal /, id);
  }
  const css = read('css/tokens.css');
  for (const side of ['top', 'right', 'bottom', 'left']) {
    assert.ok(css.includes(`--safe-${side}: env(safe-area-inset-${side}, 0px)`), side);
  }
});
