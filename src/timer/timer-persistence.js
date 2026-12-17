/**
 * Persist a started workout timer across a reload, a tab discard or the iOS
 * app being killed in the background.
 *
 * Pure logic only (no DOM): the caller passes the storage and the wall clock,
 * so this is unit-tested with a fake clock. The UI wiring lives in
 * src/ui/timer/timer-restore.js.
 *
 * The phase, round and interval position are all derived from `elapsedMs`
 * (plus `countdownMs` for the 3 s "get ready"), so those two numbers and the
 * workout are enough to put the timer back where it was. `rounds` is the AMRAP
 * round counter the user taps, which can't be derived.
 */

export const TIMER_SNAPSHOT_KEY = 'wodroll_timer_snapshot_v1';
export const SNAPSHOT_VERSION = 1;

/** How long past the workout's full length a snapshot stays restorable. */
export const RESTORE_GRACE_MS = 15 * 60 * 1000;
/** A snapshot saved this far in the future (clock changed) is not trusted. */
export const MAX_CLOCK_SKEW_MS = 10 * 60 * 1000;

const STATUSES = new Set(['countdown', 'running', 'paused']);
const FORMATS = new Set(['AMRAP', 'EMOM', 'INTERVALS', 'FOR_TIME']);
const KEYS = new Set([
  'v',
  'sig',
  'payload',
  'format',
  'totalSec',
  'status',
  'elapsedMs',
  'countdownMs',
  'rounds',
  'savedAt'
]);
const MAX_TOTAL_SEC = 24 * 60 * 60;
const MAX_COUNTDOWN_MS = 10_000;
const MAX_ROUNDS = 999;
const MAX_SIG_LENGTH = 512;
const MAX_PAYLOAD_LENGTH = 8192;
// Share payloads are base64url, optionally behind a "z." / "u." / "w." prefix.
const PAYLOAD_RE = /^[A-Za-z0-9_\-.]+$/;

const isNonNegNumber = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;

/**
 * Build the stored form from the timer's state. Returns null for states that
 * are not worth keeping (idle, finished, nothing to identify the workout).
 * @param {object} p
 * @param {string} p.sig workout signature (WorkoutGenerator.getWodSignature)
 * @param {string} p.payload share payload (WorkoutSharing.encodeWod)
 * @param {{status:string, format:string, totalSec:number, elapsedMs:number,
 *   countdownMs:number, rounds:number}} p.state WorkoutTimer.captureState()
 * @param {number} p.now wall clock, ms since epoch
 */
export function createTimerSnapshot({ sig, payload, state, now }) {
  if (!state || !STATUSES.has(state.status)) return null;
  const snap = {
    v: SNAPSHOT_VERSION,
    sig,
    payload,
    format: state.format,
    totalSec: state.totalSec,
    status: state.status,
    elapsedMs: Math.min(Math.round(state.elapsedMs), state.totalSec * 1000 - 1),
    countdownMs: Math.round(state.countdownMs),
    rounds: state.rounds,
    savedAt: Math.round(now)
  };
  return validateTimerSnapshot(snap, now);
}

/**
 * Strictly validate a parsed snapshot. Anything unexpected (extra keys, wrong
 * types, out-of-range numbers, a save time from the future) rejects the whole
 * snapshot rather than guessing.
 * @returns {object|null} a clean copy, or null
 */
export function validateTimerSnapshot(raw, now) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const keys = Object.keys(raw);
  if (keys.length !== KEYS.size || !keys.every((k) => KEYS.has(k))) return null;
  const { v, sig, payload, format, totalSec, status, elapsedMs, countdownMs, rounds, savedAt } =
    raw;

  if (v !== SNAPSHOT_VERSION) return null;
  if (typeof sig !== 'string' || !sig || sig.length > MAX_SIG_LENGTH) return null;
  if (typeof payload !== 'string' || !payload || payload.length > MAX_PAYLOAD_LENGTH) return null;
  if (!PAYLOAD_RE.test(payload)) return null;
  if (!FORMATS.has(format) || !STATUSES.has(status)) return null;
  if (!Number.isInteger(totalSec) || totalSec < 1 || totalSec > MAX_TOTAL_SEC) return null;
  if (!isNonNegNumber(elapsedMs) || elapsedMs >= totalSec * 1000) return null;
  if (!isNonNegNumber(countdownMs) || countdownMs > MAX_COUNTDOWN_MS) return null;
  // While counting down the workout clock has not started.
  if (countdownMs > 0 && elapsedMs !== 0) return null;
  if (status === 'countdown' && countdownMs === 0) return null;
  if (status === 'running' && countdownMs !== 0) return null;
  if (!Number.isInteger(rounds) || rounds < 0 || rounds > MAX_ROUNDS) return null;
  if (!Number.isInteger(savedAt) || savedAt <= 0) return null;
  if (!isNonNegNumber(now) || savedAt > now + MAX_CLOCK_SKEW_MS) return null;

  return { v, sig, payload, format, totalSec, status, elapsedMs, countdownMs, rounds, savedAt };
}

/** Parse and validate a stored string. */
export function parseTimerSnapshot(str, now) {
  if (typeof str !== 'string' || !str || str.length > MAX_PAYLOAD_LENGTH * 2) return null;
  try {
    return validateTimerSnapshot(JSON.parse(str), now);
  } catch {
    return null;
  }
}

/**
 * Where the timer stands now, given a snapshot saved at `savedAt`. Time spent
 * away is wall-clock time: a timer that was counting down or running kept
 * going while the page was gone (the user kept working out), a paused one did
 * not. The result is always paused.
 *
 * Returns null when the snapshot is stale: the user was away longer than the
 * workout's full length plus RESTORE_GRACE_MS. A running workout that would
 * have ended while away (but within that window) comes back paused on its last
 * second, so resuming finishes it the normal way and keeps the AMRAP rounds.
 *
 * @returns {{elapsedMs:number, countdownMs:number, rounds:number, awayMs:number}|null}
 */
export function resolveRestoredState(snap, now) {
  if (!snap) return null;
  const totalMs = snap.totalSec * 1000;
  const awayMs = Math.max(0, now - snap.savedAt);
  if (awayMs > totalMs + RESTORE_GRACE_MS) return null;

  let { elapsedMs, countdownMs } = snap;
  if (snap.status !== 'paused') {
    let advance = awayMs;
    if (countdownMs > 0) {
      const used = Math.min(countdownMs, advance);
      countdownMs -= used;
      advance -= used;
    }
    elapsedMs += advance;
  }
  if (elapsedMs >= totalMs) elapsedMs = Math.max(0, totalMs - 1000);
  return { elapsedMs, countdownMs, rounds: snap.rounds, awayMs };
}

/** Read, validate and return the stored snapshot; a corrupt one is removed. */
export function loadTimerSnapshot(storage, now) {
  let raw = null;
  try {
    raw = storage.getItem(TIMER_SNAPSHOT_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  const snap = parseTimerSnapshot(raw, now);
  if (!snap) clearTimerSnapshot(storage);
  return snap;
}

export function saveTimerSnapshot(storage, snap) {
  if (!snap) return false;
  try {
    storage.setItem(TIMER_SNAPSHOT_KEY, JSON.stringify(snap));
    return true;
  } catch {
    return false;
  }
}

export function clearTimerSnapshot(storage) {
  try {
    storage.removeItem(TIMER_SNAPSHOT_KEY);
  } catch {}
}
