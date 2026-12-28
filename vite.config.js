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
    outDir: 'dist',
    emptyOutDir: true
  }
});
