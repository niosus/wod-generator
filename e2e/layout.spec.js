// The page frame at phone, wide, small and landscape sizes: the bars, the Setup
// sidebar and sheet, and what happens when the window changes between them.
import { MOVEMENTS_DB } from '../src/data/movements.js';
import {
  test,
  expect,
  atRest,
  DEFAULT_SEED,
  endTimer,
  gotoApp,
  MODALS,
  openSetup,
  PHONE,
  showWorkout,
  readWorkout,
  rollBtn,
  setupChoice,
  startBtn,
  startTimer,
  WIDE
} from './fixtures/test.js';

// A workout of five movements: many tests here need a page that scrolls.
test.use({ seed: 10 });

const SMALL = { width: 320, height: 568 };
const LANDSCAPE = { width: 844, height: 390 };
/** Low enough for the workout to scroll. */
const LOW = { ...WIDE, height: 400 };

const sheet = (page) => page.locator('#setupSheet');
const scrollY = (page) => page.evaluate(() => window.scrollY);
const setTextSize = (page, size) =>
  page.evaluate((s) => {
    document.documentElement.style.fontSize = s;
  }, size);
const asNativeApp = (page) =>
  page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true };
  });
/** The loading placeholder covers the page and takes its taps until it has faded. */
const loaded = async (page) => {
  await gotoApp(page);
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
};

/** Which of the elements lie over each other. */
async function overlaps(page, selectors) {
  const boxes = [];
  for (const selector of selectors) {
    boxes.push({ selector, ...(await page.locator(selector).boundingBox()) });
  }
  return boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter(
        (b) =>
          a.x < b.x + b.width - 0.5 &&
          b.x < a.x + a.width - 0.5 &&
          a.y < b.y + b.height - 0.5 &&
          b.y < a.y + a.height - 0.5
      )
      .map((b) => `${a.selector} and ${b.selector}`)
  );
}

test('phone: Setup, Roll and start are at the bottom and cover no text at the end', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  for (const id of ['#openSetupBtn', '#rerollWodBtn', '#wodTimeCapBadge']) {
    const box = await page.locator(id).boundingBox();
    expect(box.y).toBeGreaterThan(PHONE.height - 110);
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const footer = await page.locator('#appFooter').boundingBox();
  const bar = await page.locator('#bottomBar').boundingBox();
  expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y);
});

test('wide: setup stays in place, Roll is in view and nothing overlaps', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await gotoApp(page);
  await openSetup(page);
  const roll = rollBtn(page);
  const before = await roll.boundingBox();
  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await roll.boundingBox()).toEqual(before);
  expect(before.y + before.height).toBeLessThanOrEqual(600);
  expect((await page.locator('#setupColumn').boundingBox()).width).toBe(340);
  expect(await page.locator('#setupColumn').isVisible()).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(
    await overlaps(page, [
      '.setup-column-head',
      '#setupPanel .setup-viewport',
      '#rerollWodBtn',
      '#appHeader nav',
      '.page-content > .wordmark',
      '.wod-head'
    ])
  ).toEqual([]);
});

test('1023px is still a phone, 1024px is wide', async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 768 });
  await gotoApp(page);
  await expect(page.locator('#bottomBar')).toBeVisible();
  await expect(page.locator('#setupColumn')).toBeHidden();
  expect((await page.locator('#wodCardContainer').boundingBox()).width).toBe(640);
  await expect(page.locator('#showSetupBtn')).toBeHidden();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('#openSetupBtn')).toBeHidden();
  await expect(page.locator('#showSetupBtn')).toBeVisible();
  await expect(page.locator('#setupColumn #setupPanel')).toBeHidden(); // until it is opened
  await page.setViewportSize({ width: 1440, height: 900 });
  expect((await page.locator('#wodCardContainer').boundingBox()).width).toBe(640);
});

test('turning the phone with Setup open leaves nothing behind', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await openSetup(page);
  await page.setViewportSize(LOW);
  await expect(page.locator('#setupSheet')).toBeHidden();
  await expect(page.locator('#setupColumn #setupPanel')).toBeVisible();
  await expect(page.locator('#setupPanel')).toHaveCount(1);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

/**
 * Move a finger `by` px, down if positive. Not with `Input.synthesizeScrollGesture`: on
 * Linux, where CI runs, its finger doesn't move.
 */
async function swipe(page, { from, by }) {
  const client = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [{ x: 150, y: from }]);
  for (let step = 1; step <= 10; step++) {
    await touch('touchMove', [{ x: 150, y: from + (by * step) / 10 }]);
  }
  await touch('touchEnd', []);
  await client.detach();
}

