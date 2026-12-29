// The full-screen timer: that it fits, comes and goes with the finger, and counts.
import {
  test,
  expect,
  atRest,
  drawTimerAs,
  gotoApp,
  MODALS,
  PHONE,
  runningTimer,
  showWorkout,
  startBtn,
  startTimer,
  WIDE
} from './fixtures/test.js';

const BAR = '#wodTimerCompactCard';
const MODAL = '#timerFocusModal';
const CARD = '#timerFocusCard';
const inFull = (page, action) => page.locator(`${CARD} [data-timer-action="${action}"]`);
const area = (page) => page.locator(`${CARD} [data-timer-context-btn]`);
const count = (page) => page.locator(`${CARD} [data-round-counter]`);
const scrollY = (page) => page.evaluate(() => window.scrollY);
const openFull = async (page) => {
  await page.locator('[data-timer-action="focus"]:visible').click();
  await atRest(page.locator(CARD));
};
const closed = (page) => expect(page.locator(MODAL)).toBeHidden();

/** What is cut off, too small, or over something else in the full-screen timer. */
const problems = (page) =>
  page.locator(CARD).evaluate((card) => {
    const bad = [];
    const name = (el) => (el.id || el.className || el.outerHTML).slice(0, 80);
    const seen = (el) => {
      // What is in a list that scrolls can be further down.
      let { left, top, right, bottom } = el.getBoundingClientRect();
      for (let up = el.parentElement; up !== card.parentElement; up = up.parentElement) {
        if (!['auto', 'scroll'].includes(getComputedStyle(up).overflowY)) continue;
        const clip = up.getBoundingClientRect();
        top = Math.max(top, clip.top);
        bottom = Math.min(bottom, clip.bottom);
      }
      return { left, top, right, bottom, isGone: bottom <= top };
    };
    const over = (a, b) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

    const parts = [
      '.surface-handle',
      '.timer-full-clock',
      '.timer-moves',
      '.timer-tap',
      '.timer-full-controls'
    ]
      .map((selector) => card.querySelector(selector))
      .filter((el) => el.checkVisibility());
    for (const [i, el] of parts.entries()) {
      for (const other of parts.slice(i + 1)) {
        if (over(seen(el), seen(other))) bad.push(`${name(el)} over ${name(other)}`);
      }
    }
    for (const el of card.querySelectorAll(
      'button, h2, li, p, canvas, [data-timer-clock], [data-timer-phase], .timer-tap-area > *'
    )) {
      if (!el.checkVisibility() || !el.textContent.trim() || el.matches('.sr-only')) continue;
      const box = seen(el);
      if (box.isGone) continue;
      if (box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight) {
        bad.push(`out: ${name(el)}`);
      }
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') {
        bad.push(`cut off: ${name(el)}`);
      }
      const inside = el.closest('.timer-tap');
      if (inside && el.parentElement.matches('.timer-tap-area')) {
        const tap = inside.getBoundingClientRect();
        if (box.top < tap.top || box.bottom > tap.bottom) bad.push(`out of it: ${name(el)}`);
        for (const step of inside.querySelectorAll('.timer-tap-step:not([hidden])')) {
          if (over(box, step.getBoundingClientRect())) bad.push(`${name(el)} over ${name(step)}`);
        }
      }
    }
    for (const el of card.querySelectorAll('button')) {
      if (!el.checkVisibility()) continue;
      const { width, height } = el.getBoundingClientRect();
      if (width < 44 || height < 44) bad.push(`small: ${name(el)}`);
    }
    return bad;
  });

for (const [width, height, text] of [
  [320, 568, '100%'],
  [320, 568, '200%'],
  [393, 740, '100%'],
  [393, 740, '200%'],
  [667, 375, '100%'],
  [667, 375, '200%'],
  [844, 390, '100%'],
  [1024, 768, '100%'],
  [1024, 768, '200%'],
  [1280, 560, '200%'],
  [1440, 900, '100%']
]) {
  test(`nothing is cut off or overlaps at ${width}x${height} with text at ${text}`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height });
    await gotoApp(page);
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, text);
    for (const format of ['AMRAP', 'FOR_TIME', 'EMOM', 'INTERVALS']) {
      await runningTimer(page, format, { rounds: 12 });
      await openFull(page);
      for (const status of ['countdown', 'running', 'paused', 'finished']) {
        await drawTimerAs(page, status);
        expect(await problems(page), `${format} ${status}`).toEqual([]);
        for (const action of ['end', 'toggle', 'reset', 'mute']) {
          await expect(inFull(page, action)).toBeInViewport({ ratio: 1 });
        }
      }
      await page.keyboard.press('Escape');
      await closed(page);
    }
  });
}

