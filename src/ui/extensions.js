// WodrollExtensions: hooks for the iOS wrapper and other add-ons.

import {
  AppState,
  BiomechanicalStickAnimator,
  ProgressionEngine,
  WorkoutGenerator,
  WorkoutSharing,
  WorkoutTimer
} from '../core/index.js';

export function getExtensionContext(ui) {
  return {
    UI: ui,
    AppState,
    WorkoutTimer,
    WorkoutGenerator,
    WorkoutSharing,
    ProgressionEngine,
    BiomechanicalStickAnimator
  };
}

export async function notifyExtensions(ui, hookName, payload) {
  const registry = globalThis.WodrollExtensions;
  if (!registry || !Array.isArray(registry._items)) return;
  if (hookName === 'onInit') {
    ui._extensionsInitialized = true;
  }
  for (const ext of registry._items) {
    if (ext && typeof ext[hookName] === 'function') {
      try {
        await ext[hookName](payload);
      } catch (err) {
        console.warn(`[WODROLL] Extension hook '${hookName}' failed:`, err);
      }
    }
  }
}

/**
 * Install globalThis.WodrollExtensions, keeping extensions that registered
 * before this module loaded. One registered after init gets onInit (and
 * onWodDisplayed) right away.
 * @param {object} ui the UI facade
 */
export function installExtensionRegistry(ui) {
  const existingExt = globalThis.WodrollExtensions;
  const initialExtItems =
    existingExt && Array.isArray(existingExt._items) ? existingExt._items : [];
  globalThis.WodrollExtensions = {
    _items: initialExtItems,
    register(ext) {
      if (!ext || typeof ext !== 'object') return;
      this._items.push(ext);
      if (ui._extensionsInitialized) {
        if (typeof ext.onInit === 'function') {
          Promise.resolve(ext.onInit(ui._getExtensionContext())).catch((err) => {
            console.warn("[WODROLL] Late extension 'onInit' failed:", err);
          });
        }
        if (AppState.currentWod && typeof ext.onWodDisplayed === 'function') {
          Promise.resolve(ext.onWodDisplayed(AppState.currentWod)).catch((err) => {
            console.warn("[WODROLL] Late extension 'onWodDisplayed' failed:", err);
          });
        }
      }
    }
  };
}
