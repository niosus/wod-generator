// The Setup panel: its menus, the equipment page and what its rows do. Its state
// and markup are covered in test/setup-panel.test.js and test/menu.test.js.
import {
  test,
  expect,
  gotoApp,
  pickFromMenu,
  setupChoice,
  rollBtn,
  openSetup,
  PHONE,
  WIDE
} from './fixtures/test.js';

const row = (page, name) => page.locator(`[data-setup-row="${name}"]`);
const value = (page, name) => row(page, name).locator('.setup-value');
const menu = (page) => page.getByRole('menu');

test.use({ viewport: PHONE });

test.beforeEach(async ({ page }) => {
  await gotoApp(page);
  await openSetup(page);
});

test('a menu opens at its row and stays inside the window', async ({ page }) => {
  for (const [viewport, opensUp] of [
    [PHONE, false],
    [{ width: 320, height: 568 }, true],
    [{ width: 1440, height: 900 }, false],
    [{ width: 1440, height: 480 }, true]
  ]) {
    await page.setViewportSize(viewport);
    await row(page, 'format').click();
    await expect(menu(page)).toHaveCSS('opacity', '1');
    const box = await menu(page).boundingBox();
    const anchor = await row(page, 'format').boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(8);
    expect(box.x).toBeGreaterThanOrEqual(8);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - 8);
    if (opensUp) expect(box.y + box.height).toBeLessThanOrEqual(anchor.y + 8);
    else expect(box.y).toBeGreaterThanOrEqual(anchor.y + anchor.height - 8);
    expect(Math.abs(box.x + box.width - anchor.x - anchor.width)).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
  }
});

test('a menu works with the keyboard and goes away on a tap elsewhere', async ({ page }) => {
  await row(page, 'format').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitemradio', { name: 'Any' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(value(page, 'format')).toHaveText('Tabata');
  await expect(row(page, 'format')).toBeFocused();

  // The tap that closes it also does what it was meant for.
  await row(page, 'mode').click();
  await setupChoice(page, 'duration', 'long').click();
  await expect(menu(page)).toHaveCount(0);
  await expect(setupChoice(page, 'duration', 'long')).toHaveAttribute('aria-checked', 'true');
  await expect(value(page, 'mode')).toHaveText('Mixed');

  await pickFromMenu(page, 'mode', 'benchmark');
  await expect(value(page, 'mode')).toHaveText('Benchmarks');
  await expect(page.locator('#setupPoolText')).toHaveText(/^\d+ benchmarks?$/);
});

for (const [place, viewport] of [
  ['the column', WIDE],
  ['the sheet', PHONE]
]) {
  test(`in ${place}, a press beside the options leaves the keyboard in the menu`, async ({
    page
  }) => {
    await page.setViewportSize(viewport);
    await row(page, 'format').click();
    await expect(menu(page)).toHaveCSS('opacity', '1');
    await menu(page).click({ position: { x: 90, y: 3 } });
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', { name: 'AMRAP' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
    await expect(row(page, 'format')).toBeFocused();
    await expect(page.locator('#setupPanel')).toBeVisible();
  });
}

for (const reducedMotion of ['no-preference', 'reduce']) {
  test.describe(`motion: ${reducedMotion}`, () => {
    test.use({ reducedMotion });

    test('the equipment page takes the focus, and only the page in view can be reached', async ({
      page
    }) => {
      const back = page.locator('#setupPanel').getByRole('button', { name: 'Setup', exact: true });
      await row(page, 'equipment').click();
      await expect(back).toBeFocused();
      // Back again before it has arrived.
      await page.keyboard.press('Enter');
      await expect(row(page, 'equipment')).toBeFocused();
      await expect(page.locator('[data-setup-page="equipment"]')).not.toBeInViewport();
      await expect(page.locator('[data-setup-page="root"]')).toHaveCSS('opacity', '1');

      await setupChoice(page, 'gear', 'bodyweight').focus();
      const reached = [];
      for (let i = 0; i < 14; i++) {
        reached.push(
          await page.evaluate(
            () => document.activeElement.closest('[data-setup-page]')?.dataset.setupPage
          )
        );
        await page.keyboard.press('Tab');
      }
      expect(reached).toContain('root');
      expect(reached).not.toContain('equipment');

      await row(page, 'equipment').click();
      await expect(page.locator('[data-setup-page="root"]')).toHaveCSS('opacity', '0');
      await setupChoice(page, 'equipment-kettlebell', 'available').click();
      await back.click();
      await expect(value(page, 'equipment')).toHaveText('1 on, 6 optional');
    });
  });
}