test('it fills the screen as a part of the page, with the strip at the top on a phone', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await gotoApp(page);
  await startTimer(page);
  for (const size of [
    { width: 390, height: 600 },
    { width: 1280, height: 500 }
  ]) {
    await page.setViewportSize(size);
    await page.evaluate(() => window.scrollTo(0, 100));
    const before = await scrollY(page);
    expect(before).toBeGreaterThan(20);
    await openFull(page);
    const card = await page.locator(CARD).boundingBox();
    const { width } = await page.locator('body').boundingBox(); // beside the scroll bar
    expect([card.x, card.y, card.width]).toEqual([0, 0, width]);
    expect(card.height).toBeGreaterThanOrEqual(size.height);
    await expect(page.locator(MODAL)).toHaveCSS('position', 'absolute');
    await expect(page.locator(CARD)).toHaveCSS('border-radius', '0px');
    await expect(page.locator(`${MODAL} .page-edge:visible`)).toHaveCount(
      size.width < 1024 ? 1 : 0
    );
    await page.locator('#closeTimerFocusBtn').click();
    await closed(page);
    expect(await scrollY(page)).toBe(before);
  }
});

test('End on a scrolled wide page leaves the movements where they are', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await gotoApp(page);
  await runningTimer(page, 'EMOM');
  await page.evaluate(() => window.scrollTo(0, 240));
  const top = () => page.locator('#wodCardBody').evaluate((el) => el.getBoundingClientRect().top);
  const before = await top();
  await openFull(page);
  // From the frame of the tap on.
  const tops = await page.evaluate(async () => {
    const seen = [];
    document.querySelector('#timerFocusCard [data-timer-action="end"]').click();
    const body = document.getElementById('wodCardBody');
    for (let i = 0; i < 40; i++) {
      seen.push(body.getBoundingClientRect().top);
      await new Promise(requestAnimationFrame);
    }
    return seen;
  });
  for (const at of tops) expect(Math.abs(at - before)).toBeLessThan(2);
  await closed(page);
  expect(await top()).toBeCloseTo(before, 0);
  await expect(startBtn(page)).toBeFocused();
});

test('after turning the phone, going back gives the focus to the timer that shows', async ({
  page
}) => {
  await gotoApp(page);
  for (const [from, to] of [
    [PHONE, WIDE],
    [WIDE, PHONE]
  ]) {
    await page.setViewportSize(from);
    if (!(await page.locator('[data-timer-action="focus"]:visible').isVisible())) {
      await startTimer(page);
    }
    await openFull(page);
    await page.setViewportSize(to);
    expect(await problems(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await closed(page);
    const timer = page.locator(to === WIDE ? '#wodTimerDesktopCard' : BAR);
    await expect(timer.locator('[data-timer-action="toggle"]')).toBeFocused();
  }
});

/** As the app does it, also where a sheet covers the button. */
const openByCode = async (page) => {
  await page.evaluate(async () => {
    const { UI } = await new Promise((onInit) => {
      globalThis.WodrollExtensions.register({ id: 'layer-test', onInit });
    });
    UI.openWorkoutTimer();
    UI.openTimerFocusModal();
  });
  await atRest(page.locator(CARD));
};

test('over Movements it stays on top when the window crosses 1024px', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await gotoApp(page);
  await MODALS.advanced.open(page);
  await atRest(page.locator('#advancedModalCard'));
  await openByCode(page);
  for (const size of [PHONE, WIDE]) {
    await page.setViewportSize(size);
    await expect(inFull(page, 'toggle')).toBeInViewport({ ratio: 1 });
    expect(await problems(page)).toEqual([]);
    expect(
      await page.evaluate(() => document.elementFromPoint(200, 400).closest('dialog').id)
    ).toBe('timerFocusModal');
  }
  await page.keyboard.press('Escape');
  await closed(page);
  await expect(page.locator('#advancedModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#advancedModal')).toBeHidden();
});

test('Escape closes what is on top, whichever was opened first', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await startTimer(page);
  await MODALS.share.open(page);
  await atRest(page.locator('#shareModalCard'));
  const onTop = () =>
    page.evaluate(() => document.elementFromPoint(195, 500).closest('dialog')?.id ?? null);
  await openByCode(page);
  expect(await onTop()).toBe('timerFocusModal');
  await page.keyboard.press('Escape');
  await closed(page);
  expect(await onTop()).toBe('shareModal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#shareModal')).toBeHidden();

  // The iPhone app opens its log over the timer. Here a sheet does.
  await openByCode(page);
  await page.evaluate(() => document.getElementById('shareWodBtn').click());
  await atRest(page.locator('#shareModalCard'));
  expect(await onTop()).toBe('shareModal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#shareModal')).toBeHidden();
  expect(await onTop()).toBe('timerFocusModal');
  await page.keyboard.press('Escape');
  await closed(page);
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
});

