import {makeDefaultZones,PRESETS} from '../../src/scene-engine.ts';
import {DEFAULT_CABIN_CONFIG} from '../../src/cabin-config.ts';
import console from 'node:console';
const {Request,fetch}=globalThis;
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import worker from '../../cloudflare/account.mjs';

const origin='https://cabinlighting-preview.example.test';
const project='cabinlighting-mailpit-ci';
assert.equal(JSON.parse(readFileSync('supabase/config.json')).project_id,project);
const info=execFileSync('supabase',['status','-o','env'],{encoding:'utf8'});
const key=info.match(/^(?:PUBLISHABLE_KEY|ANON_KEY)="?([^"\s]+)"?$/m)?.[1];
assert.ok(key,'Local public client key unavailable');
const proof=randomBytes(36).toString('hex');
const digest=createHash('sha256').update(proof).digest('hex');
execFileSync('docker',['exec','-i','supabase_db_'+project,'psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],{
  input:"insert into adiguncabinlighting_private.account_worker_key(proof_hash) values(decode('"+digest+"','hex')); notify pgrst,'reload schema';"
});
const env={
  SUPABASE_URL:'http://127.0.0.1:54321',SUPABASE_PUBLISHABLE_KEY:key,
  ACCOUNT_SECRET:randomBytes(32).toString('hex'), ACCOUNT_RPC_PROOF:proof,
  ACCOUNT_LIMITER:{limit:async()=>({success:true})},PRIVATE_WORKSPACE_ENABLED:'true'
};
const jar=new Map();
async function request(body){
  const cookie=[...jar].map(([k,v])=>k+'='+v).join('; ');
  const response=await worker.fetch(new Request(origin+'/api/account',{
    method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)
  }),env);
  assert.equal(response.status,200,'Unexpected status during '+body.step);
  for(const header of response.headers.getSetCookie()){
    const pair=header.split(';',1)[0],i=pair.indexOf('=');
    const name=pair.slice(0,i),value=pair.slice(i+1);
    if(value)jar.set(name,value);else jar.delete(name);
  }
  return response.json();
}
const seen=new Set();
async function mail(path){
  const response=await fetch('http://127.0.0.1:54324/api/v1/'+path,{redirect:'error'});
  assert.ok(response.ok);
  return response.json();
}
async function authenticate(person,mode){
  await delay(1100);
  const challenge=await request({step:'begin',mode,...person});
  assert.equal(challenge.step,'verify');
  for(let i=0;i<50;i++){
    const message=(await mail('messages')).messages.find(m=>!seen.has(m.ID)&&m.To.some(t=>t.Address===person.email));
    if(!message){await delay(200);continue;}
    seen.add(message.ID);
    const detail=await mail('message/'+encodeURIComponent(message.ID));
    if(!detail.HTML?.includes('<strong>')) {
        const format = (detail.HTML||'').includes('href=') ? 'link-only' : detail.HTML ? 'other-html' : 'no-html';
      throw Error('Disposable mail format: '+format);
    }
    const code=detail.HTML?.match(/<strong>\s*(\d{6,10})\s*<\/strong>/i)?.[1];
    assert.ok(code,'Expected numeric test code');
    const result=await request({step:'verify',code,challengeId:challenge.challengeId});
    assert.equal(result.step,{'sign-in':'signed-in',register:'registered','reset-password':'password-reset'}[mode]);
    if(mode!=='sign-in')assert.ok(!result.session&&!result.user);
    return result;
  }
  throw Error('No matching message in disposable inbox');
}
const person=()=>({email:'cabinlighting-'+randomUUID()+'@example.com',password:randomUUID()});
const a=person(),b=person();
const session=()=>request({step:'session'});
const workspace=async(id,payload)=>{
  const reply=await request({step:'workspace',expectedUserId:id,payload});
  assert.equal(reply.step,'workspace');
  return reply.data;
};
async function logout(){
  assert.equal((await request({step:'sign-out'})).step,'signed-out');
  assert.equal((await session()).step,'signed-out');
}
await authenticate(a,'register');
assert.equal((await session()).step,'signed-out');
const owner=(await authenticate(a,'sign-in')).user.id;
assert.ok(owner);
assert.equal((await session()).user.id,owner);
const profile={displayName:'Cabin author',avatar:''};
assert.equal((await workspace(owner,{operation:'profile-save',...profile})).saved,true);
const document=JSON.parse(JSON.stringify({
  kind:'AdigunCabinLightingProject',schemaVersion:1,projectId:randomUUID(),
  state:{projectName:'Test cabin',zones:makeDefaultZones(),scenes:PRESETS,activeSceneId:PRESETS[0].id,
    selectedZoneId:'ceiling',intensity:72,cabinConfig:DEFAULT_CABIN_CONFIG,aircraftMeshId:'g650er'}
}));
const row=await workspace(owner,{operation:'project-save',document});
assert.ok(row.id);
document.state.projectName='Renamed cabin';
document.state.intensity=48;
const updated=await workspace(owner,{operation:'project-save',document,id:row.id,revision:row.revision});
assert.equal(updated.revision,row.revision+1);
await logout();
await authenticate(b,'register');
const other=(await authenticate(b,'sign-in')).user.id;
assert.ok(other&&owner!==other);
assert.deepEqual(await workspace(other,{operation:'profile-read'}),{displayName:'',avatar:''});
assert.deepEqual(await workspace(other,{operation:'project-list'}),[]);
assert.equal(await workspace(other,{operation:'project-read',id:row.id}),null);
await logout();
a.password=randomUUID();
await authenticate(a,'reset-password');
assert.equal((await session()).step,'signed-out');
assert.equal((await authenticate(a,'sign-in')).user.id,owner);
assert.deepEqual(await workspace(owner,{operation:'profile-read'}),profile);
assert.deepEqual((await workspace(owner,{operation:'project-read',id:row.id})).document,document);
await logout();
assert.equal(seen.size,6);
console.log('PASS local CabinLighting mail, recovery, A/B/A ownership and native cabin + profile');
