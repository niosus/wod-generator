// The sidebar of a wide screen: whether it is open is one class on the root, and is
// remembered. How it looks and what it pushes aside is checked in e2e/sidebar.spec.js.
import './setup-globals.js';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadIndexHtml } from './helpers/app-dom.js';

const window = loadIndexHtml();
window.matchMedia = () => ({ matches: false, addEventListener() {} });
const { isSidebarOpen, setSidebarOpen } = await import('../src/ui/shell/setup-sidebar.js');

const KEY = 'wodroll_setup_open';
const root = document.documentElement;
let stored;

/** @param {object} [storage] what takes the place of localStorage */
function useStorage(storage) {
  stored = new Map();
  globalThis.localStorage = storage ?? {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, String(value)),
    removeItem: (key) => stored.delete(key)
  };
}

const blocked = () => {
  throw new Error('blocked');
};
const BLOCKED = { getItem: blocked, setItem: blocked, removeItem: blocked };

beforeEach(() => {
  useStorage();
  root.className = '';
});

test('it is closed at first, and remembers being open', () => {
  assert.equal(isSidebarOpen(), false);
  setSidebarOpen(true);
  assert.equal(isSidebarOpen(), true);
  assert.equal(stored.get(KEY), '1');
  setSidebarOpen(false);
  assert.equal(isSidebarOpen(), false);
  assert.equal(stored.has(KEY), false);
});

test('it opens and closes when storage is blocked', () => {
  useStorage(BLOCKED);
  setSidebarOpen(true);
  assert.equal(isSidebarOpen(), true);
  setSidebarOpen(false);
  assert.equal(isSidebarOpen(), false);
});

// The inline script that runs before first paint.
function runHeadScript() {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [, source] = html.match(/<script id="setupOpenScript">([\s\S]*?)<\/script>/);
  new Function('document', 'localStorage', source)(document, globalThis.localStorage);
}

test('before first paint the page knows whether it was open', () => {
  runHeadScript();
  assert.equal(isSidebarOpen(), false);
  stored.set(KEY, '1');
  runHeadScript();
  assert.equal(isSidebarOpen(), true);
});

test('blocked storage leaves it closed', () => {
  useStorage(BLOCKED);
  runHeadScript();
  assert.equal(isSidebarOpen(), false);
});
