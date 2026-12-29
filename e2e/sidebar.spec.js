// Setup as a sidebar on a wide screen: it opens on demand and pushes the workout aside. Also
// the logo above the workout and the one floating Roll there.
import {
  atRest,
  endTimer,
  expect,
  gotoApp,
  openQuestion,
  PHONE,
  rollBtn,
  showWorkout,
  startTimer,
  test,
  WIDE
} from './fixtures/test.js';

test.use({ viewport: WIDE });

const sidebar = (page) => page.locator('#setupColumn');
const show = (page) => page.locator('#showSetupBtn');
const box = (page, selector) => page.locator(selector).boundingBox();
const middle = ({ x, width }) => x + width / 2;

async function openSidebar(page) {
  await show(page).click();
  await atRest(sidebar(page));
  await atRest(page.locator('#wodPrimaryColumn'));
}

/** The width the page has for the workout, without the scroll bar. */
const pageWidth = (page) => page.evaluate(() => document.body.getBoundingClientRect().width);

test('Setup is closed at first, and the workout is in the middle', async ({ page }) => {
  await gotoApp(page);
  await expect(sidebar(page)).toBeHidden();
  await expect(show(page)).toHaveText('Setup');
  const button = await box(page, '#showSetupBtn');
  expect(button.x).toBeLessThan(40);
  expect(button.height).toBeGreaterThanOrEqual(44);
  expect(middle(await box(page, '#wodCardContainer'))).toBeCloseTo((await pageWidth(page)) / 2, 0);
});

test('it pushes the workout aside and stays open after a roll', async ({ page }) => {
  await gotoApp(page);
  await openSidebar(page);
  await expect(show(page)).toBeHidden();
  const column = await box(page, '#setupColumn');
  expect([column.x, column.y, column.width, column.height]).toEqual([0, 0, 340, WIDE.height]);
  const centered = (340 + (await pageWidth(page))) / 2;
  expect(middle(await box(page, '#wodCardContainer'))).toBeCloseTo(centered, 0);
  expect(middle(await box(page, '#rerollWodBtn'))).toBeCloseTo(centered, 0);

  await page.locator('#setupPanel [data-segmented="duration"] [data-value="long"]').click();
  await expect(rollBtn(page)).toHaveText('Update');
  await rollBtn(page).click();
  await expect(rollBtn(page)).toHaveText('Roll');
  await expect(sidebar(page)).toBeVisible();
});

test('a reload keeps it open or closed, from the first frame', async ({ page }) => {
  await gotoApp(page);
  await openSidebar(page);
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('#appLoadingPlaceholder .setup-column')).toBeVisible();
  await expect(sidebar(page)).toBeVisible();
  await gotoApp(page);
  await page.locator('#hideSetupBtn').click();
  await gotoApp(page);
  await expect(sidebar(page)).toBeHidden();
});

test('its button and Escape close it, and the focus goes back', async ({ page }) => {
  await gotoApp(page);
  for (const close of [
    () => page.locator('#hideSetupBtn').click(),
    () => page.keyboard.press('Escape')
  ]) {
    await openSidebar(page);
    expect(await page.evaluate(() => Boolean(document.activeElement.closest('#setupColumn')))).toBe(
      true
    );
    await close();
    await expect(sidebar(page)).toBeHidden();
    await expect(show(page)).toBeFocused();
  }
  await page.keyboard.press('Escape'); // nothing is left to close
  await expect(show(page)).toBeFocused();
});

test('Escape in a menu or a question closes only that', async ({ page }) => {
  await gotoApp(page);
  await openSidebar(page);
  await page.locator('[data-setup-row="format"]').click();
  await expect(page.locator('[role="menu"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[role="menu"]')).toHaveCount(0);
  await expect(sidebar(page)).toBeVisible();

  await openQuestion(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('.wod-options:not([hidden]) .wod-option')).toHaveCount(0);
  await expect(sidebar(page)).toBeVisible();
});

