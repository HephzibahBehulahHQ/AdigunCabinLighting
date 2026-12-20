import {expect, test, useStandardRendering} from './account-fixture';

async function completeNativeSignIn(page: import('@playwright/test').Page, onVerified:()=>void=()=>{}) {
  await page.route('**/api/account', async route => {
    const body=route.request().postDataJSON();
    if(body.step==='begin') await route.fulfill({json:{step:'verify',challengeId:'synthetic-challenge'}});
    else if(body.step==='verify') {onVerified();await route.fulfill({json:{step:'signed-in',remainingMs:43_200_000,user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}});}
    else if(body.step==='sign-out') await route.fulfill({json:{step:'signed-out'}});
    else await route.fallback();
  });
  const account=page.getByRole('dialog',{name:'CabinLighting account'});
  await account.getByLabel('Email',{exact:true}).fill('designer@synthetic.invalid');
  await account.getByLabel('Password',{exact:true}).fill('Cabin synthetic password123');
  await account.getByRole('button',{name:'Sign in',exact:true}).click();
  await account.getByLabel('Email code').fill('123456');
  await account.getByRole('button',{name:'Verify code'}).click();
  await expect(account).toBeHidden();
}

test('registered Studio entry restores the server session without starting a landing trial', async ({page}) => {
  test.setTimeout(90_000);
  let requests = 0;
  await page.route('**/api/account', async route => {const body=route.request().postDataJSON();if(body.step==='capabilities'){await route.fulfill({json:{privateWorkspaceEnabled:false}});return;} if(body.step==='workspace'){await route.fulfill({json:{step:'workspace',data:body.payload.operation==='profile-read'?{displayName:'',avatar:''}:[]}});return;} expect(['guest','session']).toContain(body.step); requests++; await route.fulfill({json:{step:'signed-in',remainingMs:3_600_000,user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}}); });
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'AdigunCabinLighting',exact:true})).toBeVisible();
  expect(requests).toBe(0);
  await page.goto('/studio');
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','', {timeout:15_000});
  await useStandardRendering(page);
  expect(requests).toBe(1);
  await page.reload();
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','', {timeout:15_000});
  expect(requests).toBe(2);
});

test('revoked native membership locks the existing workspace while retaining the scene for fresh sign-in', async ({page}) => {
  test.setTimeout(90_000);
  let membershipRevoked=false;
  await page.route('**/api/account', async route => {
    const body=route.request().postDataJSON();
    await route.fulfill({json:body.step==='session'&&membershipRevoked?{step:'signed-out'}:{step:'signed-in',remainingMs:3_600_000,user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}});
  });
  await page.goto('/studio');
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','', {timeout:15_000});
  await useStandardRendering(page);
  const stateBefore=await page.evaluate(()=>localStorage.getItem('adiguncabinlighting/workspace-v2/user/11111111-1111-4111-a111-111111111111/adigun-cabin-studio:v1'));
  const response=page.waitForResponse(r=>r.url().endsWith('/api/account')&&r.request().postDataJSON()?.step==='session');
  membershipRevoked=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await response;
  await expect(page.locator('main.studio-shell')).toHaveAttribute('inert','');
  expect(await page.evaluate(()=>localStorage.getItem('adiguncabinlighting/workspace-v2/user/11111111-1111-4111-a111-111111111111/adigun-cabin-studio:v1'))).toBe(stateBefore);
  // Existing native password + fresh code restores only the verified owner’s namespaced draft.
  const account=page.getByRole('dialog',{name:'CabinLighting account'});
  await expect(account).toContainText('Sign in again');
  await completeNativeSignIn(page,()=>{membershipRevoked=false;});
  expect(await page.evaluate(()=>localStorage.getItem('adiguncabinlighting/workspace-v2/user/11111111-1111-4111-a111-111111111111/adigun-cabin-studio:v1'))).toBe(stateBefore);
});

test('a stale revoked-session response cannot override a newer verified sign-in', async ({page}) => {
  test.setTimeout(90_000);
  let release: (()=>void) | undefined;
  let oldProbeAborted = false;
  let holdNextProbe=false;
  let heldRequest:import('@playwright/test').Request|null=null;
  page.on('requestfailed', request => { if (request===heldRequest) oldProbeAborted = true; });
  await page.route('**/api/account', async route => {
    const body=route.request().postDataJSON();
    if(body.step==='session'&&holdNextProbe) {holdNextProbe=false;heldRequest=route.request();await new Promise<void>(resolve=>{release=resolve;});await route.fulfill({json:{step:'signed-out'}}).catch(()=>{});}
    else await route.fulfill({json:{step:'signed-in',remainingMs:3_600_000,user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}});
  });
  await page.goto('/studio');
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','', {timeout:15_000});
  await useStandardRendering(page);
  holdNextProbe=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect.poll(()=>Boolean(release)).toBe(true);
  await page.route('**/api/account', async route => {if(route.request().postDataJSON()?.step==='sign-out') await route.fulfill({json:{step:'signed-out'}});else await route.fallback();});
  await page.getByRole('button',{name:'CabinLighting account'}).click();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await completeNativeSignIn(page);
  release!();
  await expect.poll(()=>oldProbeAborted).toBe(true);
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','', {timeout:15_000});
});

test('the restored server deadline locks Studio without discarding its current draft', async ({page}) => {
  test.setTimeout(90_000);
  await page.addInitScript(()=>localStorage.setItem('adiguncabinlighting/workspace-v2/user/11111111-1111-4111-a111-111111111111/adigun-cabin-studio:v1',JSON.stringify({projectName:'Persistent deadline draft',intensity:64})));
  await page.clock.install();
  await page.route('**/api/account', route=>route.fulfill({json:{step:'signed-in',remainingMs:60_000,user:{id:'11111111-1111-4111-a111-111111111111',is_anonymous:false}}}));
  await page.goto('/studio');
  await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','', {timeout:15_000});
  const before={projectName:'Persistent deadline draft',intensity:64};
  await page.clock.fastForward(60_001);
  await expect(page.locator('main.studio-shell')).toHaveAttribute('inert','');
  await expect(page.getByRole('dialog',{name:'CabinLighting account'})).toContainText('Sign in again');
  expect(await page.evaluate(()=>{const state=JSON.parse(localStorage.getItem('adiguncabinlighting/workspace-v2/user/11111111-1111-4111-a111-111111111111/adigun-cabin-studio:v1')!);return {projectName:state.projectName,intensity:state.intensity};})).toEqual(before);
});
