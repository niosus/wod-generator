// The screen's wake lock (src/timer/workout-timer.js) when the browser is slow to give it.
import './setup-globals.js';
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const { WorkoutTimer } = await import('../src/timer/workout-timer.js');

let requests;
beforeEach(() => {
  requests = [];
  const request = () =>
    new Promise((resolve) => {
      const lock = new EventTarget();
      lock.isHeld = false;
      lock.release = async () => {
        lock.isHeld = false;
        lock.dispatchEvent(new Event('release'));
      };
      requests.push(() => {
        lock.isHeld = true;
        resolve(lock);
        return lock;
      });
    });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  WorkoutTimer.setWorkout({ format: 'AMRAP', minutes: 10, items: [{}] });
});
afterEach(() => {
  WorkoutTimer.reset();
  delete navigator.wakeLock;
});

/** The browser gives every lock asked for so far. */
async function give() {
  const locks = requests.splice(0).map((answer) => answer());
  await new Promise(setImmediate);
  return locks;
}
const held = (locks) => locks.filter((lock) => lock.isHeld).length;

test('a pause before the lock is there leaves none', async () => {
  WorkoutTimer.startOrPause();
  WorkoutTimer.startOrPause();
  assert.equal(WorkoutTimer.getStatus(), 'paused');
  assert.equal(held(await give()), 0);
});

test('a pause and resume before the lock is there leaves one, which the next pause releases', async () => {
  for (let i = 0; i < 3; i++) WorkoutTimer.startOrPause();
  assert.equal(WorkoutTimer.getStatus(), 'countdown');
  const locks = await give();
  assert.equal(held(locks), 1);
  WorkoutTimer.startOrPause();
  await new Promise(setImmediate);
  assert.equal(held(locks), 0);
});
