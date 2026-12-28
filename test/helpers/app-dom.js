// index.html in happy-dom, without running its scripts or loading its files.
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';

const INDEX_HTML = new URL('../../index.html', import.meta.url);

/**
 * Build the app's static page and make it the global `window` and `document`.
 * @returns {Window}
 */
export function loadIndexHtml() {
  const markup = readFileSync(INDEX_HTML, 'utf8')
    .replace(/<!DOCTYPE[^>]*>/i, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*>/gi, '');
  const window = new Window({ url: 'http://localhost/' });
  window.document.write(markup);
  globalThis.window = window;
  globalThis.document = window.document;
  return window;
}
