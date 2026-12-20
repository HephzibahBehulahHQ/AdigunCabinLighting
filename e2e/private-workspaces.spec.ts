// Actual native UI with explicitly synthetic account transport. No emails/hosted users.
import {test,expect} from './account-fixture';
import type {Page} from '@playwright/test';
let nonceSequence=0;
const ids={A:'11111111-1111-4111-a111-111111111111',B:'22222222-2222-4222-a222-222222222222'};
async function signIn(page:Page,who:'A'|'B'){
 const dialog=page.getByRole('dialog',{name:'CabinLighting account'});
 if(!await dialog.isVisible())await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();
 await dialog.getByLabel('Email',{exact:true}).fill(who+'@example.invalid');await dialog.getByLabel('Password',{exact:true}).fill('synthetic-only-password');await dialog.getByRole('button',{name:'Sign in',exact:true}).click();await dialog.getByLabel('Email code').fill('123456');await dialog.getByRole('button',{name:'Verify code',exact:true}).click();await expect(dialog).toBeHidden();await page.getByRole('button',{name:'2D',exact:true}).click();
}
async function signOut(page:Page){await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();await page.getByRole('dialog',{name:'CabinLighting account'}).getByRole('button',{name:'Sign out',exact:true}).click();}
test('synthetic transport: named browser save, A→logout→B isolation, A recovery and picker cancellation',async({page,context})=>{
 test.setTimeout(180000);let releaseLogout:(()=>void)|undefined;let holdLogout=true;let identity:'A'|'B'|null=null,pending:'A'|'B'='A',loginNonce='';
 await context.route('**/api/account',async route=>{const body=route.request().postDataJSON();
 if(body.step==='capabilities')return route.fulfill({json:{privateWorkspaceEnabled:true}});
 if(body.step==='guest'||body.step==='session')return route.fulfill({json:identity?{step:'signed-in',remainingMs:43200000,loginNonce,user:{id:ids[identity],is_anonymous:false}}:body.step==='guest'?{step:'guest',remainingMs:240000}:{step:'signed-out'}});
 if(body.step==='begin'){pending=body.email.startsWith('B')?'B':'A';return route.fulfill({json:{step:'verify',challengeId:'synthetic-challenge'}});}
 if(body.step==='verify'){identity=pending;loginNonce='synthetic-private-login-'+(++nonceSequence);return route.fulfill({json:{step:'signed-in',remainingMs:43200000,loginNonce,challengeId:'synthetic-challenge',user:{id:ids[identity],is_anonymous:false,email:identity+'@example.invalid'}}});}
 if(body.step==='sign-out'){identity=null;if(holdLogout){holdLogout=false;await new Promise<void>(resolve=>{releaseLogout=resolve;});}return route.fulfill({json:{step:'signed-out'}}).catch(()=>{});}
 if(body.step==='workspace')return route.fulfill({json:{step:'workspace',data:body.payload.operation==='profile-read'?{displayName:'',avatar:''}:[]}});
 return route.fulfill({status:400,json:{error:'unsupported-synthetic-request'}});
 });
 await page.addInitScript(()=>{Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:()=>Promise.reject(new DOMException('User cancelled','AbortError'))});});
 await page.goto('/studio/');await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});await page.getByRole('button',{name:'2D',exact:true}).click();await signIn(page,'A');
 await page.getByRole('button',{name:'Save project',exact:true}).click();const save=page.getByRole('dialog',{name:'Save project'});await save.getByLabel('Project name',{exact:true}).fill('A private cabin');await save.getByLabel('Choose a destination',{exact:true}).selectOption('browser');await save.getByRole('button',{name:'Save',exact:true}).click();await expect(save).toBeHidden();await expect(page.locator('main.studio-shell')).toContainText('A private cabin');
 const lateLogout=page.waitForResponse(response=>response.url().endsWith('/api/account')&&response.request().postDataJSON()?.step==='sign-out');
 await signOut(page);await expect.poll(()=>!!releaseLogout).toBe(true);await signIn(page,'B');releaseLogout!();await lateLogout;await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','');await expect(page.locator('main.studio-shell')).not.toContainText('A private cabin');
 await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();const account=page.getByRole('dialog',{name:'CabinLighting account'});await expect(account).not.toContainText('A private cabin');await expect(account.getByRole('button',{name:'Import my guest project'})).toHaveCount(0);await account.getByRole('button',{name:'Close',exact:true}).click();
 await signOut(page);await signIn(page,'A');await expect(page.locator('main.studio-shell')).toContainText('A private cabin');
 const before=await page.evaluate(()=>JSON.stringify(localStorage));await page.getByRole('button',{name:'Save project',exact:true}).click();await save.getByLabel('Project name',{exact:true}).fill('Cancelled file name');await save.getByLabel('Choose a destination',{exact:true}).selectOption('file');await save.getByRole('button',{name:'Save',exact:true}).click();await expect(save).toBeVisible();await save.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.locator('main.studio-shell')).toContainText('A private cabin');expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(before);
 // Both tabs are actual pages sharing browser storage and logout cookies.
 const peer=await context.newPage();await peer.goto('/studio/');await expect(peer.locator('main.studio-shell')).toContainText('A private cabin',{timeout:15000});await expect(page.locator('main.studio-shell')).toContainText('A private cabin');await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','');await expect(page.locator('main.studio-shell')).toBeVisible();await signOut(peer);await expect(page.locator('main.studio-shell')).not.toContainText('A private cabin');await expect(page.locator('main.studio-shell')).toHaveAttribute('inert','');await peer.close();await page.goto('/?cinema=0');await page.goBack();await expect(page.locator('main.studio-shell')).not.toContainText('A private cabin');await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await expect(page.locator('main.studio-shell')).not.toContainText('A private cabin');
});

