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
const FPS = 25; // 25 fps = exact 4-centisecond GIF frame delay
const REPS = 1; // reps shown per movement
const WIDTH = 880; // gif width in px
const REST_BEFORE = 0.5; // seconds at the starting pose before each set
const REST_AFTER = 0.4; // seconds at the starting pose after each set
const FADE = 0.6; // seconds of cross-dissolve into the next movement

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
  // Timeline of [from, fromMs, to, toMs, mix] for every frame; it loops back to the first movement.
  const sec = (x) => Math.round(x * FPS);
  const timeline = [];
  for (let m = 0; m < count; m++) {
    const next = (m + 1) % count;
    for (let f = 0; f < sec(REST_BEFORE); f++) timeline.push([m, 0]);
    for (let f = 0; f < sec((period * REPS) / 1000); f++) timeline.push([m, (f / FPS) * 1000]);
    for (let f = 0; f < sec(REST_AFTER); f++) timeline.push([m, 0]);
    // both figures are at rest while they dissolve into each other
    for (let f = 1; f <= sec(FADE); f++) timeline.push([m, 0, next, 0, f / sec(FADE)]);
  }
  let n = 0;
  for (const args of timeline) {
    await page.evaluate((a) => window.__renderAt(...a), args);
    await page.screenshot({ path: path.join(frames, `f${String(n++).padStart(4, '0')}.png`) });
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const filter = `scale=${WIDTH}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`;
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
