import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {URL} from 'node:url';
import {assertCurrentValidatedRelease,requestedRelease} from './production-release-guard.mjs';
const sha='a'.repeat(40),repository='HephzibahBehulahHQ/AdigunCabinLighting';
const run={name:'CI',path:'.github/workflows/ci.yml',event:'push',conclusion:'success',head_branch:'main',head_repository:{full_name:repository},head_sha:sha};
const context={eventName:'workflow_run',ref:'refs/heads/main',repository,sha:'b'.repeat(40)};
function fixture(extra={}){return{event:{workflow_run:{...run,...extra}},context,checkoutSHA:sha,readAPI:async()=>({object:{type:'commit',sha}})}}
test('successful own main push CI selects validated SHA rather than workflow context SHA',async()=>assert.equal(await assertCurrentValidatedRelease(fixture()),sha));
for(const change of [{event:'pull_request'},{conclusion:'failure'},{head_branch:'other'},{head_repository:{full_name:'attacker/fork'}},{name:'Other'},{path:'.github/workflows/other.yml'},{head_sha:'invalid'}])test(`untrusted native CI rejected ${JSON.stringify(change)}`,async()=>assert.rejects(assertCurrentValidatedRelease(fixture(change))));
test('stale main mismatch fails closed',async()=>assert.rejects(assertCurrentValidatedRelease({...fixture(),readAPI:async()=>({object:{type:'commit',sha:'b'.repeat(40)}})})));
test('missing main identity or unavailable API fails closed',async()=>{await assert.rejects(assertCurrentValidatedRelease({...fixture(),readAPI:async()=>({})}));await assert.rejects(assertCurrentValidatedRelease({...fixture(),readAPI:async()=>{throw Error('offline')}}))});
test('wrong checkout fails before API access',async()=>assert.rejects(assertCurrentValidatedRelease({...fixture(),checkoutSHA:'b'.repeat(40),readAPI:()=>assert.fail('must not query')})));
test('manual main release requires exact successful native push CI',async()=>{const f={...fixture(),event:{},context:{...context,eventName:'workflow_dispatch',sha}},calls=[];assert.equal(await assertCurrentValidatedRelease({...f,readAPI:async path=>{calls.push(path);return path.includes('/actions/')?{workflow_runs:[run]}:{object:{type:'commit',sha}}}}),sha);assert.equal(calls.length,2);await assert.rejects(assertCurrentValidatedRelease({...f,readAPI:async path=>path.includes('/actions/')?{workflow_runs:[]}:{object:{type:'commit',sha}}}))});
test('manual branch and unsupported events cannot publish',()=>{assert.throws(()=>requestedRelease({}, {...context,eventName:'workflow_dispatch',ref:'refs/heads/feature',sha}));assert.throws(()=>requestedRelease({}, {...context,eventName:'pull_request',sha}))});
test('same sole publisher retains manual trigger environment and final fresh source check',async()=>{const y=await readFile(new URL('../.github/workflows/cloudflare-production.yml',import.meta.url),'utf8');for(const text of ['workflow_dispatch:','workflow_run:','workflows: [CI]',"event == 'push'",'head_repository.full_name == github.repository','environment: cloudflare-production','actions: read'])assert.ok(y.includes(text),text);assert.equal((y.match(/node scripts\/production-release-guard.mjs/g)||[]).length,2);assert.ok(y.lastIndexOf('node scripts/production-release-guard.mjs')<y.indexOf('npx --yes wrangler@4 deploy --env production'));assert.equal((y.match(/wrangler@4 deploy/g)||[]).length,1)});