test('disabled private capability preserves expired guest native export through code mode and BFCache',async({page,context})=>{
 test.setTimeout(180000);let privateCalls=0,identity=false,loginNonce='';
 await context.route('**/api/account',async route=>{const body=route.request().postDataJSON();
  if(body.step==='capabilities')return route.fulfill({json:{privateWorkspaceEnabled:false}});
  if(body.step==='guest')return route.fulfill({json:{step:'guest',remainingMs:240000}});
  if(body.step==='session')return route.fulfill({json:identity?{step:'signed-in',remainingMs:43200000,loginNonce,user:{id:ids.B,is_anonymous:false}}:{step:'signed-out'}});
  if(body.step==='begin')return route.fulfill({json:{step:'verify',challengeId:'disabled-private-challenge'}});
  if(body.step==='verify'){identity=true;loginNonce='synthetic-private-login-'+(++nonceSequence);return route.fulfill({json:{step:'signed-in',remainingMs:43200000,loginNonce,challengeId:'disabled-private-challenge',user:{id:ids.B,is_anonymous:false,email:'B@example.invalid'}}});}
  if(body.step==='workspace'){privateCalls++;return route.fulfill({status:503,json:{error:'private-workspace-not-enabled'}});}
  return route.fulfill({status:400,json:{error:'unsupported-synthetic-request'}});
 });
 await page.clock.install();await page.goto('/studio/');await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});await page.getByRole('button',{name:'2D',exact:true}).click();
 await page.getByRole('button',{name:'Save project',exact:true}).click();const save=page.getByRole('dialog',{name:'Save project'});await save.getByLabel('Project name',{exact:true}).fill('Preserved guest cabin');await save.getByLabel('Choose a destination',{exact:true}).selectOption('browser');await save.getByRole('button',{name:'Save',exact:true}).click();await expect(save).toBeHidden();
 await page.clock.fastForward(240001);const account=page.getByRole('dialog',{name:'CabinLighting account'});await expect(account).toBeVisible();await expect(account.getByRole('button',{name:'Download guest project',exact:true})).toBeVisible();await expect(account.getByRole('checkbox')).toHaveCount(0);await expect(account.locator('[data-private-profile]')).toHaveCount(0);
 await account.getByLabel('Email',{exact:true}).fill('B@example.invalid');await account.getByLabel('Password',{exact:true}).fill('synthetic-only-password');await account.getByRole('button',{name:'Create account',exact:true}).click();await expect(account.getByLabel('Email code')).toBeVisible();
 const downloadReady=page.waitForEvent('download');await account.getByRole('button',{name:'Download guest project',exact:true}).click();const download=await downloadReady;const fs=await import('node:fs/promises');const file=JSON.parse(await fs.readFile((await download.path())!,'utf8'));expect(file.kind).toBe('AdigunCabinLightingProject');expect(file.state.projectName).toBe('Preserved guest cabin');
 await page.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});await expect(account.getByRole('button',{name:'Download guest project',exact:true})).toBeVisible();expect(privateCalls).toBe(0);
 await account.getByLabel('Email',{exact:true}).fill('B@example.invalid');await account.getByLabel('Password',{exact:true}).fill('synthetic-only-password');await account.getByRole('button',{name:'Sign in',exact:true}).click();await account.getByLabel('Email code').fill('123456');await account.getByRole('button',{name:'Verify code',exact:true}).click();await expect(account).toBeHidden();await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();await expect(account.locator('[data-private-profile]')).toHaveCount(0);await account.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('button',{name:'Save project',exact:true}).click();await expect(save.getByRole('option',{name:'Save to my account',exact:true})).toHaveCount(0);expect(privateCalls).toBe(0);
});