test('on a wide screen the button opens it, and dragging it down closes it', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await gotoApp(page);
  await startTimer(page);
  await openFull(page);
  const { x, y } = await page.locator('#timerFocusWodTitle').boundingBox();
  await page.mouse.move(x + 5, y + 5);
  await page.mouse.down();
  await page.mouse.move(x + 5, y + 205, { steps: 8 });
  expect((await page.locator(CARD).boundingBox()).y).toBeCloseTo(194, 0);
  await page.mouse.move(x + 5, y + 505, { steps: 8 });
  await page.mouse.up();
  await closed(page);
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE });

  /** A finger that can be held, `finger(type, x, y)`. */
  async function finger(page) {
    const client = await page.context().newCDPSession(page);
    return (type, x, y) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }]
      });
  }
  /** Put the finger on `selector` and move it by `dy`; it stays down. */
  async function dragBy(page, selector, dy, { steps = 10, pause = 16 } = {}) {
    const touch = await finger(page);
    const { x, y, width, height } = await page.locator(selector).boundingBox();
    const [left, top] = [x + width / 2, y + height / 2];
    await touch('touchStart', left, top);
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', left, top + (dy * i) / steps);
      await page.waitForTimeout(pause);
    }
    return () => touch('touchEnd');
  }
  const ready = async (page) => {
    await gotoApp(page);
    await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  };

  for (const [part, selector] of [
    ['the clock', `${BAR} [data-timer-action="focus"]`],
    ['the Pause button', `${BAR} [data-timer-action="toggle"]`]
  ]) {
    test(`the bar is pulled up by ${part}`, async ({ page }) => {
      await ready(page);
      await runningTimer(page, 'AMRAP', { status: 'paused' });
      await page.setViewportSize({ width: 390, height: 600 });
      await page.evaluate(() => window.scrollTo(0, 60));
      const before = await scrollY(page);
      const letGo = await dragBy(page, selector, -200);
      const top = async () => (await page.locator(CARD).boundingBox()).y;
      expect(await top()).toBeCloseTo(600 - 194, 0);
      await expect(page.locator(CARD)).toHaveCSS('border-top-left-radius', '44px');
      await letGo();
      await atRest(page.locator(CARD));
      expect(await top()).toBe(0);
      await expect(page.locator(CARD)).toHaveCSS('border-top-left-radius', '0px');
      expect(await scrollY(page)).toBe(before);
      await page.locator('#closeTimerFocusBtn').tap();
      await closed(page);
      await expect(page.locator(`${BAR} [data-timer-action="toggle"]`)).toHaveAccessibleName(
        'Resume' // it was not pressed
      );
    });
  }

  test('a pull of less than 40px goes back, and the bar works as before', async ({ page }) => {
    await ready(page);
    await runningTimer(page, 'AMRAP', { status: 'paused' });
    const clock = `${BAR} [data-timer-action="focus"]`;
    await (await dragBy(page, clock, -30))();
    await closed(page);
    expect(await scrollY(page)).toBe(0);
    await page.locator(`${BAR} [data-timer-action="round-plus"]`).tap();
    await expect(page.locator(`${BAR} [data-round-counter]`)).toHaveText('4');
    await page.locator(clock).tap();
    await atRest(page.locator(CARD));
    await expect(page.locator(MODAL)).toBeVisible();
  });

  test('the clock drags it down again, and a swipe elsewhere does not', async ({ page }) => {
    await ready(page);
    await runningTimer(page, 'AMRAP');
    await openFull(page);
    await (await dragBy(page, `${CARD} .timer-tap`, 200))();
    expect((await page.locator(CARD).boundingBox()).y).toBe(0);
    await expect(count(page)).toHaveText('3');
    await (await dragBy(page, `${CARD} [data-timer-clock]`, 60, { pause: 30 }))();
    await atRest(page.locator(CARD));
    await expect(page.locator(MODAL)).toBeVisible();
    await (await dragBy(page, `${CARD} [data-timer-clock]`, 400))();
    await closed(page);
    await expect(page.locator(BAR)).toBeVisible();
    expect(await scrollY(page)).toBe(0);
  });

  test('a sheet that is still on its way out can be pulled up again', async ({ page }) => {
    await ready(page);
    await runningTimer(page, 'AMRAP');
    await openFull(page);
    await page.locator('#closeTimerFocusBtn').tap();
    await (await dragBy(page, `${BAR} [data-timer-action="focus"]`, -300, { pause: 5 }))();
    await atRest(page.locator(CARD));
    await expect(page.locator(MODAL)).toBeVisible();
    expect((await page.locator(CARD).boundingBox()).y).toBe(0);
    await page.keyboard.press('Escape');
    await closed(page);
  });

  test('with less motion it still follows the finger, and does not travel by itself', async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ready(page);
    await runningTimer(page, 'AMRAP');
    const letGo = await dragBy(page, `${BAR} [data-timer-action="focus"]`, -200);
    expect((await page.locator(CARD).boundingBox()).y).toBeCloseTo(PHONE.height - 194, 0);
    await page.waitForTimeout(400); // right after a quick swipe Chromium drops the next tap
    await letGo();
    expect((await page.locator(CARD).boundingBox()).y).toBe(0);
    await page.locator('#closeTimerFocusBtn').tap();
    await expect(page.locator(MODAL)).toHaveJSProperty('offsetHeight', 0);
  });

  test('fast taps all count, without zooming or selecting', async ({ page }) => {
    await ready(page);
    await showWorkout(page, 'AMRAP');
    await startTimer(page);
    await openFull(page);
    await expect(area(page)).toHaveAttribute('aria-disabled', 'false', { timeout: 10_000 });
    const { x, y, width, height } = await area(page).boundingBox();
    const touch = await finger(page);
    const sent = [];
    for (let i = 0; i < 20; i++) {
      sent.push(touch('touchStart', x + width / 2 + i, y + height / 3), touch('touchEnd'));
      await page.waitForTimeout(60);
    }
    await Promise.all(sent);
    await expect(count(page)).toHaveText('20');
    expect(
      await page.evaluate(() => [visualViewport.scale, String(getSelection()), window.scrollY])
    ).toEqual([1, '', 0]);
    // One wave, however many taps.
    expect(
      await page
        .locator(`${CARD} .round-wave`)
        .evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length)
    ).toBeLessThanOrEqual(1);
  });

  test('− takes a round back, also when the finger just misses it', async ({ page }) => {
    await ready(page);
    await showWorkout(page, 'AMRAP');
    await startTimer(page);
    await openFull(page);
    await expect(area(page)).toHaveAttribute('aria-disabled', 'false', { timeout: 10_000 });
    for (const at of [0.3, 0.5, 0.7]) {
      const box = await area(page).boundingBox();
      await page.touchscreen.tap(box.x + box.width * at, box.y + box.height * at);
    }
    await expect(count(page)).toHaveText('3');
    const minus = await inFull(page, 'round-minus').boundingBox();
    await page.touchscreen.tap(minus.x + minus.width + 8, minus.y - 8);
    await expect(count(page)).toHaveText('2');
    await page.touchscreen.tap(minus.x + 10, minus.y + 10);
    await expect(count(page)).toHaveText('1');
  });

  test('the wave starts at the finger', async ({ page }) => {
    await ready(page);
    await showWorkout(page, 'AMRAP');
    await startTimer(page);
    await openFull(page);
    await expect(area(page)).toHaveAttribute('aria-disabled', 'false', { timeout: 10_000 });
    const box = await area(page).boundingBox();
    const at = [Math.round(box.x + box.width - 12), Math.round(box.y + 12)];
    await page.touchscreen.tap(...at);
    await expect(count(page)).toHaveText('1');
    const wave = await page
      .locator(`${CARD} .round-wave`)
      .evaluate((el) => [el.style.left, el.style.top].map(parseFloat));
    expect(wave).toEqual(at);
  });
});
