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

/** Text the way someone sets it who needs it large. */
const setTextSize = (page, size) =>
  page.evaluate((s) => {
    document.documentElement.style.fontSize = s;
  }, size);

/** What of each part that scrolls is still not in view at its end. */
const hiddenAtTheEnd = (page) =>
  page.locator(CARD).evaluate((card) => {
    const bad = [];
    const scrolls = (el) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowY);
    for (const el of card.querySelectorAll('*')) {
      if (!el.checkVisibility() || !scrolls(el) || el.scrollHeight <= el.clientHeight + 1) continue;
      el.scrollTop = el.scrollHeight;
      const last = [...el.querySelectorAll('li, p')].filter((e) => e.checkVisibility()).at(-1);
      const { bottom } = last.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const isIn = bottom > box.top && bottom <= box.bottom + 1 && bottom <= innerHeight;
      if (!isIn) bad.push(`${el.className}: ${last.textContent.trim()}`);
      el.scrollTop = 0;
    }
    return bad;
  });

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
      .filter((el) => el.checkVisibility({ visibilityProperty: true }));
    for (const [i, el] of parts.entries()) {
      for (const other of parts.slice(i + 1)) {
        if (over(seen(el), seen(other))) bad.push(`${name(el)} over ${name(other)}`);
      }
    }
    for (const el of card.querySelectorAll(
      'button, h2, li, p, canvas, [data-timer-clock], [data-timer-phase], .timer-tap-area > *'
    )) {
      if (
        !el.checkVisibility({ visibilityProperty: true }) ||
        !el.textContent.trim() ||
        el.matches('.sr-only')
      )
        continue;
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
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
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
    await setTextSize(page, text);
    for (const [format, rounds] of [
      ['AMRAP', 12],
      ['FOR_TIME', 0],
      ['holleyman', 12],
      ['holleyman', 29],
      ['EMOM', 0],
      ['INTERVALS', 0]
    ]) {
      await runningTimer(page, format, { rounds });
      await openFull(page);
      for (const status of ['countdown', 'running', 'paused', 'finished']) {
        await drawTimerAs(page, status);
        await page.waitForTimeout(400); // the buttons have split
        expect(await problems(page), `${format} ${status}`).toEqual([]);
        expect(await hiddenAtTheEnd(page), `${format} ${status}`).toEqual([]);
        const extra = status === 'paused' ? ['stop', 'restart'] : [];
        for (const action of [...extra, 'toggle', 'mute']) {
          await expect(inFull(page, action)).toBeInViewport({ ratio: 1 });
        }
      }
      await page.keyboard.press('Escape');
      await closed(page);
    }
  });
}

test('Pause splits into three buttons, and does not jump', async ({ page }) => {
  await gotoApp(page);
  await runningTimer(page, 'FOR_TIME', { isLive: true });
  await openFull(page);
  const moving = await page.locator(CARD).evaluate((card) => {
    card.querySelector('[data-timer-action="toggle"]').click();
    return [...card.querySelectorAll('[data-timer-paused]')].map((el) =>
      el.getAnimations().map((a) => a.transitionProperty)
    );
  });
  expect(moving.length).toBeGreaterThan(0);
  for (const properties of moving) {
    expect(properties).toEqual(expect.arrayContaining(['flex-grow', 'opacity']));
  }
});