test('SPA reentry never renders retired A work before another tab restores verified B',async({page,context})=>{
 test.setTimeout(180000);let identity:'A'|'B'|null=null,pending:'A'|'B'='A',loginNonce='',holdRestore=false,releaseRestore:(()=>void)|undefined;
 await context.route('**/api/account',async route=>{const body=route.request().postDataJSON();
  if(body.step==='capabilities')return route.fulfill({json:{privateWorkspaceEnabled:false}});
  if(body.step==='guest'||body.step==='session'){
   if(holdRestore&&body.step==='guest'&&route.request().frame().page()===page)await new Promise<void>(resolve=>{releaseRestore=resolve;});
   return route.fulfill({json:identity?{step:'signed-in',remainingMs:43200000,loginNonce,user:{id:ids[identity],is_anonymous:false}}:body.step==='guest'?{step:'guest',remainingMs:240000}:{step:'signed-out'}});
  }
  if(body.step==='begin'){pending=body.email.startsWith('B')?'B':'A';return route.fulfill({json:{step:'verify',challengeId:'reentry-challenge'}});}
  if(body.step==='verify'){identity=pending;loginNonce='synthetic-private-login-'+(++nonceSequence);return route.fulfill({json:{step:'signed-in',remainingMs:43200000,loginNonce,challengeId:'reentry-challenge',user:{id:ids[identity],is_anonymous:false,email:identity+'@example.invalid'}}});}
  if(body.step==='sign-out'){identity=null;return route.fulfill({json:{step:'signed-out'}});}
  return route.fulfill({status:503,json:{error:'private-workspace-not-enabled'}});
 });
 await page.goto('/studio/');await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});await page.getByRole('button',{name:'2D',exact:true}).click();await signIn(page,'A');
 await page.getByRole('button',{name:'Save project',exact:true}).click();const save=page.getByRole('dialog',{name:'Save project'});await save.getByLabel('Project name',{exact:true}).fill('Reentry private A');await save.getByLabel('Choose a destination',{exact:true}).selectOption('browser');await save.getByRole('button',{name:'Save',exact:true}).click();await expect(save).toBeHidden();await expect(page.locator('main.studio-shell')).toContainText('Reentry private A');
 await page.evaluate(()=>{history.pushState({},'', '/?cinema=0');window.dispatchEvent(new Event('cabin-route'));});await expect(page.locator('main.studio-shell')).toHaveCount(0);
 const peer=await context.newPage();await peer.goto('/studio/');await expect(peer.locator('main.studio-shell')).toContainText('Reentry private A',{timeout:15000});await signOut(peer);await signIn(peer,'B');
 holdRestore=true;await page.bringToFront();await page.evaluate(()=>{history.pushState({},'', '/studio/');window.dispatchEvent(new Event('cabin-route'));});await expect.poll(()=>!!releaseRestore).toBe(true);expect(await page.locator('main.studio-shell').textContent()).not.toContain('Reentry private A');
 holdRestore=false;releaseRestore!();await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','');await expect(page.locator('main.studio-shell')).not.toContainText('Reentry private A');await peer.close();
});