/** Wait until `list` no longer glides on after a swipe. */
const glidedOut = (list) =>
  list.evaluate(async (el) => {
    let last;
    for (let still = 0; still < 10; last = el.scrollTop) {
      await new Promise(requestAnimationFrame);
      still = el.scrollTop === last ? still + 1 : 0;
    }
  });

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 600 } });

  test('turning with the equipment page open keeps the page and lets go of the scrolling', async ({
    page
  }) => {
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 100));
    await openSetup(page);
    await page.locator('[data-setup-row="equipment"]').click();
    await page.setViewportSize(LOW);
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('#equipmentModalCard')).toBeInViewport();
    expect(await page.evaluate(() => document.body.style.position)).toBe('');
    expect(await scrollY(page)).toBe(100);
    // Back on the phone it is in the sheet, which is closed.
    await page.setViewportSize(PHONE);
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('dialog:visible')).toHaveCount(0);
    await openSetup(page);
    await expect(setupChoice(page, 'gear', 'minimal')).toBeInViewport();
  });

  test('turning with the timer running keeps the timer running', async ({ page }) => {
    test.setTimeout(45_000);
    await loaded(page);
    // The timer's bar covers the button for Setup, but a wide screen has both.
    await page.setViewportSize(LOW);
    await startTimer(page);
    const clock = page.locator('[data-timer-clock]:visible');
    await expect(page.locator('[data-timer-phase]:visible')).not.toHaveText(/get ready/i, {
      timeout: 10_000
    });
    for (const size of [PHONE, LOW]) {
      const left = await clock.textContent();
      await page.setViewportSize(size);
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      expect(await page.evaluate(() => document.body.style.position)).toBe('');
      await expect(clock).not.toHaveText(left);
      await expect(page.locator('[data-timer-action="toggle"]:visible')).toHaveAccessibleName(
        'Pause'
      );
    }
  });

  // Safari draws under its toolbar only what is part of the scrolling page.
  test('a sheet is part of the page and goes on below the window', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 40));
    const open = {
      '#setupSheet': () => openSetup(page),
      '#benchmarksModal': () => MODALS.benchmarks.open(page),
      '#movementDemoModal': () => MODALS.demo.open(page),
      '#shareModal': () => MODALS.share.open(page),
      '#advancedModal': () => MODALS.advanced.open(page)
    };
    for (const [selector, openIt] of Object.entries(open)) {
      await openIt();
      await atRest(page.locator(`${selector} > .surface`));
      const held = await scrollY(page); // a tap may have moved the page to its button
      expect(held, selector).toBeGreaterThan(0);
      const seen = await page.locator(selector).evaluate((modal) => {
        const fixed = [];
        for (let el = modal; el; el = el.parentElement) {
          if (getComputedStyle(el).position === 'fixed') fixed.push(el.tagName);
        }
        const scroller = modal.querySelector(
          '.setup-page:not([inert]) .setup-scroll, .surface-body'
        );
        scroller.scrollTop = scroller.scrollHeight;
        const roll = modal.querySelector('#generateWodBtn');
        const last = [...scroller.children].filter((el) => el.offsetHeight > 0).at(-1);
        return {
          fixed,
          top: modal.getBoundingClientRect().top,
          below: scroller.getBoundingClientRect().bottom - window.innerHeight,
          // How far the end of the content is above Roll, or above the window's edge.
          room:
            (roll?.getBoundingClientRect().top ?? window.innerHeight) -
            last.getBoundingClientRect().bottom,
          hasRoll: Boolean(roll)
        };
      });
      expect(seen.fixed, selector).toEqual([]);
      expect(seen.top, selector).toBe(-16); // see the test about the keyboard
      expect(seen.below, selector).toBe(110);
      expect(seen.room, selector).toBeGreaterThanOrEqual(11.5);
      if (seen.hasRoll) expect(seen.room).toBeLessThanOrEqual(13);
      // The dimmed one at the top. Movements has Setup under it, with one of its own.
      const sheets = selector === '#advancedModal' ? 2 : 1;
      expect(await fixedAtEdges(page), selector).toEqual(Array(sheets).fill('page-edge'));
      await page.keyboard.press('Escape');
      await expect(page.locator(selector)).toBeHidden();
      if (selector === '#advancedModal') await page.keyboard.press('Escape'); // back in Setup
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      expect(await scrollY(page), selector).toBe(held);
    }
  });

  // Safari shows only what is part of the page under its toolbar, see above.
  test('a dialog is centered in the window, and dims the page below it as well', async ({
    page
  }) => {
    await loaded(page);
    await startTimer(page);
    await endTimer(page);
    await page.evaluate(() => window.scrollTo(0, 60));
    await rollBtn(page).click();
    const card = page.locator('#timerResetCard');
    await atRest(card);
    const { height } = page.viewportSize();
    const box = await card.boundingBox();
    expect(box.y + box.height / 2).toBeCloseTo(height / 2, 0);
    const modal = page.locator('#timerResetDialog');
    await expect(modal).toHaveCSS('position', 'absolute');
    const { bottom, scrollY: held } = await modal.evaluate((el) => ({
      bottom: el.getBoundingClientRect().bottom - window.innerHeight,
      scrollY: window.scrollY
    }));
    expect(bottom).toBe(110);
    // Safari's toolbar fades into the color of the body.
    const color = (selector) =>
      page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor);
    const strip = await color('#timerResetDialog > .page-edge');
    expect(await color('body')).toBe(strip);
    expect(await color('.page-content')).not.toBe(strip);
    await page.locator('#timerResetKeepBtn').click();
    await expect(modal).toBeHidden();
    expect(await scrollY(page)).toBe(held);
  });

  test('Roll floats over Setup: it takes taps, and the list beside it as well', async ({
    page
  }) => {
    await loaded(page);
    await openSetup(page);
    const roll = page.locator('#generateWodBtn');
    await expect(roll).toBeInViewport({ ratio: 1 });
    const { x, y, height } = await roll.boundingBox();
    const beside = await page.evaluate(
      (point) => Boolean(document.elementFromPoint(...point).closest('.setup-scroll')),
      [x / 2, y + height / 2]
    );
    expect(beside).toBe(true);
    // What gets the focus is not under Roll.
    const rows = page.locator('#setupSheet .setup-page:not([inert]) button:visible');
    for (const row of await rows.all()) {
      await row.focus();
      const box = await row.boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(y);
    }
    const title = await page.locator('#wodTitle').textContent();
    await roll.tap();
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('#wodTitle')).not.toHaveText(title);
  });

  test('swiping on a sheet scrolls only its list', async ({ page }) => {
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 100));
    await MODALS.benchmarks.open(page);
    const card = page.locator('#benchmarksModalCard');
    await atRest(card);
    const rest = await card.boundingBox();
    await swipe(page, { from: rest.y + 40, by: -60 }); // the title
    await swipe(page, { from: 10, by: 200 }); // the dimmed page
    expect(await scrollY(page)).toBe(100);
    expect(await card.boundingBox()).toEqual(rest);
    const list = page.locator('#benchmarksListContainer');
    expect(await list.evaluate((el) => el.scrollTop)).toBe(0);
    await swipe(page, { from: 500, by: -200 });
    await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
    expect(await scrollY(page)).toBe(100);
    // The browser may move the page to show a field over the keyboard. The dimming still
    // begins above the window.
    await glidedOut(list); // a tap on a gliding list only stops it
    await page.locator('#benchmarksSearchInput').tap();
    await expect(page.locator('#benchmarksSearchInput')).toBeFocused();
    await page.evaluate(() => window.scrollBy(0, -9));
    expect(await scrollY(page)).toBe(91);
    const dimmed = await page.locator('#benchmarksModal').boundingBox();
    expect(dimmed.y).toBeLessThanOrEqual(0);
    await page.locator('#closeBenchmarksModalBtn').tap();
    await expect(page.locator('#benchmarksModal')).toBeHidden();
    expect(await scrollY(page)).toBe(100);
  });

  test('a sheet stays in place when the phone is turned, and over and under Progressions', async ({
    page
  }) => {
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 60));
    const place = async (selector) => {
      await atRest(page.locator(`${selector} > .surface`));
      return page.locator(selector).evaluate((el) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        return [left, top, right - window.innerWidth, bottom - window.innerHeight];
      });
    };
    await MODALS.demo.open(page);
    for (const size of [LANDSCAPE, { width: 390, height: 600 }]) {
      await page.setViewportSize(size);
      expect(await place('#movementDemoModal')).toEqual([0, -16, 0, 110]);
    }
    await page.locator('#demoToAllProgressionsBtn').tap();
    expect(await place('#scaleModal')).toEqual([0, -16, 0, 110]);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    expect(await scrollY(page)).toBe(60);

    await MODALS.scale.open(page);
    await place('#scaleModal');
    await page.locator('[data-graph-node]').first().click();
    expect(await place('#movementDemoModal')).toEqual([0, -16, 0, 110]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    expect(await scrollY(page)).toBe(60);
  });

  /**
   * On every frame until it is hidden, how far the sheet `selector` is from its place in the
   * window, without the distance that its own movement adds.
   */
  const watchPlace = (page, selector) =>
    page.locator(`${selector} > .surface`).evaluate((card) => {
      const away = () =>
        card.getBoundingClientRect().top - new DOMMatrix(getComputedStyle(card).transform).m42;
      const place = away();
      window.shifts = [];
      window.travel = 0;
      const look = () => {
        if (card.offsetHeight === 0) return;
        window.shifts.push(Math.round(away() - place));
        window.travel = card.getBoundingClientRect().top - place;
        requestAnimationFrame(look);
      };
      look();
    });
  const expectNoJump = async (page, selector) => {
    await expect(page.locator(selector)).toBeHidden();
    const { shifts, travel } = await page.evaluate(() => ({
      shifts: window.shifts,
      travel: window.travel
    }));
    expect(travel).toBeGreaterThan(50); // the frames of its way out were seen
    expect(shifts.filter((shift) => shift !== 0)).toEqual([]);
  };
  /** Open a modal as the iPhone app does it: a plain element, without data-surface. */
  const openAppModal = (page) =>
    page.evaluate(async () => {
      const { UI } = await new Promise((onInit) => {
        globalThis.WodrollExtensions.register({ id: 'layout-test', onInit });
      });
      const modal = document.createElement('div');
      modal.id = 'appModal';
      modal.className = 'hidden fixed inset-0 z-50';
      modal.innerHTML = '<div>Logbook</div>';
      document.body.append(modal);
      window.closeAppModal = () => UI._closeModalEl(modal, modal.firstElementChild);
      window.closeSheet = (id) =>
        UI._closeModalEl(document.getElementById(id), document.querySelector(`#${id} > .surface`));
      window.openSheet = (id) =>
        UI._openModalEl(document.getElementById(id), document.querySelector(`#${id} > .surface`));
      UI._openModalEl(modal, modal.firstElementChild);
    });

  test('a closing sheet stays where it is when the page moves', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 300));
    await openSetup(page);
    await watchPlace(page, '#setupSheet');
    await page.locator('#generateWodBtn').tap(); // shows the new workout from its start
    await expectNoJump(page, '#setupSheet');
    expect(await scrollY(page)).toBe(0);
  });

  test('a sheet closing over or after a modal of the iPhone app stays where it is', async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 300));
    await openAppModal(page);
    await page.evaluate(() => window.openSheet('shareModal'));
    await atRest(page.locator('#shareModalCard'));
    await watchPlace(page, '#shareModal');
    await page.evaluate(() => window.closeSheet('shareModal'));
    await expectNoJump(page, '#shareModal');

    await page.evaluate(() => window.openSheet('benchmarksModal'));
    await atRest(page.locator('#benchmarksModalCard'));
    await page.evaluate(() => window.closeAppModal());
    await expect(page.locator('#appModal')).toBeHidden();
    await watchPlace(page, '#benchmarksModal');
    await page.evaluate(() => window.closeSheet('benchmarksModal'));
    await expectNoJump(page, '#benchmarksModal');
    expect(await scrollY(page)).toBe(300);
  });

  test('a dialog leaves the column and the top buttons where they are', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 600 });
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 120));
    const places = () =>
      page.evaluate(() =>
        ['#setupColumn', '#appHeader', '#wodTitle'].map(
          (selector) => document.querySelector(selector).getBoundingClientRect().top
        )
      );
    const before = await places();
    await MODALS.benchmarks.open(page);
    expect(await places()).toEqual(before);
  });
});

test('no sideways scrolling at 320px, also with text at 200%', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await gotoApp(page);
  for (const size of ['100%', '200%']) {
    await page.evaluate((s) => {
      document.documentElement.style.fontSize = s;
    }, size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});

/** The words of `el`'s text that a line break splits. */
const brokenWords = (el) => {
  const broken = [];
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const { data } = texts.currentNode;
    // A line may break after a hyphen.
    for (const { 0: word, index } of data.matchAll(/[^\s-]+-?/g)) {
      const range = document.createRange();
      range.setStart(texts.currentNode, index);
      range.setEnd(texts.currentNode, index + word.length);
      const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
      if (lines.size > 1) broken.push(word);
    }
  }
  return broken;
};

