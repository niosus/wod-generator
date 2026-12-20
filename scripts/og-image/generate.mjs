// Renders scripts/og-image/banner.html to docs/banner.gif (1200x630 frames, scaled for the README).
// Usage: node scripts/og-image/generate.mjs   (needs ffmpeg on PATH)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = path.join(root, 'docs', 'banner.gif');
const FPS = 15;
const REPS = 2; // reps shown per movement
const WIDTH = 960; // gif width in px

const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'wodroll-banner-'));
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
  const { count, period } = await page.evaluate(() => ({
    count: window.__movements,
    period: window.__periodMs
  }));
  const perMovement = Math.round(((period * REPS) / 1000) * FPS);
  let n = 0;
  for (let m = 0; m < count; m++) {
    for (let f = 0; f < perMovement; f++) {
      await page.evaluate(([i, ms]) => window.__renderAt(i, ms), [m, (f / FPS) * 1000]);
      await page.screenshot({ path: path.join(frames, `f${String(n++).padStart(4, '0')}.png`) });
    }
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const filter = `scale=${WIDTH}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`;
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(FPS),
    '-i',
    path.join(frames, 'f%04d.png'),
    '-vf',
    filter,
    '-loop',
    '0',
    out
  ]);
  console.log(`wrote ${out} (${n} frames, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB)`);
} finally {
  await browser.close();
  await server.close();
  fs.rmSync(frames, { recursive: true, force: true });
}