test('copying the setup link is confirmed in its row', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#copyConfigModalBtn').click();
  await expect(page.locator('[data-setup-copied]')).toBeVisible();
  await expect(page.locator('#setupLinkStatus')).toHaveText(/link copied/i);
  await expect(page.locator('#wodRollToast')).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('?cfg=');
  await expect(page.locator('[data-setup-copied]')).toBeHidden();
});

test('a change marks the workout as outdated until the next roll', async ({ page }) => {
  const roll = page.locator('#generateWodBtn');
  await expect(roll).toHaveText(/Roll/);
  await page.locator('#toggleHardSwitch').click();
  await expect(roll).toHaveText(/Update/);
  await expect(rollBtn(page)).toHaveText(/Update/);
  await roll.click();
  await expect(roll).toHaveText(/Roll/);
  await expect(page.locator('#wodTitle')).toBeInViewport();
});

test('with every movement off, the way to turn them on leads to the equipment page', async ({
  page
}) => {
  await row(page, 'movements').click();
  await page.locator('#toggleShowAllMovementsBtn').click();
  await page.locator('#disableAllMovementsBtn').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#setupPoolText')).toHaveText(/No movements are turned on/);
  await page.locator('#closeSetupSheetBtn').click();
  await rollBtn(page).click();
  await page.locator('[data-open-adv-from-empty]').click();
  await expect(page.locator('[data-setup-back]')).toBeFocused();
  await expect(page.locator('[data-setup-back]')).toBeInViewport();
});

for (const [place, viewport] of [
  ['a phone', PHONE],
  ['a wide screen', WIDE]
]) {
  test(`on ${place} the warning that nothing matches is where it is caused`, async ({ page }) => {
    await page.setViewportSize(viewport);
    /** In view, with nothing over it. */
    const expectSeen = async (warning) => {
      await expect(warning).toHaveCSS('opacity', '1');
      await expect(warning).toBeInViewport({ ratio: 1 });
      expect(
        await warning.evaluate((el) => {
          const { left, top, bottom } = el.getBoundingClientRect();
          return [top + 2, bottom - 2].every((y) => document.elementFromPoint(left + 30, y) === el);
        })
      ).toBe(true);
    };

    await pickFromMenu(page, 'mode', 'benchmark');
    await setupChoice(page, 'gear', 'bodyweight').click();
    await row(page, 'equipment').click();
    // On a wide screen Setup is beside it, and says it there.
    const inEquipment = page.locator(
      viewport === PHONE ? '#setupPanel [data-pool-warning]' : '#setupPoolText'
    );
    await expect(inEquipment).not.toHaveText(/No benchmarks match/);
    // No benchmark is for dumbbells alone.
    await setupChoice(page, 'equipment-dumbbell', 'available').click();
    await setupChoice(page, 'equipment-bodyweight', 'off').click();
    await expect(inEquipment).toHaveText(/No benchmarks match/);
    await expectSeen(inEquipment);
    if (viewport === PHONE) {
      // At the end of the list it covers no gear.
      const list = page.locator('[data-setup-page="equipment"] .setup-scroll');
      await list.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      const last = await page.locator('.gear-row').last().boundingBox();
      expect(last.y + last.height).toBeLessThanOrEqual((await inEquipment.boundingBox()).y);
      await expectSeen(inEquipment);
      await page.locator('[data-setup-back]').click();
    }
    await setupChoice(page, 'gear', 'full').click();
    await expect(inEquipment).not.toHaveText(/No benchmarks match/);
    await row(page, 'movements').click();
    const inMovements = page.locator('#advancedModal [data-pool-warning]');
    await expect(inMovements).toBeEmpty();
    await page.locator('#toggleShowAllMovementsBtn').click();
    await page.locator('#disableAllMovementsBtn').click();
    await expect(inMovements).toHaveText(/No movements are turned on/);
    // On a wide screen Setup is beside it, and says the same.
    await expectSeen(viewport === PHONE ? inMovements : page.locator('#setupPoolText'));
    await expect(inMovements).toBeVisible({ visible: viewport === PHONE });
  });
}

test('the appearance is in Setup in the iPhone app, and at the top on the web', async ({
  page
}) => {
  await expect(row(page, 'theme')).toBeHidden();
  await expect(page.locator('#themeToggleBtn')).toBeVisible();
  await expect(page.locator('a[href*="github.com/sponsors"]:visible')).toHaveCount(1);

  await page.evaluate(() => document.documentElement.classList.add('native-app'));
  await expect(page.locator('#themeToggleBtn')).toBeHidden();
  await expect(page.locator('a[href*="github.com/sponsors"]:visible')).toHaveCount(0);
  await pickFromMenu(page, 'theme', 'dark');
  await expect(value(page, 'theme')).toHaveText('Dark');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
});