test('large text breaks no word of a segmented control or a movement, and cuts none off', async ({
  page
}) => {
  for (const size of [SMALL, PHONE, { width: 1024, height: 768 }]) {
    await page.setViewportSize(size);
    await loaded(page);
    for (const text of ['100%', '150%', '200%']) {
      await setTextSize(page, text);
      await openSetup(page);
      const at = `${size.width}px, ${text}`;
      for (const name of ['gear', 'duration', 'intensity']) {
        for (const option of await page.locator(`[data-segmented="${name}"] button`).all()) {
          const label = `${at}, ${await option.textContent()}`;
          expect(await option.evaluate(brokenWords), label).toEqual([]);
          const fits = (el) => el.scrollWidth <= Math.ceil(el.getBoundingClientRect().width) + 1;
          expect(await option.evaluate(fits), label).toBe(true);
        }
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      expect(await page.locator('#wodMovementsList').evaluate(brokenWords), at).toEqual([]);
      expect(await page.locator('#wodTitle').evaluate(brokenWords), at).toEqual([]);
    }
  }
});

for (const [name, open] of Object.entries({
  Setup: openSetup,
  Movements: MODALS.advanced.open,
  Benchmarks: MODALS.benchmarks.open,
  'Share workout': MODALS.share.open,
  Progressions: MODALS.scale.open,
  'a movement': MODALS.demo.open,
  'Progressions, with Back beside it': async (page) => {
    await MODALS.demo.open(page);
    await page.locator('#demoToAllProgressionsBtn').click();
    await expect(page.locator('#scaleModalBackBtn')).toBeVisible();
  }
})) {
  test(`large text breaks no word of a sheet title: ${name}`, async ({ page }) => {
    await page.setViewportSize(SMALL);
    await loaded(page);
    await setTextSize(page, '200%');
    await open(page);
    await atRest(page.locator('dialog[open] > .surface').last());
    const title = page.locator('dialog[open] .surface-title').last();
    if (name === 'a movement') {
      await title.evaluate((el) => {
        el.textContent = 'Alternating (Commandos) Kettlebell'; // the longest words there are
      });
    }
    expect(await title.evaluate(brokenWords)).toEqual([]);
    const handle = title.locator('..');
    expect(await handle.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    const button = await handle.locator('.surface-close').boundingBox();
    const box = await title.boundingBox();
    expect(box.x + box.width, 'beside its close button').toBeLessThanOrEqual(button.x);
    expect(box.y, 'beside its close button').toBeLessThan(button.y + button.height);
  });
}

test('options below each other: the thumb is on the chosen one', async ({ page }) => {
  await page.setViewportSize(SMALL);
  await loaded(page);
  await setTextSize(page, '200%');
  await openSetup(page);
  const control = page.locator('#setupPanel [data-segmented="gear"]');
  for (const value of ['full', 'bodyweight']) {
    const option = setupChoice(page, 'gear', value);
    await option.click();
    await atRest(control.locator('.segmented-thumb'));
    const thumb = await control.locator('.segmented-thumb').boundingBox();
    const box = await option.boundingBox();
    expect(Math.abs(thumb.y - box.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(thumb.height - box.height)).toBeLessThanOrEqual(1);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test('with text at 200% Movements fits a small phone and the panel at 1024px', async ({ page }) => {
  for (const size of [SMALL, { width: 1024, height: 768 }]) {
    await page.setViewportSize(size);
    await loaded(page);
    await MODALS.advanced.open(page);
    await setTextSize(page, '200%');
    await atRest(page.locator('#advancedModalCard'));
    const body = page.locator('#advancedModalBody');
    expect(await body.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await expect(page.locator('#closeAdvancedModalBtn')).toBeInViewport({ ratio: 1 });
    // Side by side: one card in a row would fill the screen.
    const [first, second] = await page.locator('[data-mov-card]').all();
    expect((await first.boundingBox()).y).toBe((await second.boundingBox()).y);
  }
});

const TOP = [
  '.page-content > .wordmark',
  '#openBenchmarksModalBtn',
  '#openScaleModalBtn',
  '#themeToggleBtn'
];
const BOTTOM = ['#openSetupBtn', '#rerollWodBtn', '#wodTimeCapBadge'];

/** What stays in place while the page scrolls and covers the middle of the top or bottom edge. */
const fixedAtEdges = (page) =>
  page.evaluate(() => {
    const at = window.innerWidth / 2;
    const end = window.innerHeight;
    return [...document.body.querySelectorAll('*')]
      .filter((el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        const touches = (top <= 1 && bottom > 1) || (top < end && bottom >= end - 1);
        const covers = left <= at && right >= at && touches;
        return covers && /fixed|sticky/.test(getComputedStyle(el).position);
      })
      .map((el) => el.id || el.className);
  });
const topStrip = (page) =>
  page.evaluate(() => {
    const { content, display, height, pointerEvents, position, backdropFilter, maskImage } =
      getComputedStyle(document.body, '::before');
    if (content === 'none' || display === 'none') return null;
    return {
      ...{ height, pointerEvents, position },
      isFrosted: backdropFilter.includes('blur') && maskImage.includes('gradient')
    };
  });

test('the workout runs to the edges of the screen, the wordmark scrolls away, the buttons stay', async ({
  page
}) => {
  for (const { size, distance } of [
    { size: { ...PHONE, height: 400 }, distance: 400 },
    { size: LANDSCAPE, distance: 300 },
    { size: LOW, distance: 200 }
  ]) {
    await page.setViewportSize(size);
    await loaded(page);
    await expect(page.locator('.wordmark:visible')).toHaveCount(1);
    const button = await page.locator('#openBenchmarksModalBtn').boundingBox();
    for (const top of [0, distance]) {
      await page.evaluate((y) => window.scrollTo(0, y), top);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
      expect(await fixedAtEdges(page)).toEqual([]);
      expect(await topStrip(page)).toBeNull();
      expect(await page.locator('#openBenchmarksModalBtn').boundingBox()).toEqual(button);
      if (size !== LOW) {
        const wordmark = expect(page.locator('.page-content > .wordmark'));
        await (top === 0 ? wordmark.toBeInViewport({ ratio: 1 }) : wordmark.not.toBeInViewport());
      }
    }
    // The workout is seen, and takes taps, beside the buttons and above them.
    const reached = await page.evaluate(
      ([x, y]) =>
        [
          [x, y],
          [x, 1]
        ].map((point) => Boolean(document.elementFromPoint(...point).closest('#appMain'))),
      [size === LOW ? button.x - 40 : size.width / 2 - 20, button.y + button.height / 2]
    );
    expect(reached).toEqual([true, true]);
  }
});

test('the shadows of what floats end before the edges of the screen', async ({ page }) => {
  for (const [size, count] of [
    [PHONE, 5],
    [LANDSCAPE, 5],
    [WIDE, 6]
  ]) {
    await page.setViewportSize(size);
    await loaded(page);
    const floating = await page.evaluate(() => {
      const outside = (el) =>
        getComputedStyle(el)
          .boxShadow.split(/,(?![^(]*\))/)
          .filter((shadow) => shadow !== 'none' && !shadow.includes('inset'))
          .map((shadow) => shadow.match(/-?[\d.]+px/g).map(parseFloat));
      return [...document.querySelectorAll(':is(#appHeader, #bottomBar) *, #showSetupBtn')]
        .filter((el) => el.checkVisibility() && outside(el).length > 0)
        .map((el) => {
          const { top, bottom } = el.getBoundingClientRect();
          const shadows = outside(el);
          return {
            name: el.id || el.className,
            above: top - Math.max(...shadows.map(([, y, blur, spread]) => blur + spread - y)),
            below:
              window.innerHeight -
              bottom -
              Math.max(...shadows.map(([, y, blur, spread]) => blur + spread + y))
          };
        });
    });
    expect(floating).toHaveLength(count);
    expect(floating.filter(({ above, below }) => above < 0 || below < 0)).toEqual([]);
  }
});

test('in the iPhone app a frosted strip keeps the status bar readable', async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: 59, right: 0, bottom: 34, left: 0 }
  });
  await asNativeApp(page);
  for (const size of [PHONE, WIDE]) {
    await page.setViewportSize(size);
    await loaded(page);
    expect(await topStrip(page)).toEqual({
      height: '59px',
      pointerEvents: 'none',
      position: 'fixed',
      isFrosted: true
    });
  }
  // Nor does a sheet need strips for Safari there.
  await page.setViewportSize(PHONE);
  await page.locator('#openScaleModalBtn').click();
  await expect(page.locator('#scaleModal')).toBeVisible();
  await expect(page.locator('.page-edge:visible')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await client.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
  });
  expect((await topStrip(page)).isFrosted).toBe(false);
});

test('with text at 200% the bars overlap nothing and stay on the screen', async ({ page }) => {
  for (const size of [PHONE, SMALL]) {
    await page.setViewportSize(size);
    await loaded(page);
    await page.locator('#toggleHardSwitch').evaluate((el) => el.click()); // Roll says Update
    await setTextSize(page, '200%');
    expect(await overlaps(page, TOP)).toEqual([]);
    expect(await overlaps(page, BOTTOM)).toEqual([]);
    for (const selector of [...TOP, ...BOTTOM]) {
      await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
      const fits = await page
        .locator(selector)
        .evaluate((el) => el.scrollWidth <= el.clientWidth || el.matches('.wordmark'));
      expect(fits, selector).toBe(true);
    }
    // The end of the page still comes clear of the bar, which is two rows high here.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const footer = await page.locator('#appFooter').boundingBox();
    const setup = await page.locator('#openSetupBtn').boundingBox();
    expect(footer.y + footer.height).toBeLessThanOrEqual(setup.y);
  }
});

test('the iPhone app shows Appearance instead of the theme button and Sponsor', async ({
  page
}) => {
  await page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true };
  });
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await expect(page.locator('#themeToggleBtn')).toBeHidden();
  await expect(page.locator('a[href*="sponsors"]:visible')).toHaveCount(0);
  await openSetup(page);
  await expect(page.getByRole('button', { name: /Appearance/ })).toBeVisible();
});

test('the iPhone app has room for a third icon at the top', async ({ page }) => {
  await asNativeApp(page);
  await page.setViewportSize(SMALL);
  await loaded(page);
  // As wodroll-app does it.
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'logbookBtn';
    button.innerHTML = '<svg width="20" height="20"></svg>';
    button.addEventListener('click', () => {
      window.logbookTaps = (window.logbookTaps ?? 0) + 1;
    });
    const themeContainer = document.getElementById('themeToggleBtn').parentElement;
    document.querySelector('#appHeader nav').insertBefore(button, themeContainer);
  });
  const top = [...TOP.slice(0, 3), '#logbookBtn'];
  expect(await overlaps(page, top)).toEqual([]);
  const button = await page.locator('#logbookBtn').boundingBox();
  const capsule = await page.locator('#appHeader .page-capsule').boundingBox();
  expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44);
  expect(button.x).toBeGreaterThanOrEqual(capsule.x);
  expect(button.x + button.width).toBeLessThanOrEqual(capsule.x + capsule.width);
  expect(capsule.x + capsule.width).toBe(SMALL.width - 16);

  // The header lets taps through to the workout, but not on this button.
  for (const [i, size] of [SMALL, PHONE, WIDE].entries()) {
    await page.setViewportSize(size);
    await page.locator('#logbookBtn').click({ timeout: 3_000 });
    expect(await page.evaluate(() => window.logbookTaps)).toBe(i + 1);
  }
});

test('the bars and the column keep clear of the notch and the home indicator', async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  const setInsets = (insets) =>
    client.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 0, right: 0, bottom: 0, left: 0, ...insets }
    });
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await setInsets({ top: 59, bottom: 34 }); // also when they change later
  const box = (selector) => page.locator(selector).boundingBox();
  const nav = await box('#appHeader nav');
  expect(nav.y).toBe(63);
  expect((await box('#appMain > *')).y).toBeGreaterThanOrEqual(nav.y + nav.height);
  const roll = await box('#rerollWodBtn');
  expect(roll.y + roll.height).toBe(PHONE.height - 26);
  await openSetup(page);
  const sheetRoll = await box('#generateWodBtn');
  expect(sheetRoll.y + sheetRoll.height).toBeLessThanOrEqual(PHONE.height - 34);
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 667, height: 375 });
  await setInsets({ left: 59, right: 59, bottom: 21 });
  expect((await box('#openSetupBtn')).x).toBeGreaterThanOrEqual(59);
  expect((await box('.page-content > .wordmark')).x).toBeGreaterThanOrEqual(59);
  expect((await box('#wodCardContainer')).x).toBeGreaterThanOrEqual(59);

  await page.setViewportSize({ width: 1180, height: 820 });
  await setInsets({ top: 24, bottom: 20 });
  expect((await box('#showSetupBtn')).y).toBeGreaterThanOrEqual(24);
  expect((await box('#appHeader nav')).y).toBeGreaterThanOrEqual(24);
  await openSetup(page);
  expect((await box('#hideSetupBtn')).y).toBeGreaterThanOrEqual(24);
  const wideRoll = await box('#rerollWodBtn');
  expect(wideRoll.y + wideRoll.height).toBe(820 - 16);
});

test('Roll closes Setup, rolls and shows the workout from its top', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  const first = await readWorkout(page);
  await page.evaluate(() => window.scrollTo(0, 200));
  await openSetup(page);
  await setupChoice(page, 'duration', 'short').click();
  await expect(startBtn(page)).toBeDisabled();
  await page.locator('#generateWodBtn').click();
  await expect(sheet(page)).toBeHidden();
  const second = await readWorkout(page);
  expect(second).not.toEqual(first);
  expect(await scrollY(page)).toBe(0);
  await expect(startBtn(page)).toBeEnabled();

  await page.evaluate(() => window.scrollTo(0, 200));
  await rollBtn(page).click();
  expect(await readWorkout(page)).not.toEqual(second);
  expect(await scrollY(page)).toBe(0);
});

test('on a wide screen a roll closes Equipment, and Setup stays', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openSetup(page);
  await page.locator('[data-setup-row="equipment"]').click();
  await atRest(page.locator('#equipmentModalCard'));
  await rollBtn(page).click();
  await expect(page.locator('#equipmentModal')).toBeHidden();
  await expect(page.locator('#setupColumn')).toBeVisible();
});

