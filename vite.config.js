import fs from 'node:fs';
import { defineConfig } from 'vite';
import { repAdjustments } from './tools/rep-adjustments-file.js';

const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: './',
  plugins: [repAdjustments()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  build: {
    // iPhones that stop at iOS 15 (the app's deployment target) drop range media queries
    // (`width >= 640px`), which Vite's default target writes.
    cssTarget: ['safari15.4', 'chrome100', 'firefox100'],
    outDir: 'dist',
    emptyOutDir: true
  }
});
