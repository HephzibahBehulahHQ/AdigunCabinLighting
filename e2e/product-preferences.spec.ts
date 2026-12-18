import { expect, test, useStandardRendering } from './account-fixture';
import { studioText } from '../src/studio-localization';

for (const [width, height] of [[1440, 900], [320, 568], [568, 320]]) {
  test(`persistent language/theme and real Studio search/account controls at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await page.goto('/?cinema=0');
    const darkHeader = await page.locator('.landing-nav').evaluate((node) => getComputedStyle(node).backgroundColor);
    const theme = page.getByRole('button', { name: 'Theme', exact: true });
    await expect(theme).toBeInViewport({ ratio: 1 });
    await theme.click();
    await expect(page.locator('html')).toHaveAttribute('data-hb-theme', 'light');
    expect(await page.locator('.landing-nav').evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(darkHeader);
    await page.locator('.landing-locale').selectOption('de');
    await page.locator('.landing-nav .nav-cta').click();
    await expect(page.locator('main.studio-shell')).toHaveAttribute('lang', 'de');
    await expect(page.locator('html')).toHaveAttribute('data-hb-theme', 'light');
    await page.getByRole('button', { name: studioText('de', 'zoneMapping'), exact: true }).click();
    await page.locator('#zone-picker').selectOption('left_sidewall');
    await page.locator('.channel-value').first().fill('69');
    // The existing native quality control is used normally; separate HQ cases retain their full native assertions.
    await page.getByRole('button', { name: studioText('de', 'moreActions'), exact: true }).click();
    await page.getByRole('menuitem', { name: 'Sprache, Darstellung und Suche', exact: true }).click();
    const tools = page.getByRole('dialog', { name: 'Sprache, Darstellung und Suche', exact: true });
    const box = (await tools.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1); expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
    await tools.getByRole('combobox', { name: 'Darstellung', exact: true }).selectOption('dark');
    await tools.getByRole('combobox', { name: 'Sprache', exact: true }).selectOption('en');
    await expect(page.locator('main.studio-shell')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-hb-theme', 'dark');
    await page.keyboard.press('Escape');
    await expect(page.locator('.studio-tools-dialog')).toHaveCount(0);
    await expect(page.locator('.channel-value').first()).toHaveValue('69');
    await page.getByRole('button', { name: 'Cabin overview', exact: true }).click();
    await useStandardRendering(page);
    const openTools = async () => {
      await page.getByRole('button', { name: 'More studio actions', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Language, theme and search', exact: true }).click();
      return page.getByRole('dialog', { name: 'Language, theme and search', exact: true });
    };
    const searchTools = await openTools();
    await searchTools.getByRole('searchbox', { name: 'Search Studio', exact: true }).fill('footwell');
    await searchTools.locator('[data-search-id="zone:footwell"]').click();
    await expect(page.locator('#zone-picker')).toHaveValue('footwell');
    await expect(page.locator('#zone-picker')).toBeFocused();
    const sceneTools = await openTools();
    await expect(sceneTools.getByRole('searchbox')).toHaveValue('footwell');
    await sceneTools.getByRole('searchbox').fill('sunrise');
    await sceneTools.locator('[data-search-id="scene:sunrise"]').click();
    const downloadReady = page.waitForEvent('download');
    await page.getByRole('button', { name: 'More studio actions', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export scene JSON', exact: true }).click();
    const download = await downloadReady; const stream = await download.createReadStream();
    const chunks: Buffer[] = []; for await (const chunk of stream!) chunks.push(chunk);
    expect(JSON.parse(Buffer.concat(chunks).toString()).id).toBe('sunrise');
    await page.getByRole('button', { name: 'CabinLighting account', exact: true }).click();
    const account = page.getByRole('dialog', { name: 'CabinLighting account', exact: true });
    await expect(account.getByLabel('Email', { exact: true })).toBeVisible();
    await expect(account.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await account.getByRole('button', { name: 'Close', exact: true }).click();
    await page.locator('.product-studio-footer > a').click();
    await expect(page.locator('.cb-cinema')).toBeVisible();
    await page.locator('[data-panel=settings]').click();
    await expect(page.locator('.cb-settings select').first()).toHaveValue('en');
    await expect(page.locator('html')).toHaveAttribute('data-hb-theme', 'dark');
    await page.locator('.cb-close').click();
    await page.reload();
    await page.locator('[data-panel=settings]').click();
    await expect(page.locator('.cb-settings select').first()).toHaveValue('en');
    await expect(page.locator('html')).toHaveAttribute('data-hb-theme', 'dark');
  });
}

test('native access expiry closes the utility dialog and keeps Studio locked', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.install();
  await page.goto('/studio/');
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert');
  await useStandardRendering(page);
  await page.getByRole('button', { name: 'More studio actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Language, theme and search', exact: true }).click();
  await expect(page.locator('.studio-tools-dialog')).toBeVisible();
  await page.clock.fastForward(240_001);
  await expect(page.locator('.studio-tools-dialog')).toHaveCount(0);
  await expect(page.locator('main.studio-shell')).toHaveAttribute('inert', '');
  await expect(page.getByRole('dialog', { name: 'CabinLighting account', exact: true })).toContainText('Your four-minute Studio trial has ended.');
});
