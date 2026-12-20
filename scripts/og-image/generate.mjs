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
const FADE = 0.6; // seconds of cross-dissolve; both figures keep moving during it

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
  const { count, periods } = await page.evaluate(() => ({
    count: window.__movements,
    periods: window.__periods
  }));
  // Timeline of [from, fromMs, to, toMs, mix] for every frame. Each movement runs its own clock
  // (one rep = its own period). The next movement starts while the current one is still moving,
  // so the dissolve never freezes either figure. It loops back to the first movement.
  const sec = (x) => Math.round(x * FPS);
  const ms = (frame) => (frame / FPS) * 1000;
  const fade = sec(FADE);
  const timeline = [];
  for (let m = 0; m < count; m++) {
    const next = (m + 1) % count;
    const end = sec((periods[m] * REPS) / 1000);
    for (let f = fade + 1; f <= end; f++) timeline.push([m, ms(f)]); // solo (the first `fade` frames were the dissolve in)
    for (let f = 1; f <= fade; f++) timeline.push([m, ms(end + f), next, ms(f), f / fade]);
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
