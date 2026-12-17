// TIMER RESTORE
// Keeps a started workout timer across a reload, a tab discard or the iOS app
// being killed in the background (logic in src/timer/timer-persistence.js).
//
// Choice: no prompt. When a snapshot is found for the workout about to be
// shown (or, with no shared link in the URL, for the workout it was saved
// with), that workout is shown again and the timer dock opens on it PAUSED,
// with a toast saying so. It never counts on by itself, and anything that
// would replace it goes through the usual "reset your running timer?" guard,
// since a paused timer in an open dock counts as started. A prompt would ask
// a question the toast already answers, and would add UI to every load.
//
// Saved on start, pause, resume, every phase/interval change, a round tap and
// when the page is hidden or unloaded; never on a plain tick. Cleared when the
// timer is reset, finishes, or its workout is replaced (which resets it,
// including the reset guard's "Reset timer" path).
import { WorkoutGenerator } from '../../generator/workout-generator.js';
import { WorkoutSharing } from '../../sharing/workout-sharing.js';
import {
  clearTimerSnapshot,
  createTimerSnapshot,
  loadTimerSnapshot,
  resolveRestoredState,
  saveTimerSnapshot
} from '../../timer/timer-persistence.js';
import { WorkoutTimer } from '../../timer/workout-timer.js';

let enabled = false;
let lastKey = null;
// Last async-encoded payload, for workouts the compact binary form can't hold.
let asyncPayload = { wod: null, sig: null, payload: null };

function getStorage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function encodePayloadSync(wod) {
  try {
    const binary = WorkoutSharing.encodeWodBinary(wod);
    if (binary) return WorkoutSharing.toBase64Url(binary);
  } catch {}
  return null;
}

function payloadFor(wod, sig) {
  const direct = encodePayloadSync(wod);
  if (direct) return direct;
  if (asyncPayload.wod === wod && asyncPayload.sig === sig && asyncPayload.payload) {
    return asyncPayload.payload;
  }
  // Rare: encode in the background and save again once it is ready.
  WorkoutSharing.encodeWod(wod)
    .then((payload) => {
      asyncPayload = { wod, sig, payload };
      if (payload) saveNow();
    })
    .catch(() => {});
  return null;
}

/** Save the running/paused timer now; clears the snapshot when not started. */
export function saveNow() {
  const storage = getStorage();
  if (!enabled || !storage) return;
  const plan = WorkoutTimer.getPlan();
  const state = WorkoutTimer.captureState();
  if (!plan || !plan.wod || !state) {
    clearTimerSnapshot(storage);
    return;
  }
  const sig = WorkoutGenerator.getWodSignature(plan.wod);
  const payload = sig ? payloadFor(plan.wod, sig) : null;
  if (!payload) return;
  const snap = createTimerSnapshot({ sig, payload, state, now: Date.now() });
  if (snap) saveTimerSnapshot(storage, snap);
}

const wodKey = (wod) => (wod ? `${WorkoutGenerator.getWodSignature(wod)}~${wod.intensity}` : '');

/**
 * Called on every timer tick (cheap): saves only when the status, the phase
 * or interval, or the round count changed.
 * @param {object|null} snap WorkoutTimer.getSnapshot()
 */
export function onTimerTick(snap) {
  if (!enabled) return;
  const key = snap
    ? [
        snap.status,
        snap.phaseLabel,
        snap.subPhaseLabel,
        snap.activeItemIndex,
        snap.rounds,
        wodKey(WorkoutTimer.getPlan()?.wod)
      ].join('|')
    : 'none';
  if (key === lastKey) return;
  lastKey = key;
  saveNow();
}

/**
 * Read the stored snapshot before the first workout is shown. Returns what
 * init() needs, or null; a snapshot that can't be used is removed here.
 */
export function takeStoredTimer() {
  const storage = getStorage();
  if (!storage) return null;
  const snap = loadTimerSnapshot(storage, Date.now());
  if (!snap) return null;
  const restored = resolveRestoredState(snap, Date.now());
  if (!restored) {
    clearTimerSnapshot(storage);
    return null;
  }
  return { snap, restored };
}

/** Decode the workout a snapshot was saved with; null unless it matches. */
export async function decodeStoredWorkout(stored) {
  if (!stored) return null;
  try {
    const wod = await WorkoutSharing.decodeWod(stored.snap.payload);
    return wod && matchesWorkout(stored, wod) ? wod : null;
  } catch {
    return null;
  }
}

export function matchesWorkout(stored, wod) {
  return !!(stored && wod && WorkoutGenerator.getWodSignature(wod) === stored.snap.sig);
}

/**
 * Put the timer back (paused) on the workout now shown. The caller opens the
 * dock. Returns true when restored.
 */
export function applyStoredTimer(stored) {
  if (!stored) return false;
  const plan = WorkoutTimer.getPlan();
  if (!plan || plan.totalSeconds !== stored.snap.totalSec || plan.format !== stored.snap.format) {
    return false;
  }
  return WorkoutTimer.restoreState(stored.restored);
}

/**
 * Start saving. Call once, after any restore: until then ticks from showing
 * the first workout must not clear the stored snapshot.
 */
export function enableTimerPersistence() {
  if (enabled) return;
  enabled = true;
  lastKey = null;
  onTimerTick(WorkoutTimer.getSnapshot());
  if (typeof document === 'undefined') return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveNow();
  });
  window.addEventListener('pagehide', () => saveNow());
}

export function discardStoredTimer() {
  const storage = getStorage();
  if (storage) clearTimerSnapshot(storage);
}