for (const size of [PHONE, { width: 844, height: 390 }, { width: 320, height: 568 }, WIDE]) {
  test(`full-screen timer fits at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await gotoApp(page);
    await startBtn(page).click();
    await page.locator('[data-timer-action="focus"]:visible').first().click();
    for (const action of ['toggle', 'reset', 'mute', 'end']) {
      await expect(page.locator(`#timerFocusCard [data-timer-action="${action}"]`)).toBeInViewport({
        ratio: 1
      });
    }
  });
}

test('both start buttons follow the timer', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await expect(startBtn(page)).toHaveText(/^\s*\d+:00\s*$/);
  await expect(startBtn(page)).toHaveAccessibleName(/^Start timer, \d+:00( cap)?$/);
  await page.setViewportSize(WIDE);
  await expect(startBtn(page)).toHaveText(/^\s*\d+:00\s*$/);
  await startTimer(page);
  await expect(page.locator('#wodTimerDesktopCard [data-timer-phase]')).not.toHaveText(
    /get ready/i,
    { timeout: 10_000 }
  );
  await page.waitForTimeout(1100);
  await page.locator('#wodTimerDesktopCard [data-timer-action="close"]').click();
  await expect(startBtn(page)).toHaveText(/^\s*\d+:[0-5]\d\s*$/);
  const left = (await startBtn(page).textContent()).trim();
  expect(left).not.toMatch(/:00$/);
  await expect(startBtn(page)).toHaveAccessibleName(`Continue timer, ${left} left`);
  await page.setViewportSize(PHONE);
  await expect(startBtn(page)).toHaveText(left);
});

for (const reducedMotion of ['no-preference', 'reduce']) {
  test.describe(`motion: ${reducedMotion}`, () => {
    test.use({ reducedMotion });

    test('at the end of the page About opens in view, above the bottom bar', async ({ page }) => {
      const button = page.locator('#appFooterAboutBtn');
      const text = page.locator('#appFooterAboutPanel p');
      for (const size of [PHONE, SMALL, LOW]) {
        await page.setViewportSize(size);
        await loaded(page);
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        // Where the page is in each frame: it moves up only, and with less motion at once.
        await page.evaluate(() => {
          window.places = [];
          const note = () => {
            const { scrollY } = window;
            if (window.places.at(-1) !== scrollY) window.places.push(scrollY);
            requestAnimationFrame(note);
          };
          note();
        });
        await button.click();
        await expect(text).toBeInViewport({ ratio: 1 });
        const bar = await page.locator('#bottomBar').boundingBox();
        // On a wide screen the room for Roll comes with the last of the text.
        await expect
          .poll(async () => {
            const { y, height } = await text.boundingBox();
            return y + height;
          })
          .toBeLessThanOrEqual(bar?.y ?? size.height);
        const places = await page.evaluate(() => window.places);
        expect(places).toEqual([...places].sort((a, b) => a - b));
        if (reducedMotion === 'reduce') expect(places.length).toBeLessThanOrEqual(2);
        else expect(places.length).toBeGreaterThan(1);
        await button.click();
        await expect(text).toBeHidden();
      }
    });
  });
}

// On the iPhone, `scrollIntoView` left the last lines behind the bar while the text unfolded.
// Here it goes down to the end of the window, as it did there at its worst.
test('About ends above the bar also where scrollIntoView pays the bar no heed', async ({
  page
}) => {
  await page.addInitScript(() => {
    Element.prototype.scrollIntoView = function () {
      const over = this.getBoundingClientRect().bottom - window.innerHeight;
      if (over > 0) window.scrollBy({ top: over, behavior: 'instant' });
    };
  });
  await page.setViewportSize(PHONE);
  await loaded(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.locator('#appFooterAboutBtn').click();
  const text = page.locator('#appFooterAboutPanel p');
  await expect
    .poll(async () => {
      const bar = await page.locator('#bottomBar').boundingBox();
      const { y, height } = await text.boundingBox();
      return y + height <= bar.y;
    })
    .toBe(true);
});

test('a scroll while About unfolds is not taken back', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  // Slow enough for the wheel to come in the middle of it, on any machine.
  await page.addStyleTag({
    content: '#appFooterAboutPanel { transition-duration: 3s !important }'
  });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const before = await page.evaluate(() => window.scrollY);
  await page.locator('#appFooterAboutBtn').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
  await page.mouse.move(200, 300);
  await page.mouse.wheel(0, -600);
  // Not all the way to 0: a browser scrolls before the page hears of the wheel, and the step
  // the page takes in that frame comes on top. Taken back, it would be at the end again.
  const scrolled = () => page.evaluate(() => window.scrollY);
  await expect.poll(scrolled).toBeLessThan(before / 2);
  await page
    .locator('#appFooterAboutPanel')
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
  expect(await scrolled()).toBeLessThan(before / 2);
});

test('what gets the keyboard focus is not under a bar', async ({ page }) => {
  for (const size of [PHONE, LANDSCAPE]) {
    await page.setViewportSize(size);
    await loaded(page);
    await page.locator('#themeToggleBtn').focus();
    const covered = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const seen = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el.closest('main, footer')) return null;
        const { top, bottom } = el.getBoundingClientRect();
        const header = document.querySelector('#appHeader nav').getBoundingClientRect();
        const bar = document.getElementById('openSetupBtn').getBoundingClientRect();
        // A row taller than the room between the bars can't fit.
        if (bottom - top > bar.top - header.bottom) return null;
        return top < header.bottom || bottom > bar.top ? el.outerHTML.slice(0, 80) : null;
      });
      if (seen) covered.push(seen);
    }
    expect(covered).toEqual([]);
  }
});

test('the loading page has the shapes of the loaded one', async ({ page }) => {
  // Hold the app's script back, to look at the page before it runs.
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/*.js', async (route) => {
    await held;
    await route.continue();
  });
  const PAIRS = {
    phone: {
      '.page-content > .wordmark': '.page-content > .wordmark',
      '.page-capsule': '#appHeader .page-capsule',
      '[data-shape="theme"]': '#themeToggleBtn',
      '[data-shape="card"]': '#wodCardContainer',
      '[data-shape="setup"]': '#openSetupBtn',
      '[data-shape="roll"]': '#rerollWodBtn'
    },
    wide: {
      '.setup-toggle': '#showSetupBtn',
      '.page-content > .wordmark': '.page-content > .wordmark',
      '[data-shape="card"]': '#wodCardContainer',
      '[data-shape="theme"]': '#themeToggleBtn',
      '[data-shape="roll"]': '#rerollWodBtn'
    },
    'wide, with Setup open': {
      '[data-shape="gear"]': '[data-segmented="gear"]',
      '.page-content > .wordmark': '.page-content > .wordmark',
      '[data-shape="card"]': '#wodCardContainer',
      '[data-shape="roll"]': '#rerollWodBtn'
    }
  };
  /** As after a reload with Setup open or closed. */
  const showLayout = async (name) => {
    await page.setViewportSize(name === 'phone' ? PHONE : WIDE);
    await page.evaluate(
      (open) => document.documentElement.classList.toggle('setup-open', open),
      name.endsWith('open')
    );
  };
  const place = async (selector) => {
    const element = page.locator(selector).first();
    await expect(element).toBeVisible(); // Setup moves into its column just after the resizing
    const { x, y, width } = await element.boundingBox();
    return [x, y, width].map(Math.round);
  };
  await page.setViewportSize(PHONE);
  await page.goto('', { waitUntil: 'commit' });
  await expect(page.locator('#appLoadingPlaceholder')).toBeVisible();
  // Its inline styles show it before the stylesheet and the rest of the page are there.
  await page.waitForFunction(
    () =>
      document.readyState !== 'loading' &&
      [...document.querySelectorAll('link[rel="stylesheet"]')].every((link) => link.sheet)
  );
  const shapes = {};
  // How far down they are depends on the lines that the title takes.
  const sideways = async (selector) => {
    const { x, width } = await page.locator(selector).first().boundingBox();
    return [x, width];
  };
  const BELOW_TITLE = {
    '[data-shape="share"]': '#shareWodBtn',
    '[data-shape="rows"]': '#wodMovementsList',
    '[data-shape="rows"] .wod-figure': '#wodMovementsList .wod-figure'
  };
  const below = [];
  for (const shape of Object.keys(BELOW_TITLE)) {
    below.push(await sideways(`#appLoadingPlaceholder ${shape}`));
  }
  for (const name of Object.keys(PAIRS)) {
    await showLayout(name);
    for (const shape of Object.keys(PAIRS[name])) {
      shapes[`${name} ${shape}`] = await place(`#appLoadingPlaceholder ${shape}`);
    }
  }
  release();
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  await page.setViewportSize(PHONE);
  await atRest(page.locator('#wodCardContainer'));
  for (const [i, real] of Object.values(BELOW_TITLE).entries()) {
    expect(await sideways(real), real).toEqual(below[i]);
  }
  for (const name of Object.keys(PAIRS)) {
    await showLayout(name);
    for (const [shape, real] of Object.entries(PAIRS[name])) {
      expect(await place(real), `${name} ${shape}`).toEqual(shapes[`${name} ${shape}`]);
    }
  }
});

// --- Sheets over sheets on a phone ---

const MOVEMENTS = '#advancedModalCard';
const SETUP = '#setupSheetCard';
const DETAILS = '#movementDemoCard';

/** Where the card of a sheet is, once it and the cards below it are at rest. */
async function placeOf(page, selector) {
  for (const card of await page.locator('dialog[open] > .surface').all()) await atRest(card);
  return page.locator(selector).boundingBox();
}
/** How dark a card is under one that lies over it, and whether its handle is seen. */
const stepsBack = (page, selector) =>
  page.locator(selector).evaluate((card) => ({
    dim: Number(getComputedStyle(card, '::after').opacity),
    handle: Number(getComputedStyle(card.querySelector('.surface-handle'), '::before').opacity)
  }));
const IN_FRONT = { dim: 0, handle: 0.5 };
const BEHIND = { dim: 1, handle: 0 };
/** Use the facade as the iPhone app does. */
const callUI = (page, method, ...args) =>
  page.evaluate(
    async ([name, params]) => {
      const { UI } = await new Promise((onInit) => {
        globalThis.WodrollExtensions.register({ id: 'stack-test', onInit });
      });
      UI[name](...params);
    },
    [method, args]
  );