test('it fills the screen as a part of the page, with the strip at the top on a phone', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await gotoApp(page);
  await runningTimer(page, 'EMOM', { status: 'paused' });
  for (const size of [
    { width: 390, height: 600 },
    { width: 1280, height: 400 }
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

for (const width of [390, 1280]) {
  test(`it covers the page, so nothing is dimmed on its way in or out, at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await gotoApp(page);
    await startTimer(page);
    await page.evaluate((selector) => {
      const modal = document.querySelector(selector);
      window.colors = [];
      const look = () => {
        if (modal.offsetHeight > 0) window.colors.push(getComputedStyle(modal).backgroundColor);
        requestAnimationFrame(look);
      };
      look();
    }, MODAL);
    await openFull(page);
    await page.locator('#closeTimerFocusBtn').click();
    await closed(page);
    const colors = await page.evaluate(() => [...new Set(window.colors)]);
    expect(colors).toEqual(['rgba(0, 0, 0, 0)']);
  });
}

test('Stop on a scrolled wide page leaves the movements where they are', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await gotoApp(page);
  await runningTimer(page, 'EMOM', { isLive: true });
  await page.evaluate(() => window.scrollTo(0, 240));
  const top = () => page.locator('#wodCardBody').evaluate((el) => el.getBoundingClientRect().top);
  const before = await top();
  await openFull(page);
  await inFull(page, 'toggle').click();
  await page.waitForTimeout(400);
  await inFull(page, 'stop').click();
  // From the frame of the tap on.
  const tops = await page.evaluate(async () => {
    const seen = [];
    document.getElementById('timerResetConfirmBtn').click();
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

  // The iPhone app adds its Log button while the timer is paused.
  for (const [width, height, withLog] of [
    [320, 568, false],
    [320, 568, true],
    [667, 375, false],
    [844, 390, false]
  ]) {
    test(`with large text a finger reaches every movement at ${width}x${height}${withLog ? ', with the Log button' : ''}`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height });
      await ready(page);
      await setTextSize(page, '200%');
      const touch = await finger(page);
      const swipeUp = async (x, y) => {
        await touch('touchStart', x, y);
        for (let i = 1; i <= 8; i++) {
          await touch('touchMove', x, y - i * 12);
          await page.waitForTimeout(16);
        }
        await page.waitForTimeout(100); // no glide
        await touch('touchEnd');
      };
      if (withLog) {
        await page.evaluate(() => {
          const log = document.createElement('button');
          log.className = 'px-4 py-3 text-xs font-bold';
          log.textContent = 'Log';
          document.querySelector('.timer-full-controls').append(log);
        });
      }
      for (const format of ['AMRAP', 'FOR_TIME', 'EMOM', 'INTERVALS']) {
        await runningTimer(page, format);
        await openFull(page);
        if (!withLog) await drawTimerAs(page, 'running');
        // Where the finger is put down: on the clock, and on the movements where they are.
        for (const [from, last] of [
          ['.timer-phase', '.timer-full-status'],
          ['.timer-phase', '.timer-moves :is(li, p)'],
          ['.timer-moves', '.timer-moves :is(li, p)']
        ]) {
          /** Px of the last line that are out of view, and whether the finger is on its scroller. */
          const look = () =>
            page.locator(CARD).evaluate(
              (card, [start, end]) => {
                let scroller = card.querySelector(start);
                const isScroller = (el) =>
                  ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) &&
                  el.scrollHeight > el.clientHeight + 1;
                while (scroller !== card && !isScroller(scroller))
                  scroller = scroller.parentElement;
                const line = [...card.querySelectorAll(end)].at(-1);
                const box = scroller.getBoundingClientRect();
                return {
                  isFor: scroller !== card && scroller.contains(line),
                  isHidden: line.getBoundingClientRect().bottom > box.bottom + 1,
                  x: box.left + box.width / 2,
                  y: Math.min(box.bottom, innerHeight) - 12
                };
              },
              [from, last]
            );
          let seen = await look();
          for (let i = 0; i < 12 && seen.isFor && seen.isHidden; i++) {
            await swipeUp(seen.x, seen.y);
            seen = await look();
          }
          expect(seen.isFor && seen.isHidden, `${format}, ${last} from ${from}`).toBe(false);
        }
        expect((await page.locator(CARD).boundingBox()).y).toBe(0);
        // The header still drags it away.
        await page.waitForTimeout(300);
        await (await dragBy(page, `${CARD} .timer-full-title`, 250))();
        await closed(page);
      }
    });
  }

  test('a swipe on the clock scrolls when there is more, wherever it begins', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await ready(page);
    await setTextSize(page, '200%');
    await runningTimer(page, 'AMRAP');
    await openFull(page);
    await drawTimerAs(page, 'running');
    const scrolled = () => page.locator('.timer-read').evaluate((el) => el.scrollTop);
    for (const part of ['[data-timer-phase]', '[data-timer-clock]']) {
      await page.locator('.timer-read').evaluate((el) => el.scrollTo(0, 0));
      await (await dragBy(page, `${CARD} ${part}`, -60))();
      expect(await scrolled(), part).toBeGreaterThan(20);
      await page.waitForTimeout(400);
      // Down again: it scrolls back and does not drag the sheet.
      await (await dragBy(page, `${CARD} .timer-read`, 60))();
      expect((await page.locator(CARD).boundingBox()).y, part).toBe(0);
      await page.waitForTimeout(400);
    }
  });

  test('when the text gets small again, it scrolls only where it has to', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await ready(page);
    await runningTimer(page, 'AMRAP');
    await openFull(page);
    const card = page.locator(CARD);
    const read = page.locator('.timer-read');
    await expect(card).not.toHaveAttribute('data-scrolls');
    await setTextSize(page, '200%');
    await expect(card).toHaveAttribute('data-scrolls');
    // Looking again does not lose the place.
    await read.evaluate((el) => el.scrollTo(0, 40));
    await setTextSize(page, '190%');
    await page.waitForTimeout(100);
    expect(await read.evaluate((el) => el.scrollTop)).toBeGreaterThan(30);
    await setTextSize(page, '100%');
    await expect(card).not.toHaveAttribute('data-scrolls');
  });

  test('taps that go on across the finish add no rounds, and later + does', async ({ page }) => {
    await ready(page);
    await showWorkout(page, 'AMRAP');
    await page.evaluate(async () => {
      const { UI, WorkoutTimer } = await new Promise((onInit) => {
        globalThis.WodrollExtensions.register({ id: 'finish-test', onInit });
      });
      const { totalSeconds } = WorkoutTimer.getPlan();
      WorkoutTimer.restoreState({
        elapsedMs: (totalSeconds - 2) * 1000,
        countdownMs: 0,
        rounds: 3
      });
      UI.openWorkoutTimer();
      UI.openTimerFocusModal();
      WorkoutTimer.startOrPause();
    });
    await atRest(page.locator(CARD));
    const box = await area(page).boundingBox();
    const restart = await inFull(page, 'toggle').boundingBox();
    const status = () => page.locator(CARD).getAttribute('data-status');
    const [x, y] = [box.x + box.width - 40, box.y + box.height - 40]; // where + will be
    let atFinish = null;
    for (let i = 0; i < 20; i++) {
      await page.touchscreen.tap(x, y);
      if (atFinish === null && (await status()) === 'finished')
        atFinish = await count(page).textContent();
      await page.waitForTimeout(180);
    }
    expect(atFinish).not.toBeNull();
    await expect(count(page)).toHaveText(atFinish);
    expect(Number(atFinish)).toBeGreaterThan(3);
    // A tap that lands lower does not throw the result away.
    await page.touchscreen.tap(x - 60, restart.y + 8);
    expect(await status()).toBe('finished');
    await expect(count(page)).toHaveText(atFinish);

    await page.waitForTimeout(1200);
    await inFull(page, 'round-plus').tap();
    await inFull(page, 'round-plus').tap();
    await expect(count(page)).toHaveText(String(Number(atFinish) + 2));
  });

  test('after a pull the first key press on the bar works', async ({ page }) => {
    await ready(page);
    await runningTimer(page, 'AMRAP', { status: 'paused' });
    const toggle = page.locator(`${BAR} [data-timer-action="toggle"]`);
    await (await dragBy(page, `${BAR} [data-timer-action="toggle"]`, -250))();
    await atRest(page.locator(CARD));
    await page.keyboard.press('Escape');
    await closed(page);
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAccessibleName('Pause');
  });

  test('the page does not scroll past its end while a sheet leaves', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await ready(page);
    await runningTimer(page, 'AMRAP', { status: 'paused' });
    const end = await page.evaluate(
      () => document.documentElement.scrollHeight - document.documentElement.clientHeight
    );
    expect(end).toBeGreaterThan(20);
    for (const [name, open, card, below] of [
      ['timer', () => openFull(page), CARD, 'closeTimerFocusBtn'],
      ['share', () => page.locator('#shareWodBtn').tap(), '#shareModalCard', 'closeShareModalBtn']
    ]) {
      await page.evaluate((y) => window.scrollTo(0, y), name === 'timer' ? end : 0);
      await open();
      await atRest(page.locator(card));
      const furthest = await page.evaluate(async (id) => {
        document.getElementById(id).click();
        let most = 0;
        for (let i = 0; i < 40; i++) {
          window.scrollBy(0, 40);
          most = Math.max(most, window.scrollY);
          await new Promise(requestAnimationFrame);
        }
        return most;
      }, below);
      expect(furthest, name).toBe(end);
    }
  });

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
    await runningTimer(page, 'AMRAP', { isLive: true });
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