test('closing it also closes Movements, and gives the page back', async ({ page }) => {
  await gotoApp(page);
  await openSidebar(page);
  await page.locator('#openAdvancedModalBtn').click();
  await atRest(page.locator('#advancedModalCard'));
  await page.keyboard.press('Escape'); // first Movements
  await expect(page.locator('#advancedModal')).toBeHidden();
  await expect(sidebar(page)).toBeVisible();

  await page.locator('#openAdvancedModalBtn').click();
  await atRest(page.locator('#advancedModalCard'));
  await page.locator('#hideSetupBtn').click();
  await expect(page.locator('#advancedModal')).toBeHidden();
  await expect(sidebar(page)).toBeHidden();
  await expect(page.locator('[inert]:not(.setup-page)')).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.mouse.move(640, 300);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test('a window that gets wide has it open when Setup or Movements was open', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await expect(show(page)).toBeHidden();
  await page.setViewportSize(WIDE);
  await expect(sidebar(page)).toBeHidden();

  await page.setViewportSize(PHONE);
  await page.locator('#openSetupBtn').click();
  await atRest(page.locator('#setupSheetCard'));
  await page.setViewportSize(WIDE);
  await expect(sidebar(page)).toBeVisible();
  await expect(page.locator('#setupColumn #setupPanel')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

// --- The logo and Roll ---

test('the logo is above the title, in line with it, and scrolls away', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 320 });
  await gotoApp(page);
  for (const isOpen of [false, true]) {
    if (isOpen) await openSidebar(page);
    const logo = page.locator('.wordmark:visible');
    await expect(logo).toHaveCount(1);
    const [at, title] = [await logo.boundingBox(), await box(page, '#wodTitle')];
    expect(at.x).toBeCloseTo(title.x, 0);
    expect(at.y + at.height).toBeLessThan(title.y);
    const buttons = await box(page, '#appHeader');
    expect(at.y).toBeGreaterThanOrEqual(buttons.y + buttons.height);

    await page.evaluate(() => window.scrollTo(0, 150));
    await expect(logo).not.toBeInViewport();
    expect(await box(page, '#appHeader')).toEqual(buttons);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
});

test('Roll is one button at the bottom, also over Movements', async ({ page }) => {
  await gotoApp(page);
  await expect(page.locator('.roll-button:visible')).toHaveCount(1);
  const roll = await box(page, '#rerollWodBtn');
  expect(roll.y + roll.height).toBeGreaterThan(WIDE.height - 40);
  expect(middle(roll)).toBeCloseTo((await pageWidth(page)) / 2, 0);
  await expect(page.locator('#openSetupBtn')).toBeHidden();
  await expect(page.locator('#wodTimeCapBadge')).toBeHidden();

  await openSidebar(page);
  await page.locator('#openAdvancedModalBtn').click();
  await atRest(page.locator('#advancedModalCard'));
  await expect(page.locator('.roll-button:visible')).toHaveCount(1);
  // The last card can be scrolled clear of it.
  await page.locator('#advancedModalBody').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  const last = await page.locator('#movementAnimatedGrid > *').last().boundingBox();
  expect(last.y + last.height).toBeLessThanOrEqual((await box(page, '#rerollWodBtn')).y);
  await page.locator('#rerollWodBtn').click(); // shows the new workout
  await expect(page.locator('#advancedModal')).toBeHidden();
});

const FOOTER_TEXTS = ['#appFooterAboutRow > span', '#appFooterAboutRow > a', '#appFooterAboutBtn'];

/** Scroll to the end of the page, and see where the footer's texts and Roll are there. */
async function endOfPage(page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const roll = await box(page, '#rerollWodBtn');
  const texts = await Promise.all(FOOTER_TEXTS.map((selector) => box(page, selector)));
  return { roll, texts };
}
const level = ({ y, height }) => y + height / 2;

test('Roll ends up on the line of the version, between its texts', async ({ page }) => {
  // A page that fits the window, and one that scrolls, with the least room beside Setup.
  for (const size of [WIDE, { width: 1024, height: 420 }]) {
    await page.setViewportSize(size);
    await gotoApp(page);
    if (size !== WIDE) await openSidebar(page);
    await page.locator('#toggleHardSwitch').evaluate((el) => el.click()); // the longer "Update"
    await expect(rollBtn(page)).toHaveText('Update');
    const { roll, texts } = await endOfPage(page);
    for (const text of texts) expect(level(text)).toBeCloseTo(level(roll), 0);
    const [version, github] = texts;
    expect(version.x + version.width).toBeLessThan(roll.x - 8);
    expect(github.x).toBeGreaterThan(roll.x + roll.width + 8);
    const notes = await box(page, '#wodCoachNotesBtn');
    expect(notes.y + notes.height).toBeLessThan(roll.y);
  }
});

test('Roll is below the version when the texts leave no room for it', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await gotoApp(page);
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await expect
    .poll(async () => {
      const { roll, texts } = await endOfPage(page);
      return texts.every((text) => text.y + text.height <= roll.y);
    })
    .toBe(true);
});

test('Roll is below the About text while that is open', async ({ page }) => {
  await gotoApp(page);
  const { roll, texts } = await endOfPage(page);
  await page.locator('#appFooterAboutBtn').click();
  const text = page.locator('#appFooterAboutPanel p');
  await expect
    .poll(async () => {
      const { y, height } = await text.boundingBox();
      return height > 20 && y + height <= roll.y;
    })
    .toBe(true);
  await page.locator('#appFooterAboutBtn').click();
  await expect(text).toBeHidden();
  expect((await endOfPage(page)).texts).toEqual(texts);
});

test('Movements has straight edges and fills the height', async ({ page }) => {
  await gotoApp(page);
  await openSidebar(page);
  await page.locator('#openAdvancedModalBtn').click();
  await atRest(page.locator('#advancedModalCard'));
  await expect(page.locator('#advancedModalCard')).toHaveCSS('border-radius', '0px');
  const card = await box(page, '#advancedModalCard');
  expect([card.x, card.y, card.height]).toEqual([340, 0, WIDE.height]);
});

test('Roll is away while the timer is open', async ({ page }) => {
  await gotoApp(page);
  await showWorkout(page, 'AMRAP');
  await openSidebar(page);
  await startTimer(page);
  await expect(page.locator('#rerollWodBtn')).toBeHidden();
  await endTimer(page);
  await expect(page.locator('#rerollWodBtn')).toBeVisible();

  await startTimer(page);
  await page.locator('#setupPanel [data-segmented="duration"] [data-value="long"]').click();
  await page.locator('#timerResetConfirmBtn').click();
  await expect(page.locator('#rerollWodBtn')).toBeVisible();
  await expect(page.locator('#rerollWodBtn')).toHaveText('Update');
});

test('with large text the buttons at the top stay clear of each other', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await gotoApp(page);
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const [setup, header] = [await box(page, '#showSetupBtn'), await box(page, '#appHeader')];
  expect(setup.x + setup.width).toBeLessThanOrEqual(header.x);
});
