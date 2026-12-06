import { expect, test } from './account-fixture';

for (const width of [320, 390, 768, 1440]) {
  test(`landing keeps the cabin and its editable controls together at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    for (const brand of await page.locator('.landing-identity-brands a').all()) {
      expect((await brand.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    }
    const lab = page.locator('#lighting-challenge');
    await lab.scrollIntoViewIfNeeded();
    const preview = page.getByTestId('landing-live-cabin');
    const controls = page.locator('.landing-lighting-lab');
    await expect(preview.locator('canvas')).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const before = await preview.boundingBox();
    expect(before!.height).toBeGreaterThan(190);
    await controls.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    const after = await preview.boundingBox();
    expect(after!.y).toBeCloseTo(before!.y, 0);
    expect(after!.height).toBeCloseTo(before!.height, 0);
    expect(after!.y).toBeGreaterThanOrEqual(0);
    expect(after!.y + after!.height).toBeLessThanOrEqual(901);
    await controls.evaluate((element) => { element.scrollTop = 0; });
    const warmth = page.getByLabel('Sidewall warmth');
    await warmth.focus();
    await page.keyboard.press('End');
    await expect(warmth).toHaveValue('100');
    const slider = await warmth.boundingBox();
    const visiblePreview = await preview.boundingBox();
    expect(slider!.y + slider!.height).toBeLessThanOrEqual(900);
    expect(visiblePreview!.y).toBeGreaterThanOrEqual(0);
    await page.getByRole('slider', { name: 'Preview', exact: true }).focus();
    await page.keyboard.press('Home');
    await expect(page.getByRole('slider', { name: 'Preview', exact: true })).toHaveValue('0');
    await page.getByRole('button', { name: 'Reset view', exact: true }).click();
  });
}
