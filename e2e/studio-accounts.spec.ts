
import { expect, test } from './account-fixture';

test('visible account icons open the sign-in form on mobile and in Studio', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/?cinema=0');
  const link = page.getByRole('link', { name: 'CabinLighting account' });
  await expect(link).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 430, height: 844 });
  await expect(link).toBeInViewport({ ratio: 1 });
  await link.press('Enter');
  const account = page.getByRole('dialog', { name: 'CabinLighting account' });
  await expect(account.getByRole('heading')).toBeFocused();
  await expect(account.getByLabel('Email', { exact: true })).toBeVisible();
  await account.getByRole('button', { name: 'Close', exact: true }).click();
  const icon = page.getByRole('button', { name: 'CabinLighting account' });
  await page.setViewportSize({ width: 320, height: 844 });
  await expect(icon).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 430, height: 844 });
  await expect(icon).toBeInViewport({ ratio: 1 });
  await icon.click();
  await expect(account.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

test('Studio locks when guest time expires and requires a fresh sign-in code', async ({ page }) => {
  let mode: string | undefined;
  let registered = false;
  await page.route('**/api/account', async (route) => {
    const body = route.request().postDataJSON() as { step: string; mode?: string; code?: string };
    if (body.step === 'guest') {
      await route.fulfill({ json: { step: 'guest', remainingMs: 20 } });
    } else if (body.step === 'begin') {
      mode = body.mode;
      await route.fulfill({ json: { step: 'verify',challengeId:'synthetic-challenge' } });
    } else if (body.step === 'verify' && body.code === '123456') {
      if (mode === 'register') {
        registered = true;
        await route.fulfill({ json: { step: 'registered' } });
      } else if (registered && mode === 'sign-in') {
        await route.fulfill({ json: { step: 'signed-in', remainingMs: 43200000,user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false} } });
      } else {
        await route.fulfill({ status: 401, json: { error: 'product-account-not-authorized' } });
      }
    } else {
      await route.fulfill({ status: 401, json: { error: 'invalid-or-expired-email-code' } });
    }
  });
  await page.goto('/studio/');
  const account = page.getByRole('dialog', { name: 'CabinLighting account' });
  await expect(account).toContainText('Your four-minute Studio trial has ended.', { timeout: 15000 });
  await expect(page.locator('main.studio-shell')).toHaveAttribute('inert', '');
  await account.getByLabel('Email', { exact: true }).fill('studio-account@example.invalid');
  await account.getByLabel('Password', { exact: true }).fill('cabin-only-test-password');
  await account.getByRole('button', { name: 'Create account' }).click();
  await account.getByLabel('Email code').fill('123456');
  await account.getByRole('button', { name: 'Verify code' }).click();
  await expect(account.getByRole('status')).toContainText('Account verified.');
  await expect(account).toBeVisible();
  await account.getByLabel('Password', { exact: true }).fill('cabin-only-test-password');
  await account.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(account.getByLabel('Email code')).toBeVisible();
  await account.getByLabel('Email code').fill('123456');
  await account.getByRole('button', { name: 'Verify code' }).click();
  await expect(account).toBeHidden();
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert', '');
});

test('pending email-code prompt survives close and refresh without another email request',async({page})=>{
 test.setTimeout(90000);let begins=0;
 await page.route('**/api/account',async route=>{
  const body=route.request().postDataJSON();
  if(body.step==='capabilities')return route.fulfill({json:{privateWorkspaceEnabled:false}});
  if(body.step==='guest')return route.fulfill({json:{step:'guest',remainingMs:240000}});
  if(body.step==='session')return route.fulfill({json:{step:'signed-out'}});
  if(body.step==='begin'){begins++;return route.fulfill({json:{step:'verify',challengeId:'synthetic-refresh-challenge'}});}
  if(body.step==='verify'){expect(body.challengeId).toBe('synthetic-refresh-challenge');return route.fulfill({json:{step:'signed-in',remainingMs:3600000,user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}});}
  return route.fulfill({status:400,json:{error:'unsupported-synthetic-request'}});
 });
 await page.goto('/studio');
 await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});
 await page.getByRole('button',{name:'2D',exact:true}).click();
 await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();
 const account=page.getByRole('dialog',{name:'CabinLighting account'});
 await account.getByLabel('Email',{exact:true}).fill('prompt-test@example.invalid');
 await account.getByLabel('Password',{exact:true}).fill('synthetic-password-only');
 await account.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(account.getByLabel('Email code')).toBeVisible();
 await account.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();
 await expect(account.getByLabel('Email code')).toBeVisible();
 await page.reload();
 await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});
 await page.getByRole('button',{name:'2D',exact:true}).click();
 await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();
 await expect(account.getByLabel('Email code')).toHaveValue('');
 expect(begins).toBe(1);
 await page.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
 await expect(account.getByLabel('Email code')).toBeVisible();
 await account.getByLabel('Email code').fill('123456');
 await account.getByRole('button',{name:'Verify code',exact:true}).click();
 await expect(account).toBeHidden();
 expect(begins).toBe(1);
 expect(await page.evaluate(()=>sessionStorage.getItem('adiguncabinlighting/pending-account-prompt-v1'))).toBeNull();
});

test('locked account dialog closes with Escape and keeps Studio locked until verified sign-in',async({page})=>{
 test.setTimeout(60000);
 await page.route('**/api/account',route=>route.fulfill({json:route.request().postDataJSON().step==='capabilities'?{privateWorkspaceEnabled:false}:{step:'guest',remainingMs:0}}));
 await page.goto('/studio');
 const account=page.getByRole('dialog',{name:'CabinLighting account'});
 await expect(account).toContainText('Your four-minute Studio trial has ended.');
 const heading=account.getByRole('heading');await expect(heading).toBeFocused();
 await page.keyboard.press('Shift+Tab');
 await expect(account.getByRole('link',{name:'Back to product page',exact:true})).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(account.getByLabel('Email',{exact:true})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(account).toBeHidden();
 await expect(page.locator('main.studio-shell')).toHaveAttribute('inert','');
 const reopen=page.getByRole('region',{name:'CabinLighting account',exact:true}).getByRole('button',{name:'CabinLighting account',exact:true});
 await expect(reopen).toBeFocused();
 await page.keyboard.press('Enter');
 await expect(heading).toBeFocused();
 await account.getByRole('button',{name:'Close',exact:true}).click();
 await expect(account).toBeHidden();
 await expect(page.locator('main.studio-shell')).toHaveAttribute('inert','');
 await expect(reopen).toBeFocused();
});

test('closing an account panel during a guest session does not dismiss a later expiry',async({page})=>{
 test.setTimeout(60000);
 await page.clock.install();
 await page.goto('/studio');
 await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});
 await page.getByRole('button',{name:'2D',exact:true}).click();
 await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();
 const account=page.getByRole('dialog',{name:'CabinLighting account'});
 await account.getByRole('button',{name:'Close',exact:true}).click();
 await expect(account).toBeHidden();
 await expect(page.getByRole('button',{name:'CabinLighting account',exact:true})).toBeFocused();
 await page.clock.fastForward(240001);
 await expect(account).toBeVisible();
 await expect(page.locator('main.studio-shell')).toHaveAttribute('inert','');
});
