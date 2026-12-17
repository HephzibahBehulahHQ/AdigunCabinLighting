import { expect, test } from './account-fixture';

for (const width of [320, 390, 768, 1440]) {
  test(`landing keeps the cabin and its editable controls together at ${width}px`, async ({ page }) => {
    // Native HQ rendering on shared software-WebGL runners can exceed the default thirty-second test budget.
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?cinema=0');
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

for (const [width, height] of [[1440,900],[390,844],[320,568],[568,320],[844,390]]) {
  test(`fixed landing reserves company chrome and every primary control at ${width}x${height}`, async ({page}) => {
    // Keep every real rendering/export/disclosure assertion with a bounded native-render budget.
    test.setTimeout(90_000);
    await page.setViewportSize({width,height});
    await page.goto('/?cinema=0');
    await expect(page.getByTestId('landing-live-cabin').locator('canvas')).toBeVisible({timeout:30000});
    const header = (await page.locator('.landing-nav').boundingBox())!;
    const footer = (await page.locator('.landing-footer').boundingBox())!;
    const entry = page.locator('.landing-nav .nav-cta');
    await expect(entry).toBeVisible();
    const entryBox = (await entry.boundingBox())!;
    expect(entryBox.x).toBeGreaterThanOrEqual(0);
    expect(entryBox.x + entryBox.width).toBeLessThanOrEqual(width);
    expect(entryBox.y + entryBox.height).toBeLessThanOrEqual(header.y + header.height);
    for (const selector of ['.landing-live-lab','.landing-lighting-lab','#landing-daylight','#landing-warmth','.landing-lab-actions','.landing-timeline','.landing-reset-view']) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
      expect(box.y + box.height).toBeLessThanOrEqual(footer.y + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByLabel('Sidewall warmth').focus();
    await page.keyboard.press('End');
    await expect(page.getByLabel('Sidewall warmth')).toHaveValue('100');
    const downloadReady = page.waitForEvent('download');
    await page.getByRole('button',{name:'Download scenario',exact:true}).click();
    const download = await downloadReady;
    const stream = await download.createReadStream();
    const chunks: Buffer[] = []; for await (const chunk of stream!) chunks.push(chunk);
    const scenario = JSON.parse(Buffer.concat(chunks).toString());
    expect(scenario.scenes[0].keyframes.at(-1).targets.left_sidewall.r).toBe(100);
    await page.getByRole('button',{name:'Company links',exact:true}).click();
    await expect(page.getByRole('link',{name:'Contact',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Capabilities',exact:true}).click();
    await expect(page.locator('.landing-reference')).toBeVisible();
    const reference = (await page.locator('.landing-reference').boundingBox())!;
    const expandedFooter = (await page.locator('.landing-footer').boundingBox())!;
    expect(reference.y + reference.height).toBeLessThanOrEqual(expandedFooter.y + 1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.landing-reference')).toBeHidden();
  });
}