const openDetails = (page) => page.locator('#advancedModal [data-demo-mov]').first().click();
/** Nothing is left of any dialog: the page can be used as before. */
const expectPageIsFree = async (page) => {
  await expect(page.locator('dialog:visible')).toHaveCount(0);
  expect(
    await page.evaluate(() => ({
      open: document.querySelectorAll('dialog[open], [popover]').length,
      inert: document.querySelectorAll('body > [inert], dialog[inert]').length,
      steps: document.querySelectorAll('.surface[data-back], .surface[data-still]').length,
      overflow: document.documentElement.style.overflow
    }))
  ).toEqual({ open: 0, inert: 0, steps: 0, overflow: '' });
};

for (const size of [{ width: 393, height: 740 }, SMALL, { width: 667, height: 375 }]) {
  test(`at ${size.width}x${size.height} Movements comes up over Setup, which steps back and comes forward again`, async ({
    page
  }) => {
    await page.setViewportSize(size);
    await loaded(page);
    await openSetup(page);
    const list = page.locator('[data-setup-page="root"] .setup-scroll');
    await page.locator('#openAdvancedModalBtn').scrollIntoViewIfNeeded();
    const scrolled = await list.evaluate((el) => el.scrollTop);
    const alone = await placeOf(page, SETUP);
    // Where a sheet that fills its room begins.
    const single = await page
      .locator('#setupSheet')
      .evaluate(
        (el) => el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).paddingTop)
      );
    for (const close of ['Escape', '#closeAdvancedModalBtn']) {
      await page.locator('#openAdvancedModalBtn').click();
      const upper = await placeOf(page, MOVEMENTS);
      const lower = await placeOf(page, SETUP);
      expect(upper.y).toBeCloseTo(single + 10, 0);
      expect(upper.y - lower.y).toBeCloseTo(10, 0);
      expect(lower.x - alone.x).toBeCloseTo(16, 0);
      expect(alone.width - lower.width).toBeCloseTo(32, 0);
      await expect(sheet(page)).toBeVisible();
      await expect.poll(() => stepsBack(page, SETUP)).toEqual(BEHIND);
      // The page is not dimmed a second time.
      await expect(page.locator('#advancedModal')).toHaveCSS(
        'background-color',
        'rgba(0, 0, 0, 0)'
      );

      if (close === 'Escape') await page.keyboard.press(close);
      else await page.locator(close).click();
      await expect(page.locator('#advancedModal')).toBeHidden();
      expect(await placeOf(page, SETUP)).toEqual(alone);
      await expect.poll(() => stepsBack(page, SETUP)).toEqual(IN_FRONT);
      expect(await list.evaluate((el) => el.scrollTop)).toBe(scrolled);
      await expect(page.locator('#openAdvancedModalBtn')).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('#openSetupBtn')).toBeFocused();
    await expectPageIsFree(page);
  });
}

test('the lower sheet comes forward with the finger, and goes back with the upper one', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await openSetup(page);
  const front = await placeOf(page, SETUP);
  await page.locator('#openAdvancedModalBtn').click();
  const upper = await placeOf(page, MOVEMENTS);
  const back = await placeOf(page, SETUP);
  const { x, y } = await page.locator('#advancedModalTitle').boundingBox();
  const grab = async () => {
    await page.mouse.move(x + 5, y + 5);
    await page.mouse.down();
  };
  const dragTo = (dy) => page.mouse.move(x + 5, y + 5 + 6 + dy, { steps: 5 });

  await grab();
  const half = (PHONE.height - upper.y) / 2;
  await dragTo(half);
  // At once, not some time later.
  const seen = await page.locator(SETUP).boundingBox();
  expect(seen.width).toBeCloseTo((front.width + back.width) / 2, 0);
  expect(seen.y).toBeCloseTo((front.y + back.y) / 2, 0);
  expect((await stepsBack(page, SETUP)).dim).toBeCloseTo(0.5, 1);
  await dragTo(60);
  await page.waitForTimeout(150); // no flick
  await page.mouse.up();
  expect(await placeOf(page, MOVEMENTS)).toEqual(upper);
  expect(await placeOf(page, SETUP)).toEqual(back);

  await grab();
  await dragTo(half);
  await page.mouse.up();
  await expect(page.locator('#advancedModal')).toBeHidden();
  expect(await placeOf(page, SETUP)).toEqual(front);
  await expect.poll(() => stepsBack(page, SETUP)).toEqual(IN_FRONT);
});

test('a third sheet: a high one moves the second over the first, a low one only darkens it', async ({
  page
}) => {
  await page.setViewportSize({ width: 393, height: 740 });
  await loaded(page);
  await MODALS.advanced.open(page);
  const second = await placeOf(page, MOVEMENTS);
  const first = await placeOf(page, SETUP);
  await openDetails(page);
  const details = await placeOf(page, DETAILS);
  expect(details.y).toBeCloseTo(second.y, 0);
  const covering = await placeOf(page, MOVEMENTS);
  for (const side of ['x', 'y', 'width']) expect(covering[side]).toBeCloseTo(first[side], 0);
  expect(await placeOf(page, SETUP)).toEqual(first);
  await expect.poll(() => stepsBack(page, MOVEMENTS)).toEqual(BEHIND);

  // Its content gets shorter, as with another movement: it no longer reaches the second.
  await page.locator('#demoModalProgressionSection').evaluate((el) => {
    el.style.display = 'none';
  });
  await expect.poll(async () => (await placeOf(page, MOVEMENTS)).width).toBe(second.width);
  expect((await placeOf(page, DETAILS)).y).toBeGreaterThan(second.y + 20);
  expect(await placeOf(page, MOVEMENTS)).toEqual(second);
  expect(await stepsBack(page, MOVEMENTS)).toEqual(BEHIND);
  expect(await placeOf(page, SETUP)).toEqual(first);

  await page.keyboard.press('Escape');
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  expect(await placeOf(page, MOVEMENTS)).toEqual(second);
  await expect.poll(() => stepsBack(page, MOVEMENTS)).toEqual(IN_FRONT);
  expect(await stepsBack(page, SETUP)).toEqual(BEHIND);
});

test('details stack over Setup and Benchmarks, Progressions covers a sheet that stays in place', async ({
  page
}) => {
  await page.setViewportSize({ width: 393, height: 740 });
  await loaded(page);
  for (const [modal, open] of [
    ['#setupSheet', openSetup],
    ['#benchmarksModal', MODALS.benchmarks.open]
  ]) {
    await open(page);
    const alone = await placeOf(page, `${modal} > .surface`);
    await callUI(page, 'openMovementDemoModal', 'pushups');
    const upper = await placeOf(page, DETAILS);
    const lower = await placeOf(page, `${modal} > .surface`);
    expect(upper.y - lower.y, modal).toBeCloseTo(10, 0);
    expect(alone.width - lower.width, modal).toBeCloseTo(32, 0);
    // From there on to the progressions: details make room, and the sheet comes forward.
    await page.locator('#demoToAllProgressionsBtn').click();
    await expect(page.locator('#scaleModal')).toBeVisible();
    await expect(page.locator('#movementDemoModal')).toBeHidden();
    expect(await placeOf(page, `${modal} > .surface`), modal).toEqual(alone);
    expect(await stepsBack(page, `${modal} > .surface`)).toEqual(IN_FRONT);
    // Details over Progressions are a single sheet, and dim it.
    await page.locator('[data-graph-node]').first().click();
    expect((await placeOf(page, DETAILS)).y).toBeLessThanOrEqual(upper.y - 10 + 0.5);
    await expect(page.locator('#movementDemoModal')).not.toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)'
    );
    for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
    await expectPageIsFree(page);
  }
});

test('the lower sheet stays in the right place when the screen changes', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 740 });
  await loaded(page);
  await page.evaluate(() => window.scrollTo(0, 60));
  await MODALS.advanced.open(page);
  await placeOf(page, MOVEMENTS);
  // Turned, turned back, and with the browser's toolbar gone.
  for (const size of [
    { width: 740, height: 393 },
    { width: 393, height: 740 },
    { width: 393, height: 660 }
  ]) {
    await page.setViewportSize(size);
    // At once, without moving there.
    const [upper, lower] = await page.evaluate(
      (cards) =>
        new Promise((resolve) => {
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              resolve(
                cards.map((card) => {
                  const { x, y, width } = document.querySelector(card).getBoundingClientRect();
                  return { x, y, width };
                })
              )
            )
          );
        }),
      [MOVEMENTS, SETUP]
    );
    expect(upper.y - lower.y).toBeCloseTo(10, 0);
    expect(lower.x - upper.x).toBeCloseTo(16, 0);
    expect(upper.width - lower.width).toBeCloseTo(32, 0);
  }
});

test('in the dark an upper sheet is a shade lighter', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize(PHONE);
  await loaded(page);
  await openSetup(page);
  await expect(page.locator(SETUP)).toHaveCSS('background-color', 'rgb(20, 20, 22)');
  await page.locator('#openAdvancedModalBtn').click();
  await expect(page.locator(MOVEMENTS)).toHaveCSS('background-color', 'rgb(28, 28, 30)');
  await expect(page.locator('#closeAdvancedModalBtn')).toHaveCSS(
    'background-color',
    'rgb(58, 58, 60)'
  );
  await expect(page.locator(SETUP)).toHaveCSS('background-color', 'rgb(20, 20, 22)');
});

test('two quick Escapes: the upper sheet goes out over the lower one', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await MODALS.advanced.open(page);
  const { y } = await placeOf(page, MOVEMENTS);
  const onTop = await page.evaluate((height) => {
    const pressEscape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    pressEscape();
    pressEscape();
    // What moves out takes no taps, so make both take them for a moment.
    const leaving = [...document.querySelectorAll('dialog[popover]')];
    for (const dialog of leaving) dialog.inert = false;
    const hit = document.elementFromPoint(100, height + 40).closest('dialog').id;
    for (const dialog of leaving) dialog.inert = true;
    return { hit, leaving: leaving.length };
  }, y);
  expect(onTop).toEqual({ hit: 'advancedModal', leaving: 2 });
  await expectPageIsFree(page);
  await expect(page.locator('#openSetupBtn')).toBeFocused();
});

test.describe('with a finger, in Safari', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });

  test('the area behind the status bar keeps its color while sheets stack', async ({ page }) => {
    await loaded(page);
    const top = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('dialog[open]')].map((dialog) => {
          const edge = dialog.querySelector(':scope > .page-edge');
          return getComputedStyle(edge).backgroundColor;
        })
      );
    await openSetup(page);
    const [single] = await top();
    await page.locator('#openAdvancedModalBtn').tap();
    expect(await top()).toEqual([single, single]);
    await openDetails(page);
    expect(await top()).toEqual([single, single, single]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    expect(await top()).toEqual([single]);
  });
});

// --- Movements beside Setup on a wide screen ---