test('quota and blocked cookie writes cannot resurrect A before logout acknowledgement; fresh B survives three focus checks',async({page,context})=>{
 test.setTimeout(180000);let identity:'A'|'B'|null=null,pending:'A'|'B'='A',loginNonce='',releaseLogout:(()=>void)|undefined;
 await context.route('**/api/account',async route=>{const body=route.request().postDataJSON();
  if(body.step==='capabilities')return route.fulfill({json:{privateWorkspaceEnabled:false}});
  if(body.step==='guest'||body.step==='session')return route.fulfill({json:identity?{step:'signed-in',remainingMs:43200000,loginNonce,user:{id:ids[identity],is_anonymous:false}}:body.step==='guest'?{step:'guest',remainingMs:240000}:{step:'signed-out'}});
  if(body.step==='begin'){pending=body.email.startsWith('B')?'B':'A';return route.fulfill({json:{step:'verify',challengeId:'quota-challenge'}});}
  if(body.step==='verify'){identity=pending;loginNonce='synthetic-quota-login-'+(++nonceSequence);return route.fulfill({json:{step:'signed-in',remainingMs:43200000,loginNonce,challengeId:'quota-challenge',user:{id:ids[identity],is_anonymous:false,email:identity+'@example.invalid'}}});}
  if(body.step==='sign-out'){const retired=loginNonce;expect(body.expectedLoginNonce).toBe(retired);await new Promise<void>(resolve=>{releaseLogout=resolve;});if(loginNonce===retired)identity=null;return route.fulfill({json:{step:'signed-out'}}).catch(()=>{});}
  return route.fulfill({status:503,json:{error:'private-workspace-not-enabled'}});
 });
 await page.goto('/studio/');await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','',{timeout:15000});await page.getByRole('button',{name:'2D',exact:true}).click();await signIn(page,'A');
 await page.getByRole('button',{name:'Save project',exact:true}).click();const save=page.getByRole('dialog',{name:'Save project'});await save.getByLabel('Project name',{exact:true}).fill('Quota A private cabin');await save.getByLabel('Choose a destination',{exact:true}).selectOption('browser');await save.getByRole('button',{name:'Save',exact:true}).click();await expect(save).toBeHidden();
 const peer=await context.newPage();await peer.goto('/studio/');await expect(peer.locator('main.studio-shell')).toContainText('Quota A private cabin',{timeout:15000});await page.bringToFront();
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError');};const descriptor=Object.getOwnPropertyDescriptor(Document.prototype,'cookie')!;Object.defineProperty(Document.prototype,'cookie',{configurable:true,get:descriptor.get,set:()=>{throw new Error('Cookie writes blocked');}});});
 await peer.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError');};});
 await context.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError');};});
 await signOut(page);await expect.poll(()=>!!releaseLogout).toBe(true);await expect(peer.locator('main.studio-shell')).not.toContainText('Quota A private cabin');await expect(peer.locator('main.studio-shell')).toHaveAttribute('inert','');
 const fresh=await context.newPage();await fresh.goto('/studio/');await expect(fresh.locator('main.studio-shell')).not.toContainText('Quota A private cabin');await expect(fresh.locator('main.studio-shell')).toHaveAttribute('inert','');await fresh.close();await page.bringToFront();
 await signIn(page,'B');for(let n=0;n<3;n++){const response=page.waitForResponse(response=>response.url().endsWith('/api/account')&&response.request().postDataJSON()?.step==='session');await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await response;await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','');await expect(page.locator('main.studio-shell')).not.toContainText('Quota A private cabin');}
 releaseLogout!();await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));await expect(page.locator('main.studio-shell')).not.toHaveAttribute('inert','');await peer.close();
});
