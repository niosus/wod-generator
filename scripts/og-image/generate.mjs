// Renders scripts/og-image/banner.html to public/og-image.png (1200x630), the README banner.
// Usage: node scripts/og-image/generate.mjs
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = fileURLToPath(new URL('../../public/og-image.png', import.meta.url));

const server = await createServer({
  root,
  logLevel: 'error',
  server: { port: 0, fs: { strict: false } }
});
await server.listen();
const { port } = server.httpServer.address();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`http://localhost:${port}/scripts/og-image/banner.html`);
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out });
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
  await server.close();
}