const panel = (page) => page.locator('#advancedModal');
const movementsRow = (page) => page.locator('#openAdvancedModalBtn');
const openPanel = async (page) => {
  await openSetup(page);
  await movementsRow(page).click();
  await atRest(page.locator(MOVEMENTS));
};
const isBehindInert = (page) =>
  page.evaluate(() =>
    ['.page-content', '#appHeader'].map((selector) => document.querySelector(selector).inert)
  );
const topmostAt = (page, x, y) =>
  page.evaluate(
    (point) =>
      document.elementFromPoint(...point)?.closest('#setupColumn, dialog, #appHeader, main')?.id,
    [x, y]
  );

for (const size of [{ width: 1440, height: 900 }, WIDE, { width: 1024, height: 768 }]) {
  test(`at ${size.width}px Movements lies beside Setup, over the page and the top buttons`, async ({
    page
  }) => {
    await page.setViewportSize(size);
    await loaded(page);
    await expect(movementsRow(page)).toHaveAttribute('aria-expanded', 'false');
    await openPanel(page);
    const room = await panel(page).boundingBox(); // without the scroll bar
    const width = Math.min(752, room.width - 72);
    expect(await page.locator(MOVEMENTS).boundingBox()).toEqual({
      ...{ x: 340, y: 0, width, height: size.height }
    });
    await expect(page.locator(MOVEMENTS)).toHaveCSS('border-radius', '0px');
    expect(await panel(page).evaluate((el) => el.open && !el.matches(':modal, [popover]'))).toBe(
      true
    );
    await expect(panel(page)).toBeFocused();
    await expect(movementsRow(page)).toHaveAttribute('aria-expanded', 'true');
    expect(await isBehindInert(page)).toEqual([true, true]);
    expect(await topmostAt(page, 339, 300)).toBe('setupColumn');
    expect(await topmostAt(page, size.width - 40, 30)).toBe('advancedModal'); // the top buttons
    // The cards fill the width in columns of at least 9.5rem.
    const cards = await page.locator('#movementAnimatedGrid').evaluate((grid) => {
      const { gridTemplateColumns } = getComputedStyle(grid);
      return gridTemplateColumns.split(' ').map(parseFloat);
    });
    expect(cards.length).toBe(width === 752 ? 4 : 3);
    expect(Math.min(...cards)).toBeGreaterThanOrEqual(152);
    // It is no sheet: its header does not drag it.
    const title = await page.locator('#advancedModalTitle').boundingBox();
    await page.mouse.move(title.x + 5, title.y + 5);
    await page.mouse.down();
    await page.mouse.move(title.x + 5, title.y + 300, { steps: 5 });
    await page.mouse.up();
    expect((await page.locator(MOVEMENTS).boundingBox()).y).toBe(0);
  });
}

test('the panel slides out from under Setup and back, and the page can be used at once', async ({
  page
}) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  const midway = () =>
    page.locator(MOVEMENTS).evaluate((card) => {
      const [motion] = card.getAnimations();
      motion.pause();
      const { duration } = motion.effect.getTiming();
      const places = [0, duration / 4, duration - 1].map((time) => {
        motion.currentTime = time;
        return Math.round(card.getBoundingClientRect().left);
      });
      const { left } = document.getElementById('advancedModal').getBoundingClientRect();
      motion.play();
      return { places, duration, left };
    });
  await openSetup(page);
  await movementsRow(page).click();
  const opening = await midway();
  expect(opening.duration).toBe(400);
  expect(opening.places[0]).toBe(Math.round(340 - 1.04 * 752));
  expect(opening.places[1]).toBeGreaterThan(opening.places[0]);
  expect(opening.places[2]).toBe(340);
  await atRest(page.locator(MOVEMENTS));

  await page.keyboard.press('Escape');
  expect(await isBehindInert(page)).toEqual([false, false]);
  await expect(movementsRow(page)).toHaveAttribute('aria-expanded', 'false');
  // It stays under the column on its way.
  expect(await panel(page).evaluate((el) => el.matches(':popover-open'))).toBe(false);
  // On its way out it can come back, from where it is.
  await movementsRow(page).click();
  await atRest(page.locator(MOVEMENTS));
  await page.waitForTimeout(450);
  expect((await page.locator(MOVEMENTS).boundingBox()).x).toBe(340);
  expect(await isBehindInert(page)).toEqual([true, true]);
  expect(await page.locator('#movementAnimatedGrid canvas').count()).toBeGreaterThan(10);
});

test('its button, Escape, the dimmed page and its row close the panel', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  for (const close of [
    () => page.locator('#closeAdvancedModalBtn').click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(WIDE.width - 60, 300),
    () => movementsRow(page).click()
  ]) {
    await openPanel(page);
    await setupChoice(page, 'gear', 'full').focus();
    await close();
    await expect(panel(page)).toBeHidden();
    await expect(movementsRow(page)).toBeFocused();
    await expect(movementsRow(page)).toHaveAttribute('aria-expanded', 'false');
    await expectPageIsFree(page);
    await expect(page.locator('#movementAnimatedGrid canvas')).toHaveCount(0);
  }
});

const equipment = (page) => page.locator('#equipmentModal');
const equipmentRow = (page) => page.locator('[data-setup-row="equipment"]');

test('Equipment lies beside Setup too, with an icon for each piece of gear', async ({ page }) => {
  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await loaded(page);
    await openSetup(page);
    await expect(equipmentRow(page)).toHaveAttribute('aria-expanded', 'false');
    await equipmentRow(page).click();
    await atRest(page.locator('#equipmentModalCard'));
    expect(await page.locator('#equipmentModalCard').boundingBox()).toEqual({
      ...{ x: 340, y: 0, width: 480, height: 800 }
    });
    await expect(equipmentRow(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(equipment(page)).toBeFocused();
    expect(await isBehindInert(page)).toEqual([true, true]);
    // Icons and switches in line, and every name on one line.
    const rows = await page.locator('.gear-row').evaluateAll((all) =>
      all.map((row) => {
        const [icon, name, control] = ['.gear-icon', '.gear-name', '.segmented'].map((selector) =>
          row.querySelector(selector).getBoundingClientRect()
        );
        return [icon.left, icon.width, name.left, name.height, control.left].map(Math.round);
      })
    );
    expect(rows).toHaveLength(15);
    expect(new Set(rows.map(String)).size).toBe(1);
    await expect(setupChoice(page, 'equipment-kettlebell', 'optional')).toHaveText('Optional');
    // The last one can be scrolled clear of Roll.
    await page.locator('#equipmentModalBody').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const last = await page.locator('.gear-row').last().boundingBox();
    expect(last.y + last.height).toBeLessThan((await rollBtn(page).boundingBox()).y);
  }
});

test('its button, Escape, the dimmed page and its row close Equipment', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openSetup(page);
  for (const close of [
    () => page.locator('#closeEquipmentModalBtn').click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(WIDE.width - 60, 300),
    () => equipmentRow(page).click()
  ]) {
    await equipmentRow(page).click();
    await atRest(page.locator('#equipmentModalCard'));
    await close();
    await expect(equipment(page)).toBeHidden();
    await expect(equipmentRow(page)).toBeFocused();
    await expect(equipmentRow(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#setupColumn')).toBeVisible();
    await expectPageIsFree(page);
  }
});

test("Equipment and Movements take each other's place", async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openPanel(page);
  await setupChoice(page, 'gear', 'bodyweight').click();
  const cards = page.locator('#movementAnimatedGrid [data-mov-card]');
  await expect(cards.filter({ hasText: 'Kettlebell' })).toHaveCount(0);
  await equipmentRow(page).click();
  await expect(panel(page)).toBeHidden();
  await atRest(page.locator('#equipmentModalCard'));
  await expect(movementsRow(page)).toHaveAttribute('aria-expanded', 'false');
  expect(await isBehindInert(page)).toEqual([true, true]);
  await setupChoice(page, 'equipment-kettlebell', 'available').click();
  await expect(equipmentRow(page).locator('.setup-value')).toHaveText('1 on');

  await movementsRow(page).click();
  await expect(equipment(page)).toBeHidden();
  await atRest(page.locator(MOVEMENTS));
  await expect(equipmentRow(page)).toHaveAttribute('aria-expanded', 'false');
  expect(await cards.filter({ hasText: 'Kettlebell' }).count()).toBeGreaterThan(3);
  await page.keyboard.press('Escape');
  await expectPageIsFree(page);
});

test('Tab goes from Setup to Roll, into the panel and back, never to the page behind', async ({
  page
}) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openPanel(page);
  const press = async (key, count) => {
    const reached = new Set();
    for (let i = 0; i < count; i++) {
      await page.keyboard.press(key);
      reached.add(
        await page.evaluate(() => {
          const el = document.activeElement;
          if (el === document.body) return 'browser';
          return el.closest('#setupColumn, #bottomBar, dialog, body').id;
        })
      );
    }
    return [...reached];
  };
  await page.locator('#resetPrefsBtn').focus();
  expect(await press('Tab', 3)).toEqual(['bottomBar', 'advancedModal']);
  expect(await press('Shift+Tab', 4)).toEqual(['advancedModal', 'bottomBar', 'setupColumn']);
  const buttons = await page.locator('#advancedModal :is(button, input):visible').count();
  const all = await press('Tab', buttons + 25);
  expect(all).toContain('setupColumn');
  const inReach = ['setupColumn', 'bottomBar', 'advancedModal', 'browser'];
  expect(all.filter((id) => !inReach.includes(id))).toEqual([]);
});

test('Escape closes a menu in Setup, then details, then the panel', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openPanel(page);
  await openDetails(page);
  await expect(page.locator('#movementDemoModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  await expect(panel(page)).toBeVisible();
  expect(await isBehindInert(page)).toEqual([true, true]);
  await page.locator('[data-setup-row="format"]').click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
});

test('only Setup and the panel scroll while it is open', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await loaded(page);
  await page.evaluate(() => window.scrollTo(0, 50));
  const wheel = async (x, y) => {
    await page.mouse.move(x, y);
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 200);
    await page.waitForTimeout(150);
  };
  // Never moved, not even for a moment.
  await page.evaluate(() => {
    window.moves = 0;
    window.addEventListener('scroll', () => (window.moves += 1));
  });
  await openPanel(page);
  await wheel(1240, 300); // the dimmed page
  await wheel(100, 30); // the header of Setup
  await wheel(810, 380); // Roll
  await wheel(100, 200); // the settings, past their end
  await wheel(600, 300); // the cards
  await page.locator('#rerollWodBtn').focus();
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(150);
  expect(await scrollY(page)).toBe(50);
  const at = (selector) => page.locator(selector).evaluate((el) => el.scrollTop);
  expect(await at('[data-setup-page="root"] .setup-scroll')).toBeGreaterThan(50);
  expect(await at('#advancedModalBody')).toBeGreaterThan(500);
  await page.keyboard.press('Escape');
  await wheel(1240, 300);
  expect(await scrollY(page)).toBeGreaterThan(50);
});

