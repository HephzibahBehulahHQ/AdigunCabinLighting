import { expect, test, useStandardRendering } from './account-fixture';
const brands = ['Elektroniker', 'Trading', 'AI', 'Evangelist', 'Politics'];
for (const width of [320, 390, 768, 1440]) {
  test(`company identity and every native studio panel stay bounded at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/studio');
    await useStandardRendering(page);
    const header = page.locator('.studio-topbar');
    for (const brand of brands) {
      const link = header.getByRole('link', {name:brand, exact:true});
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', `https://hephzibahbehulah.com/products?brand=${brand}`);
      const box = (await link.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    await expect(header.getByRole('link', {name:'Hephzibah Behulah home'})).toHaveAttribute('href','https://hephzibahbehulah.com/');
    if (width <= 680) {
      await expect(header.getByRole('button', {name:'Help',exact:true})).toBeVisible();
      await header.getByRole('button', {name:'More studio actions'}).click();
      await expect(page.getByRole('menuitem', {name:'Save scene locally',exact:true})).toBeVisible();
      await expect(page.getByRole('menuitem', {name:'Export scene JSON',exact:true})).toBeVisible();
      await page.keyboard.press('Escape');
    }
    const footer = page.locator('.product-studio-footer');
    await expect(footer.getByRole('link', {name:'Contact', exact:true})).toHaveAttribute('href','https://hephzibahbehulah.com/contact');
    await footer.getByRole('link', {name:'LinkedIn', exact:true}).focus();
    expect((await footer.boundingBox())!.y + (await footer.boundingBox())!.height).toBeLessThanOrEqual(901);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const inspector = page.locator('#zone-inspector');
    await inspector.evaluate(e => {e.scrollTop=e.scrollHeight});
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(errors).toEqual([]);
  });
}
test('landing exposes the real preview and a rightmost studio entry with complete official links', async ({page}) => {
  await page.goto('/?cinema=0');
  const header = page.locator('.landing-nav');
  for(const name of brands) await expect(header.getByRole('link',{name,exact:true})).toBeVisible();
  const studio=header.getByRole('link',{name:'Open Studio',exact:true});
  expect((await studio.boundingBox())!.x).toBeGreaterThan((await header.locator('.landing-account').boundingBox())!.x);
  await page.getByRole('button', {name:'Company links', exact:true}).click();
  for(const name of ['Contact','About','Website','GitHub','Facebook','X','Instagram','TikTok','LinkedIn']) await expect(page.locator('.landing-footer-links').getByRole('link',{name,exact:true})).toBeVisible();
  await studio.click();await expect(page).toHaveURL(/\/studio\/?$/);await expect(page.getByRole('heading',{name:'Cabin digital twin'})).toBeVisible();
  await page.goBack();await expect(page.getByRole('heading',{name:'AdigunCabinLighting',exact:true})).toBeVisible();
});
