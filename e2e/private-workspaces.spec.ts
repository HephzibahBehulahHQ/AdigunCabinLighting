// Actual native UI with explicitly synthetic account transport. No emails/hosted users.
import {test,expect} from './account-fixture';
import type {Page} from '@playwright/test';
const ids={A:'11111111-1111-4111-a111-111111111111',B:'22222222-2222-4222-a222-222222222222'};
async function signIn(page:Page,who:'A'|'B'){
 const dialog=page.getByRole('dialog',{name:'CabinLighting account'});
 if(!await dialog.isVisible())await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();
 await dialog.getByLabel('Email',{exact:true}).fill(who+'@example.invalid');await dialog.getByLabel('Password',{exact:true}).fill('synthetic-only-password');await dialog.getByRole('button',{name:'Sign in',exact:true}).click();await dialog.getByLabel('Email code').fill('123456');await dialog.getByRole('button',{name:'Verify code',exact:true}).click();await expect(dialog).toBeHidden();await page.getByRole('button',{name:'2D',exact:true}).click();
}
async function signOut(page:Page){await page.getByRole('button',{name:'CabinLighting account',exact:true}).click();await page.getByRole('dialog',{name:'CabinLighting account'}).getByRole('button',{name:'Sign out',exact:true}).click();}
test('synthetic transport: named browser save, A→logout→B isolation, A recovery and picker cancellation',async({page,context})=>{
 test.setTimeout(180000);let releaseLogout:(()=>void)|undefined;let holdLogout=true;let identity:'A'|'B'|null=null,pending:'A'|'B'='A';
 await context.route('**/api/account',async route=>{const body=route.request().postDataJSON();
 if(body.step==='guest'||body.step==='session')return route.fulfill({json:identity?{step:'signed-in',remainingMs:43200000,user:{id:ids[identity],is_anonymous:false}}:body.step==='guest'?{step:'guest',remainingMs:240000}:{step:'signed-out'}});
 if(body.step==='begin'){pending=body.email.startsWith('B')?'B':'A';return route.fulfill({json:{step:'verify',challengeId:'synthetic-challenge'}});}
 if(body.step==='verify'){identity=pending;return route.fulfill({json:{step:'signed-in',remainingMs:43200000,challengeId:'synthetic-challenge',user:{id:ids[identity],is_anonymous:false,email:identity+'@example.invalid'}}});}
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
