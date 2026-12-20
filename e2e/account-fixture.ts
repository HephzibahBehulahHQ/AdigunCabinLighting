
import { expect, test as base, type Page } from '@playwright/test';
export { expect } from '@playwright/test';

export const test = base.extend<{ accountFixture: void }>({
  accountFixture: [async ({ context }, use) => {
    await context.route('**/api/account', async (route) => {
      const { step } = route.request().postDataJSON() as { step: string };
      await route.fulfill(step === 'guest'
        ? { json: { step: 'guest', remainingMs: 240000 } }
        : { status: 400, json: { error: 'fixture-unsupported' } });
    });
    await use();
  }, { auto: true }],
});

// Long software-WebGL acceptance cases exercise a signed-in designer, rather
// than accidentally exhausting the real four-minute guest trial mid-assertion.
// The dedicated account suite still verifies actual guest expiry and locking.
export async function signInStudio(page: Page) {
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});
  await page.route('**/api/account', async (route) => {
    const body = route.request().postDataJSON() as { step: string; mode?: string; code?: string };
    if(body.step==='session'){await route.fulfill({json:{step:'signed-in',remainingMs:43200000,loginNonce:'synthetic-designer-login',user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}});
    }else if (body.step === 'begin' && body.mode === 'sign-in') {
      await route.fulfill({ json: { step: 'verify',challengeId:'synthetic-challenge' } });
    } else if (body.step === 'verify' && body.code === '123456') {
      await route.fulfill({ json: { step: 'signed-in', remainingMs: 43200000,loginNonce:'synthetic-designer-login',user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false} } });
    } else {
      await route.fallback();
    }
  });
  await page.getByRole('button', { name: 'CabinLighting account' }).click();
  const account = page.getByRole('dialog', { name: 'CabinLighting account' });
  if(await account.getByRole('button',{name:'Sign out',exact:true}).isVisible()){await account.getByRole('button',{name:'Close',exact:true}).click();return;}
  await account.getByLabel('Email', { exact: true }).fill('designer@example.invalid');
  await account.getByLabel('Password', { exact: true }).fill('local-test-password');
  await account.getByRole('button', { name: 'Sign in', exact: true }).click();
  await account.getByLabel('Email code').fill('123456');
  await account.getByRole('button', { name: 'Verify code' }).click();
  await expect(account).toBeHidden();
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert', '');
}

// Functional editing cases can use the existing standard-rendering control on
// software-only CI. Other visual/camera cases retain the default HQ 4K mode.
export async function useStandardRendering(page: Page) {
  const quality = page.getByRole('button', { name: 'High quality 4K capture mode', exact: true });
  if (await quality.getAttribute('aria-pressed') === 'true') await quality.click();
  await expect(quality).toHaveAttribute('aria-pressed', 'false');
}

export const authenticatedTest=base.extend<{accountFixture:void}>({accountFixture:[async({context},use)=>{
 // A previously verified visual-test session, not a bypass used by account/privacy journeys.
 await context.addInitScript(()=>localStorage.setItem('adiguncabinlighting/active-login-v4/synthetic-designer-login','1'));
 await context.route('**/api/account',async route=>{const body=route.request().postDataJSON();if(body.step==='guest'||body.step==='session')return route.fulfill({json:{step:'signed-in',remainingMs:43200000,loginNonce:'synthetic-designer-login',user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}});if(body.step==='workspace')return route.fulfill({json:{step:'workspace',data:body.payload.operation==='profile-read'?{displayName:'',avatar:''}:[]}});return route.fulfill({status:400,json:{error:'unsupported-synthetic-request'}});});await use();
},{auto:true}]});
export async function saveBrowserProject(page:Page,name?:string){await page.getByRole('button',{name:'Save project',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Save project'});if(name)await dialog.getByLabel('Project name',{exact:true}).fill(name);await dialog.getByLabel('Choose a destination',{exact:true}).selectOption('browser');await dialog.getByRole('button',{name:'Save',exact:true}).click();await expect(dialog).toBeHidden();}

export async function seedPreviouslyVerifiedLogin(page:Page,nonce='synthetic-restored-login'){
 await page.addInitScript(nonce=>localStorage.setItem('adiguncabinlighting/active-login-v4/'+nonce,'1'),nonce);
}
