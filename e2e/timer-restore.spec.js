// A started workout timer survives a reload (and so a tab discard or the iOS
// app being killed): it comes back on the same workout, PAUSED, no earlier
// than it was. See src/ui/timer/timer-restore.js.
import {
  test,
  expect,
  endTimer,
  gotoApp,
  readWorkout,
  rollBtn,
  startTimer
} from './fixtures/test.js';

const SNAPSHOT_KEY = 'wodroll_timer_snapshot_v1';

test.use({ viewport: { width: 1280, height: 800 } });

const timerSection = (page) => page.locator('#wodTimerSection');
const toggle = (page) => page.locator('[data-timer-action="toggle"]:visible').first();
const resetBtn = (page) => page.locator('#timerFocusModal [data-timer-action="reset"]');
const clock = (page) => page.locator('[data-timer-clock]:visible').first();
const phase = (page) => page.locator('[data-timer-phase]:visible').first();
const stored = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), SNAPSHOT_KEY);

const toSeconds = (text) => {
  const [m, s] = text.trim().split(':').map(Number);
  return m * 60 + s;
};
const readClock = async (page) => toSeconds(await clock(page).textContent());

async function runTimer(page) {
  await startTimer(page);
  await expect(phase(page)).not.toHaveText(/get ready/i, { timeout: 10_000 });
}

async function reload(page) {
  await page.reload();
  await expect(page.locator('#wodTitle')).not.toBeEmpty();
  await expect(page.locator('#wodCardBody [data-wod-prescription-text]').first()).toBeVisible();
}

test('a running timer is restored paused after a reload, no earlier than it was', async ({
  page
}) => {
  test.setTimeout(45_000);
  await gotoApp(page);
  const workout = await readWorkout(page);
  await runTimer(page);

  // Which way does this format's clock run?
  const c0 = await readClock(page);
  await expect(clock(page)).not.toHaveText(await clock(page).textContent(), { timeout: 5_000 });
  const c1 = await readClock(page);
  const countsUp = c1 > c0;
  expect((await stored(page))?.status).toBe('running');

  await reload(page);
  await expect(timerSection(page)).toBeVisible();
  await expect(toggle(page)).toHaveText(/resume/i);
  expect(await readWorkout(page)).toEqual(workout);
  const c2 = await readClock(page);
  if (countsUp) expect(c2).toBeGreaterThanOrEqual(c1);
  else expect(c2).toBeLessThanOrEqual(c1);
  await expect(page.locator('#wodRollToast')).toContainText(/timer restored/i);

  // Paused: the clock does not move by itself.
  await page.waitForTimeout(1500);
  expect(await readClock(page)).toBe(c2);
  expect((await stored(page))?.status).toBe('paused');

  // Resume carries on from there.
  await toggle(page).click();
  await expect(toggle(page)).toHaveText(/pause/i);
  await expect(clock(page)).not.toHaveText(await clock(page).textContent(), { timeout: 5_000 });
});

test('a paused timer comes back at the same time', async ({ page }) => {
  test.setTimeout(45_000);
  await gotoApp(page);
  await runTimer(page);
  await page.waitForTimeout(1200);
  await toggle(page).click();
  await expect(toggle(page)).toHaveText(/resume/i);
  const paused = await clock(page).textContent();

  await page.waitForTimeout(1200);
  await reload(page);
  await expect(toggle(page)).toHaveText(/resume/i);
  await expect(clock(page)).toHaveText(paused);
});

test('the restored workout is the one the timer ran on, not a new roll', async ({ page }) => {
  test.setTimeout(45_000);
  await gotoApp(page);
  const first = await readWorkout(page);
  await rollBtn(page).click();
  await expect.poll(() => readWorkout(page)).not.toEqual(first);
  const rolled = await readWorkout(page);
  await runTimer(page);

  // A fresh load would roll yet another workout.
  await reload(page);
  await expect(toggle(page)).toHaveText(/resume/i);
  expect(await readWorkout(page)).toEqual(rolled);
});

test('after a reset, a reload restores nothing', async ({ page }) => {
  test.setTimeout(45_000);
  await gotoApp(page);
  await runTimer(page);
  await page.locator('[data-timer-action="focus"]:visible').click(); // Reset is there
  await resetBtn(page).click();
  await page.locator('#closeTimerFocusBtn').click();
  await expect(toggle(page)).toHaveText(/start/i);
  expect(await stored(page)).toBeNull();

  await reload(page);
  await expect(timerSection(page)).toBeHidden();
  expect(await stored(page)).toBeNull();
});

test('a corrupt snapshot is ignored and removed', async ({ page }) => {
  await gotoApp(page);
  await page.evaluate((key) => localStorage.setItem(key, '{"v":1,"bogus":true}'), SNAPSHOT_KEY);
  await reload(page);
  await expect(timerSection(page)).toBeHidden();
  expect(await stored(page)).toBeNull();
});

test('a restored timer counts as started: rolling asks, and Reset clears it', async ({ page }) => {
  test.setTimeout(45_000);
  await gotoApp(page);
  await runTimer(page);
  await reload(page);
  await expect(toggle(page)).toHaveText(/resume/i);
  const restored = await readWorkout(page);

  await endTimer(page); // Roll is away while it is open
  const dialog = page.locator('#timerResetDialog');
  await rollBtn(page).click();
  await expect(dialog).toBeVisible();
  await page.locator('#timerResetKeepBtn').click();
  await expect(dialog).toBeHidden();
  expect(await readWorkout(page)).toEqual(restored);
  expect((await stored(page))?.status).toBe('paused');

  await rollBtn(page).click();
  await page.locator('#timerResetConfirmBtn').click();
  await expect.poll(() => readWorkout(page)).not.toEqual(restored);
  expect(await stored(page)).toBeNull();
  await reload(page);
  await expect(timerSection(page)).toBeHidden();
});
