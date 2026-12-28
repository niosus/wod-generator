// Minimal browser globals so app modules can be imported under Node.
import { REP_ADJUSTMENTS } from '../src/data/rep-adjustments.js';

// The tests check the rules, so a count set by hand must not change what they expect.
for (const id of Object.keys(REP_ADJUSTMENTS)) delete REP_ADJUSTMENTS[id];

if (!globalThis.localStorage) {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    }
  };
}