test('a setting changed in Setup shows at once in the panel, which keeps its place', async ({
  page
}) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openPanel(page);
  const body = page.locator('#advancedModalBody');
  const cards = page.locator('#movementAnimatedGrid [data-mov-card]');
  const isOn = (id) => page.locator(`[data-mov-toggle="${id}"]`).isChecked();
  await body.evaluate((el) => {
    el.scrollTop = 300;
  });
  const count = () => cards.count();
  const place = () => body.evaluate((el) => el.scrollTop);
  const minimal = await count();
  await setupChoice(page, 'gear', 'full').click();
  const full = await count();
  expect(full).toBeGreaterThan(minimal);
  expect(await place()).toBe(300);
  await setupChoice(page, 'gear', 'bodyweight').click();
  expect(await count()).toBeLessThan(minimal);
  expect(await place()).toBe(300);

  expect(await isOn('hspu')).toBe(false);
  await page.locator('#toggleHardSwitch').click();
  expect(await isOn('hspu')).toBe(true);
  expect(await place()).toBe(300);
  await setupChoice(page, 'duration', 'long').click();
  await expect(panel(page)).toBeVisible();
  expect(await place()).toBe(300);

  // And the other way round.
  await page.locator('[data-mov-card="pushups"]').click();
  await expect(page.locator('#openAdvancedModalBtn .setup-value')).toHaveText(/changed/);
});

test('a setting changed while the panel moves out leaves its cards on it', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openPanel(page);
  const cards = await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    document.querySelector('[data-segmented="gear"] [data-value="full"]').click();
    return document.querySelectorAll('#movementAnimatedGrid canvas').length;
  });
  expect(cards).toBeGreaterThan(10);
  await expect(panel(page)).toBeHidden();
  await expect(page.locator('#movementAnimatedGrid canvas')).toHaveCount(0);
});

test('a message is seen over the panel', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 }); // it reaches over the column here
  await loaded(page);
  await openPanel(page);
  await callUI(page, 'showToast', 'A message that is long enough to reach over the edge of Setup');
  const toast = page.locator('#wodRollToast');
  await expect(toast).toHaveCSS('opacity', '1');
  const covered = await toast.evaluate((el) => {
    el.style.pointerEvents = 'auto'; // or it can't be found
    const { left, right, top, bottom } = el.firstElementChild.getBoundingClientRect();
    const y = (top + bottom) / 2;
    const points = [left + 8, 336, 344, right - 8];
    const found = points.map((x) => el.contains(document.elementFromPoint(x, y)));
    el.style.pointerEvents = '';
    return { found, reachesOver: left < 336 };
  });
  expect(covered).toEqual({ found: [true, true, true, true], reachesOver: true });
});

test('the timer question works over the panel, and a roll closes the panel', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await startTimer(page);
  await openPanel(page);
  const question = page.locator('#timerResetDialog');
  const minimal = await page.locator('#movementAnimatedGrid [data-mov-card]').count();
  await setupChoice(page, 'gear', 'full').click();
  await expect(question).toBeVisible();
  await page.keyboard.press('Escape'); // keeps the timer, and the panel
  await expect(question).toBeHidden();
  await expect(panel(page)).toBeVisible();
  await expect(page.locator('#movementAnimatedGrid [data-mov-card]')).toHaveCount(minimal);
  await expect(setupChoice(page, 'gear', 'minimal')).toBeFocused(); // the one that stays
  await setupChoice(page, 'gear', 'full').click();
  await page.locator('#timerResetConfirmBtn').click();
  await expect(question).toBeHidden();
  await expect(panel(page)).toBeVisible();
  expect(await isBehindInert(page)).toEqual([true, true]);

  const before = await readWorkout(page);
  await rollBtn(page).click();
  await expect(panel(page)).toBeHidden();
  expect(await readWorkout(page)).not.toEqual(before);
  await expect(rollBtn(page)).toBeFocused();
  await expect(movementsRow(page)).toHaveAttribute('aria-expanded', 'false');
  await expectPageIsFree(page);

  await openPanel(page);
  await page.locator('#resetPrefsBtn').click();
  await expect(panel(page)).toBeHidden();
  await expectPageIsFree(page);
});

// --- Movements across 1024px ---

test('from a phone to a wide screen Movements becomes the panel, with what is over it', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await openSetup(page);
  await setupChoice(page, 'gear', 'full').click(); // enough movements to scroll in both
  await movementsRow(page).click();
  await placeOf(page, MOVEMENTS);
  const body = page.locator('#advancedModalBody');
  await body.evaluate((el) => {
    el.scrollTop = 400;
  });
  await page.locator('[data-demo-mov="pushups"]').focus();
  await page.setViewportSize(WIDE);
  await expect(page.locator('#setupColumn #setupPanel')).toBeVisible();
  // At once: nothing moves.
  expect(await page.locator(MOVEMENTS).boundingBox()).toEqual({
    ...{ x: 340, y: 0, width: 752, height: WIDE.height }
  });
  await expect(sheet(page)).toBeHidden();
  // Less by the height that the filters above the cards no longer need, which depends on
  // the font. From its beginning the list would be at 0.
  expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(200);
  await expect(page.locator('[data-demo-mov="pushups"]')).toBeFocused();
  expect(await panel(page).evaluate((el) => el.matches(':modal'))).toBe(false);
  expect(await isBehindInert(page)).toEqual([true, true]);
  await expect(movementsRow(page)).toHaveAttribute('aria-expanded', 'true');
  await setupChoice(page, 'gear', 'minimal').click(); // Setup can be used
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(movementsRow(page)).toBeFocused();
  await expectPageIsFree(page);

  // With details open over it.
  await page.setViewportSize(PHONE);
  await MODALS.advanced.open(page);
  await openDetails(page);
  await placeOf(page, DETAILS);
  await page.locator('#demoToAllProgressionsBtn').focus();
  await page.setViewportSize(WIDE);
  await expect(page.locator('#movementDemoModal')).toBeVisible();
  expect(await topmostAt(page, 640, 400)).toBe('movementDemoModal');
  await expect(page.locator('#demoToAllProgressionsBtn')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  await expect(panel(page)).toBeVisible();
  await expect(page.locator('#advancedModal [data-demo-mov]').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expectPageIsFree(page);
});

test('from a wide screen to a phone Movements becomes a single sheet that leads to the page', async ({
  page
}) => {
  await page.setViewportSize({ ...WIDE, height: 600 });
  await loaded(page);
  await page.evaluate(() => window.scrollTo(0, 80));
  await openPanel(page);
  await page.locator('#advancedModalBody').evaluate((el) => {
    el.scrollTop = 200;
  });
  await openDetails(page);
  await atRest(page.locator(DETAILS));
  await page.locator('#demoToAllProgressionsBtn').focus();
  await page.setViewportSize({ width: 393, height: 740 });
  // Details over Movements, as if they had been opened here.
  const [upper, lower] = await page.evaluate(
    (cards) => cards.map((card) => document.querySelector(card).getBoundingClientRect().toJSON()),
    [DETAILS, MOVEMENTS]
  );
  expect(upper.y - lower.y).toBeCloseTo(10, 0);
  expect(upper.width - lower.width).toBeCloseTo(32, 0);
  await expect(page.locator('#demoToAllProgressionsBtn')).toBeFocused();
  expect(await topmostAt(page, 200, 400)).toBe('movementDemoModal');
  await expect(sheet(page)).toBeHidden();
  expect(await isBehindInert(page)).toEqual([false, false]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  await expect(page.locator('#advancedModal [data-demo-mov]').first()).toBeFocused();
  expect(
    await page.locator('#advancedModalBody').evaluate((el) => el.scrollTop)
  ).toBeGreaterThanOrEqual(200);

  const alone = await placeOf(page, MOVEMENTS);
  expect(alone).toEqual({ x: 0, y: 37, width: 393, height: 703 });
  await expect(panel(page)).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await panel(page).evaluate((el) => el.matches(':modal'))).toBe(true);
  await expect(movementsRow(page)).not.toHaveAttribute('aria-expanded', /./);
  await page.keyboard.press('Escape');
  await expect(page.locator('#openSetupBtn')).toBeFocused();
  await expectPageIsFree(page);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => scrollY(page)).toBeGreaterThan(80);
});

test('Movements stays in the window when the page is too short there to stay scrolled', async ({
  page
}) => {
  await page.setViewportSize({ width: 393, height: 500 });
  await loaded(page);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const scrolled = await scrollY(page);
  await MODALS.advanced.open(page);
  await placeOf(page, MOVEMENTS);
  for (const size of [
    { width: 1280, height: 900 },
    { width: 900, height: 1000 },
    { width: 393, height: 500 }
  ]) {
    await page.setViewportSize(size);
    // A sheet is part of the page and keeps it long enough, the panel does not.
    if (size.width >= 1024) await expect.poll(() => scrollY(page)).toBeLessThan(scrolled);
    const { y } = await placeOf(page, MOVEMENTS);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThan(100);
  }
});

test('the window crosses 1024px while Movements or Setup still moves', async ({ page }) => {
  await loaded(page);
  for (const [from, to] of [
    [PHONE, WIDE],
    [WIDE, PHONE]
  ]) {
    for (const state of ['opening', 'closing']) {
      await page.setViewportSize(from);
      await MODALS.advanced.open(page);
      if (state === 'closing') {
        await placeOf(page, MOVEMENTS);
        await page.keyboard.press('Escape');
      }
      await page.setViewportSize(to);
      if (state === 'opening') {
        const { x, width } = await page.locator(MOVEMENTS).boundingBox();
        expect([x, width]).toEqual(to === WIDE ? [340, 752] : [0, PHONE.width]);
        await page.keyboard.press('Escape');
      }
      await expectPageIsFree(page);
      await expect(page.locator('#movementAnimatedGrid canvas')).toHaveCount(0);
    }
  }
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('sheets stack and the panel opens at once', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await loaded(page);
    await page.locator('#openSetupBtn').click();
    // Right after the tap, and in each frame after it.
    const places = await page.evaluate(async () => {
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      document.getElementById('openAdvancedModalBtn').click();
      const seen = [];
      for (let frame = 0; frame < 6; frame++) {
        const [upper, lower] = [box('advancedModalCard'), box('setupSheetCard')];
        seen.push([Math.round(upper.top - lower.top), Math.round(upper.width - lower.width)]);
        await new Promise(requestAnimationFrame);
      }
      return seen;
    });
    expect(places).toEqual(Array(6).fill([10, 32]));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden({ timeout: 150 });

    await page.setViewportSize(WIDE);
    await openSetup(page);
    await movementsRow(page).click();
    expect((await page.locator(MOVEMENTS).boundingBox()).x).toBe(340);
    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden({ timeout: 150 });
  });
});

