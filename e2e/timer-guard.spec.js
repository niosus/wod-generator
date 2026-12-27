// A started workout timer must not be thrown away by a settings change or a
// new roll without asking first (see _guardTimerFromSettingsChange in ui.js).
import { test, expect, gotoApp, readWorkout } from './fixtures/test.js';

const PREFS_KEY = 'wodroll_local_prefs_v3';

test.use({ viewport: { width: 1280, height: 800 } });

const dialog = (page) => page.locator('#timerResetDialog');
const timerSection = (page) => page.locator('#wodTimerSection');
const toggle = (page) => page.locator('[data-timer-action="toggle"]:visible').first();
const clock = (page) => page.locator('[data-timer-clock]:visible').first();
const phase = (page) => page.locator('[data-timer-phase]:visible').first();
const quickDuration = (page, d) => page.locator(`.quick-duration-btn[data-duration="${d}"]`);

const savedDuration = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').duration, PREFS_KEY);

// The quick-bar button for the active duration is marked as pressed.
async function expectActiveDuration(page, d) {
  await expect(quickDuration(page, d)).toHaveAttribute('aria-pressed', 'true');
  expect(await savedDuration(page)).toBe(d);
}

async function openTimer(page) {
  await page.locator('#wodTimeCapBadge').click();
  await expect(timerSection(page)).toBeVisible();
  await expect(toggle(page)).toHaveText(/start/i);
}

// Starts the timer and waits until the workout clock (not the "get ready"
// countdown) is running.
async function startTimer(page) {
  await openTimer(page);
  await toggle(page).click();
  await expect(toggle(page)).toHaveText(/pause/i);
  await expect(phase(page)).not.toHaveText(/get ready/i, { timeout: 10_000 });
}

async function expectClockRunning(page) {
  const now = await clock(page).textContent();
  await expect(clock(page)).not.toHaveText(now, { timeout: 5_000 });
}

test.beforeEach(async ({ page }) => {
  await gotoApp(page);
  // Count prompts so a burst of changes can be checked to ask only once.
  await page.evaluate(() => {
    window.__timerPrompts = 0;
    const show = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function showModal() {
      if (this.id === 'timerResetDialog') window.__timerPrompts++;
      return show.call(this);
    };
  });
  await expectActiveDuration(page, 'medium');
});

test('no prompt when the timer was never started', async ({ page }) => {
  await quickDuration(page, 'short').click();
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(1);
  await expectActiveDuration(page, 'short');

  // Open but idle (not started) timer: still no prompt; the timer closes as before.
  await page.locator('#rerollWodBtn').click();
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(0);
  await openTimer(page);
  await quickDuration(page, 'long').click();
  await expectActiveDuration(page, 'long');
  await expect(timerSection(page)).toBeHidden();
  expect(await page.evaluate(() => window.__timerPrompts)).toBe(0);
  await expect(dialog(page)).toBeHidden();
});

test('changing a setting with a running timer asks; Keep reverts it and leaves the timer running', async ({
  page
}) => {
  test.setTimeout(45_000);
  const workout = await readWorkout(page);
  await startTimer(page);

  await quickDuration(page, 'short').click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toHaveAccessibleName('Reset timer?');
  await expect(dialog(page)).toHaveAccessibleDescription(
    'Changing this will reset your running timer.'
  );
  await expect(page.locator('#timerResetKeepBtn')).toBeFocused();
  // The timer keeps going while the question is open.
  await expectClockRunning(page);

  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
  await expect(dialog(page)).toBeHidden();
  await expectActiveDuration(page, 'medium');
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(0);
  await expect(timerSection(page)).toBeVisible();
  await expect(toggle(page)).toHaveText(/pause/i);
  await expectClockRunning(page);
  expect(await readWorkout(page)).toEqual(workout);
});

test('Reset applies the setting and closes the timer', async ({ page }) => {
  test.setTimeout(45_000);
  await startTimer(page);

  await quickDuration(page, 'short').click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Reset timer', exact: true }).click();

  await expect(dialog(page)).toBeHidden();
  await expectActiveDuration(page, 'short');
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(1);
  await expect(timerSection(page)).toBeHidden();
});

test('a paused timer is protected too', async ({ page }) => {
  test.setTimeout(45_000);
  await startTimer(page);
  await toggle(page).click();
  await expect(toggle(page)).toHaveText(/resume/i);
  const paused = await clock(page).textContent();

  await quickDuration(page, 'long').click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();

  await expectActiveDuration(page, 'medium');
  await expect(toggle(page)).toHaveText(/resume/i);
  await expect(clock(page)).toHaveText(paused);
});

test('Escape keeps the timer and leaves the settings modal open', async ({ page }) => {
  test.setTimeout(45_000);
  await startTimer(page);
  await page.locator('#openAdvancedModalBtn').click();
  await expect(page.locator('#advancedModal')).toBeVisible();
  const before = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)).equipmentStates,
    PREFS_KEY
  );

  // Switch some equipment item to a different state.
  const btn = page.locator('#equipmentGrid .eq-state-btn[data-eq-state="off"]').first();
  const eqId = await btn.getAttribute('data-eq-id');
  expect(before[eqId]).not.toBe('off');
  await btn.click();
  await expect(dialog(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator('#advancedModal')).toBeVisible();
  const after = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)).equipmentStates,
    PREFS_KEY
  );
  expect(after).toEqual(before);
  await expect(toggle(page)).toHaveText(/pause/i);
  await expectClockRunning(page);
});

test('a burst of changes asks once and Keep reverts all of them', async ({ page }) => {
  test.setTimeout(45_000);
  await startTimer(page);

  // Several changes in one go (like a drag across controls).
  await page.evaluate(() => {
    document.querySelector('.quick-duration-btn[data-duration="short"]').click();
    document.querySelector('.quick-duration-btn[data-duration="long"]').click();
    document.querySelector('.quick-mode-btn:not([data-mode="smart"])').click();
  });
  await expect(dialog(page)).toBeVisible();
  expect(await page.evaluate(() => window.__timerPrompts)).toBe(1);

  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
  await expectActiveDuration(page, 'medium');
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).mode, PREFS_KEY)).toBe(
    'smart'
  );
  await expect(toggle(page)).toHaveText(/pause/i);
});

test('rolling a new workout with a running timer asks first', async ({ page }) => {
  test.setTimeout(45_000);
  const workout = await readWorkout(page);
  await startTimer(page);

  await page.locator('#rerollWodBtn').click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toHaveAccessibleDescription(
    'Rolling a new workout will reset your running timer.'
  );
  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
  expect(await readWorkout(page)).toEqual(workout);
  await expect(toggle(page)).toHaveText(/pause/i);

  await page.locator('#rerollWodBtn').click();
  await dialog(page).getByRole('button', { name: 'Reset timer', exact: true }).click();
  await expect.poll(async () => (await readWorkout(page)).title).not.toBe(workout.title);
  await expect(toggle(page)).toHaveText(/start/i);
  expect(await page.evaluate(() => window.__timerPrompts)).toBe(2);
});