// --- What the strips, a message and the focus ring do ---

/** The color of the strip at the top edge that `dialog` asks for. */
const edge = (page, dialog) =>
  page.locator(dialog).evaluate((el) => el.style.getPropertyValue('--edge-top'));

const QUESTION = '#timerResetDialog';

test('crossing 1024px with a question over Benchmarks leaves the strip as it was', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await startTimer(page);
  await MODALS.benchmarks.open(page);
  const alone = await edge(page, '#benchmarksModal');
  await page.locator('[data-load-benchmark]').first().click();
  await expect(page.locator(QUESTION)).toBeVisible();
  const asked = await edge(page, QUESTION);
  for (const size of [WIDE, PHONE, WIDE, PHONE]) {
    await page.setViewportSize(size);
    await expect(page.locator('#openSetupBtn')).toHaveCSS(
      'display',
      size === PHONE ? 'flex' : 'none'
    );
    expect(await edge(page, '#benchmarksModal')).toEqual(alone);
    expect(await edge(page, QUESTION)).toEqual(asked);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator(QUESTION)).toBeHidden();
  expect(await edge(page, '#benchmarksModal')).toEqual(alone);
});

test('the panel gets the strip of a single sheet, whatever is open over it', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await startTimer(page);
  await MODALS.benchmarks.open(page);
  const single = await edge(page, '#benchmarksModal');
  await page.locator('[data-load-benchmark]').first().click();
  await expect(page.locator(QUESTION)).toBeVisible();
  const asked = await edge(page, QUESTION);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  for (const [upper, open, colors] of [
    [QUESTION, () => setupChoice(page, 'gear', 'full').click(), asked],
    ['#scaleModal', () => callUI(page, 'openScaleModal'), 'var(--page)']
  ]) {
    await page.setViewportSize(WIDE);
    await openPanel(page);
    await open();
    await expect(page.locator(upper)).toBeVisible();
    for (const size of [PHONE, WIDE, PHONE]) {
      await page.setViewportSize(size);
      await expect(page.locator('#openSetupBtn')).toHaveCSS(
        'display',
        size === PHONE ? 'flex' : 'none'
      );
      if (size === PHONE) expect(await edge(page, '#advancedModal'), upper).toEqual(single);
      if (size === PHONE) expect(await edge(page, upper), upper).toEqual(colors);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator(upper)).toBeHidden();
    expect(await edge(page, '#advancedModal'), upper).toEqual(single);
    await page.keyboard.press('Escape');
    await expectPageIsFree(page);
  }
});

test('a message over the panel is still on top when the panel becomes a sheet', async ({
  page
}) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await openPanel(page);
  await callUI(page, 'showToast', 'Saved.');
  const toast = page.locator('#wodRollToast');
  const isOnTop = () =>
    toast.evaluate((el) => {
      el.style.pointerEvents = 'auto'; // or it can't be found
      const { left, width, top, height } = el.getBoundingClientRect();
      const found = el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      el.style.pointerEvents = '';
      return found;
    });
  for (const size of [PHONE, WIDE, PHONE]) {
    await page.setViewportSize(size);
    await expect.poll(isOnTop).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  expect(await toast.evaluate((el) => el.parentElement === document.body)).toBe(true);
});

test.describe('the row of Movements gets the focus back', () => {
  const ring = (page) =>
    movementsRow(page).evaluate((el) => [
      el === document.activeElement,
      el.matches(':focus-visible')
    ]);
  const pressEnter = async (page, selector) => {
    await page.locator(selector).focus();
    await page.keyboard.press('Enter');
  };
  const dragAway = async (page) => {
    const { x, y } = await page.locator('#advancedModalTitle').boundingBox();
    await page.mouse.move(x + 5, y + 5);
    await page.mouse.down();
    await page.mouse.move(x + 5, y + 500, { steps: 5 });
    await page.mouse.up();
  };

  test('without a ring after the mouse, with one after the keyboard', async ({ page }) => {
    for (const size of [PHONE, WIDE]) {
      await page.setViewportSize(size);
      await loaded(page);
      await openSetup(page);
      // Opened by the keyboard: the sheet has the focus as the keyboard gives it, and what
      // gets it next would show the ring as well. In Safari every sheet has it that way.
      for (const [open, close, isShown] of [
        ['mouse', () => page.locator('#closeAdvancedModalBtn').click(), false],
        ['keyboard', () => page.locator('#closeAdvancedModalBtn').click(), false],
        ['keyboard', () => (size === PHONE ? dragAway(page) : page.mouse.click(1240, 400)), false],
        ['mouse', () => page.keyboard.press('Escape'), true],
        ['mouse', () => pressEnter(page, '#closeAdvancedModalBtn'), true]
      ]) {
        if (open === 'mouse') await movementsRow(page).click();
        else await pressEnter(page, '#openAdvancedModalBtn');
        await atRest(page.locator(MOVEMENTS));
        await close();
        await expect(panel(page)).toBeHidden();
        expect(await ring(page), `${size.width} ${open} ${close}`).toEqual([true, isShown]);
      }
    }
  });

  test.describe('with a finger', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: PHONE });

    test('without a ring', async ({ page }) => {
      await loaded(page);
      await page.locator('#openSetupBtn').tap();
      await movementsRow(page).tap();
      await atRest(page.locator(MOVEMENTS));
      await page.locator('#closeAdvancedModalBtn').tap();
      await expect(panel(page)).toBeHidden();
      expect(await ring(page)).toEqual([true, false]);
    });
  });
});

test('the buttons of a row are on one line at its end, clear of the words', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await showWorkout(page, 'EMOM');
  // One row with all three buttons and the minute.
  await page.evaluate(
    async (pullups) => {
      const { AppState, UI, WorkoutGenerator } = await new Promise((onInit) => {
        globalThis.WodrollExtensions.register({ id: 'questions-test', onInit });
      });
      const wod = AppState.currentWod;
      wod.items[0].movement = pullups;
      WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
      UI.displayWod(wod, { animate: false });
    },
    MOVEMENTS_DB.find((m) => m.id === 'pullups')
  );
  const row = page
    .locator('.wod-row', { has: page.locator('[data-ask="scale"]') })
    .filter({ has: page.locator('[data-ask="gear"]') })
    .first();
  await expect(row).toBeVisible();
  const index = await row.getAttribute('data-wod-row-index');
  await page.evaluate(async (idx) => {
    const { AppState, UI } = await new Promise((onInit) => {
      globalThis.WodrollExtensions.register({ id: 'undo-test', onInit });
    });
    // To the same movement: it keeps its questions.
    const { movement } = AppState.currentWod.items[idx];
    UI.openMovementDemoModal(movement.id, { wodRowIndex: idx });
    UI.applyLadderMovementToWod(movement.id);
  }, Number(index));
  await expect(page.locator(`[data-undo-swap="${index}"]`)).toBeVisible();

  for (const [width, isBeside] of [
    [320, false],
    [375, false],
    [402, false],
    [1280, true]
  ]) {
    await page.setViewportSize({ width, height: 800 });
    const found = await page.locator(`[data-wod-row-index="${index}"]`).evaluate((el) => {
      const rectOf = (selector) => el.querySelector(selector).getBoundingClientRect();
      const style = getComputedStyle(el);
      const { left, right } = el.getBoundingClientRect();
      const asks = [...el.querySelectorAll('.wod-ask')].map((ask) => ask.getBoundingClientRect());
      const [text, figure, minute] = ['.wod-row-text', '.wod-figure', '.wod-minute'].map(rectOf);
      return {
        lines: new Set(asks.map(({ top }) => Math.round(top))).size,
        isInside:
          asks[0].left >= left + Number.parseFloat(style.paddingLeft) &&
          asks.at(-1).right <= right - Number.parseFloat(style.paddingRight) + 0.5,
        isBeside: asks[0].top < text.bottom && asks[0].left >= text.right,
        isBelow: asks[0].top >= text.bottom - 1 && asks[0].left >= minute.right,
        minuteIsUnderFigure: minute.top >= figure.bottom && minute.left === figure.left
      };
    });
    expect(found, `${width}px`).toEqual({
      lines: 1,
      isInside: true,
      isBeside,
      isBelow: !isBeside,
      minuteIsUnderFigure: true
    });
  }
});

test('the focus ring of an intensity option is not cut off', async ({ page }) => {
  await gotoApp(page);
  const cut = await page.locator('#wodIntensityPanel').evaluate((panel) => {
    return [...panel.querySelectorAll('.wod-intensity-choice-btn')].flatMap((button) => {
      button.focus({ focusVisible: true });
      // Measured after the focus, which can scroll.
      const clip = panel.firstElementChild.getBoundingClientRect();
      const { outlineWidth, outlineOffset } = getComputedStyle(button);
      const ring = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset);
      const rect = button.getBoundingClientRect();
      const out = Math.max(
        clip.left - (rect.left - ring),
        clip.top - (rect.top - ring),
        rect.right + ring - clip.right,
        rect.bottom + ring - clip.bottom
      );
      return out > 0.5 ? [`${button.textContent.trim()}: ${out}px`] : [];
    });
  });
  expect(cut).toEqual([]);
});

test.describe('a workout of one movement', () => {
  test.use({ seed: DEFAULT_SEED });

  test('opening and closing Setup leaves its page where it was', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await loaded(page);
    await expect(page.locator('#wodCardBody [data-wod-row-index]')).toHaveCount(1);
    // A window so low that the page scrolls a little. First lower than the page, to measure it.
    await page.setViewportSize({ width: PHONE.width, height: 300 });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: PHONE.width, height: height - 40 });
    await page.evaluate(() => window.scrollTo(0, 30));
    expect(await scrollY(page)).toBe(30);
    await openSetup(page);
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    expect(await scrollY(page)).toBe(30);
  });
});

// iPhones that stop at iOS 15, the app's deployment target, drop every block with a range
// query (`width >= 640px`), which the build writes unless vite.config.js says otherwise.
test('the built CSS has no range media queries', async ({ page, request }) => {
  await gotoApp(page);
  const sheets = await page.evaluate(() =>
    [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.href)
  );
  expect(sheets.length).toBeGreaterThan(0);
  for (const href of sheets) {
    const css = await (await request.get(href)).text();
    expect(css.match(/@media[^{]*[<>][^{]*/g)).toBeNull();
  }
});
