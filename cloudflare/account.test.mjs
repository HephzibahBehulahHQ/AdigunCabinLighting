import assert from "node:assert/strict";
import { test, mock } from "node:test";
import worker from "./account.mjs";

const origin = "https://preview.example.com";
const email = "reader@example.com";
const password = "An CabinLighting-only password";
const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "test-key",
  ACCOUNT_SECRET: "test-encryption-key",
  ACCOUNT_RPC_PROOF: "test-rpc-proof",
  ACCOUNT_LIMITER: { limit: async () => ({ success: true }) },
};

function post(data, cookie = "", from = origin) {
  return worker.fetch(
    new Request(origin + "/api/account", {
      method: "POST",
      headers: {
        Origin: from,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    }),
    env,
  );
}
const challenges=new Map();
const begin = async(mode,value=password)=>{const response=await post({step:'begin',mode,email,password:value});if(response.ok){const packet=await response.clone().json();if(packet.step==='verify')challenges.set(cookieFrom(response),packet.challengeId);}return response;};
const verify = (cookie, code = "123456") =>
  post({ step: "verify", code,challengeId:challenges.get(cookie) }, cookie);
const cookieFrom = (response) =>
  response.headers.get("Set-Cookie").split(";")[0];

test("product registration and every sign-in require email OTP before releasing a session", async () => {
  let account;
  let sent = 0;
  const mocked = mock.method(globalThis, "fetch", async (url, init) => {
    const payload = JSON.parse(init.body);
    if (url.pathname === "/auth/v1/otp") {
      assert.equal(url.searchParams.get("redirect_to"), origin);
      assert.equal(payload.email, email);
      assert.equal(payload.create_user, !account);
      sent++;
      return Response.json({});
    }
    if (url.pathname === "/auth/v1/verify") {
      assert.equal(payload.email, email);
      if (payload.token !== "123456") return Response.json({}, { status: 403 });
      return Response.json({
        access_token: "auth-access",
        refresh_token: "auth-refresh",
        user: { id: "test", email, email_confirmed_at: "2026-11-22" },
      });
    }
    assert.equal(init.headers["Content-Profile"], "public");
    assert.equal(payload.worker_proof, env.ACCOUNT_RPC_PROOF);
    assert.match(payload.password_proof, /^[a-f0-9]{64}$/);
    if (url.pathname.endsWith("/adiguncabinlighting_check_product_password")) {
      assert.equal(init.headers.Authorization, undefined);
      return Response.json(account === payload.password_proof);
    }
    assert.equal(init.headers.Authorization, "Bearer auth-access");
    if (url.pathname.endsWith("/adiguncabinlighting_activate_product_account")) {
      account = payload.password_proof;
      return Response.json(true);
    }
    if (url.pathname.endsWith("/adiguncabinlighting_reset_product_password")) {
      account = payload.password_proof;
      return Response.json(true);
    }
    assert.ok(url.pathname.endsWith("/adiguncabinlighting_verify_product_session"));
    return Response.json(account === payload.password_proof);
  });
  try {
    assert.equal(
      (await post({ step: "begin" }, "", "https://another-product.example.com"))
        .status,
      403,
    );
    assert.equal((await begin("sign-in")).status, 401);
    assert.equal(sent, 0);
    assert.equal((await verify("")).status, 400);

    const crossOrigin = await post(
      { step: "begin", mode: "register", email, password },
      "",
      "https://other.example.com",
    );
    assert.equal(crossOrigin.status, 403);
    const registration = await begin("register");
    assert.equal((await registration.json()).step,"verify");
    assert.match(
      registration.headers.get("Set-Cookie"),
      /Secure; HttpOnly; SameSite=Lax/,
    );
    assert.equal(account, undefined);
    const challenge = cookieFrom(registration);
    const tampered =
      challenge.slice(0, -1) + (challenge.endsWith("0") ? "1" : "0");
    assert.equal((await verify(tampered)).status, 400);
    assert.equal((await verify(challenge, "000000")).status, 401);
    const activated = await verify(challenge);
    assert.deepEqual(await activated.json(), { step: "registered" });
    assert.ok(account);

    assert.equal((await begin("sign-in", "An unrelated password")).status, 401);
    assert.equal(sent, 1);
    const login = await begin("sign-in");
    assert.equal((await login.json()).step,"verify");
    assert.equal(sent, 2);
    const signedIn = await verify(cookieFrom(login));
    assert.equal(signedIn.headers.get("Cache-Control"), "no-store");
    assert.match(signedIn.headers.get("Set-Cookie"), /Max-Age=0/);
    assert.deepEqual(await signedIn.json(), {
      step: "signed-in", remainingMs: 43200000,challengeId:challenges.get(cookieFrom(login)),loginNonce:challenges.get(cookieFrom(login)),user:{id:"test",is_anonymous:false,email},
    });
    const replacement = "New product password 222";
    const recovery = await begin("reset-password", replacement);
    assert.equal((await recovery.json()).step,"verify");
    assert.equal((await verify(cookieFrom(recovery), "000000")).status, 401);
    assert.deepEqual(await (await verify(cookieFrom(recovery))).json(), {
      step: "password-reset",
    });
    assert.equal((await begin("sign-in")).status, 401);
    assert.equal((await begin("sign-in", replacement)).status, 200);
  } finally {
    mocked.mock.restore();
  }
});

test("guest cookies retain one immutable four-minute deadline without Supabase", async () => {
  let now = 1_800_000_000_000;
  const clock = mock.method(Date, "now", () => now);
  try {
    const opened = await post({ step: "guest", allowStart: true });
    assert.equal(opened.headers.get("Cache-Control"), "no-store");
    assert.match(
      opened.headers.get("Set-Cookie"),
      /^__Host-adiguncabinlighting-trial=.*; Secure; HttpOnly; SameSite=Lax$/,
    );
    assert.deepEqual(await opened.json(), {
      step: "guest",
      remainingMs: 240000,
    });
    const saved = cookieFrom(opened);
    now += 239999;
    const resumed = await post({ step: "guest", allowStart: true }, saved);
    assert.deepEqual(await resumed.json(), { step: "guest", remainingMs: 1 });
    assert.equal(resumed.headers.get("Set-Cookie"), null);
    now++;
    assert.deepEqual(
      await (await post({ step: "guest", allowStart: true }, saved)).json(),
      { step: "guest", remainingMs: 0 },
    );
    assert.deepEqual(
      await (await post({ step: "guest", allowStart: false })).json(),
      { step: "guest", remainingMs: 0 },
    );
    assert.deepEqual(
      await (
        await post(
          { step: "guest", allowStart: true },
          "__Host-adiguncabinlighting-trial=invalid",
        )
      ).json(),
      { step: "guest", remainingMs: 0 },
    );
  } finally {
    clock.mock.restore();
  }
});


// Durable product sessions use the existing registry; no provider users are created.
const sessionOrigin='https://cabin.example.invalid';
const sessionEnv={PRIVATE_WORKSPACE_ENABLED:'true',SUPABASE_URL:'https://synthetic.supabase.invalid',SUPABASE_PUBLISHABLE_KEY:'fixture-publishable',ACCOUNT_SECRET:'fixture-encryption-key',ACCOUNT_RPC_PROOF:'fixture-worker-proof',ACCOUNT_LIMITER:{limit:async()=>({success:true})}};
const postSession=(body,cookie='',overrides={})=>worker.fetch(new Request(sessionOrigin+'/api/account',{method:'POST',headers:{Origin:sessionOrigin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)}),{...sessionEnv,...overrides});
function sessionCookies(response){return response.headers.getSetCookie().map(s=>s.split(';')[0]).filter(s=>!s.endsWith('='));}
async function fixture(run,options={}){
 let now=1800000000000,allowed=true,expiredAccess=false,refreshes=0,rpcCalls=0;
 const clock=mock.method(Date,'now',()=>now);
 const fetcher=mock.method(globalThis,'fetch',async(url,init)=>{
  const body=JSON.parse(init.body);
  if(url.pathname==='/auth/v1/otp')return Response.json({});
  if(url.pathname==='/auth/v1/verify')return Response.json({access_token:'access-v1',refresh_token:'refresh-v1',user:{id:'fixture-user',email:'designer@synthetic.invalid',email_confirmed_at:'2026-12-01'}});
  if(url.pathname==='/auth/v1/token'){refreshes++;assert.equal(url.searchParams.get('grant_type'),'refresh_token');assert.deepEqual(body,{refresh_token:'refresh-v1'});return Response.json({access_token:'access-v2',refresh_token:'refresh-v2',user:{id:options.swapSubject?'different-user':'fixture-user',email_confirmed_at:'2026-12-01',is_anonymous:false}});}
  if(url.pathname.endsWith('_has_verified_product_session')){rpcCalls++;assert.deepEqual(body,{},'native zero-argument RPC must not receive worker proof');assert.equal(init.headers['Content-Profile'],'public');assert.equal(init.headers.Authorization,'Bearer '+(refreshes?'access-v2':'access-v1'));if(options.unavailable)return Response.json({}, {status:503});if(expiredAccess&&!refreshes)return Response.json({}, {status:401});return Response.json(allowed);}
  if(url.pathname.endsWith('_revoke_product_session')){assert.deepEqual(body,{});allowed=false;return Response.json(true);}
  if(url.pathname.endsWith('_private_workspace')){assert.equal(body.payload.expectedOwner,'fixture-user');return Response.json({owner:body.payload.expectedOwner});}
  assert.equal(body.worker_proof,sessionEnv.ACCOUNT_RPC_PROOF);return Response.json(true);
 });
 try{
  const begin=await postSession({step:'begin',mode:'sign-in',email:'designer@synthetic.invalid',password:'Product-only fixture pass123'});
  const challengeId=(await begin.clone().json()).challengeId;
  const verified=await postSession({step:'verify',code:'123456',challengeId},sessionCookies(begin).join('; '));
  assert.equal(verified.status,200);assert.deepEqual(await verified.clone().json(),{step:'signed-in',remainingMs:43200000,challengeId,loginNonce:challengeId,user:{id:'fixture-user',is_anonymous:false,email:'designer@synthetic.invalid'}});
  const durable=sessionCookies(verified).find(c=>c.startsWith('__Host-adiguncabinlighting-session='));assert.ok(durable);
  assert.ok(durable.length<3900);assert.ok(!durable.includes('access-v1'));assert.match(verified.headers.getSetCookie().find(s=>s.startsWith('__Host-adiguncabinlighting-session=')),/Secure; HttpOnly; SameSite=Lax/);
  await run({durable,nonce:challengeId,advance:ms=>now+=ms,revoke:()=>allowed=false,expireAccess:()=>expiredAccess=true,counts:()=>({refreshes,rpcCalls})});
 }finally{fetcher.mock.restore();clock.mock.restore();}
}
test('registered cookie restores across reload/reentry without starting or renewing guest lease',()=>fixture(async({durable,nonce,advance})=>{
 advance(60000);const response=await postSession({step:'guest',allowStart:true},durable);assert.deepEqual(await response.json(),{step:'signed-in',remainingMs:43140000,loginNonce:nonce,user:{id:'fixture-user',is_anonymous:false}});assert.equal(response.headers.get('Set-Cookie'),null);advance(60000);assert.deepEqual(await(await postSession({step:'session'},durable)).json(),{step:'signed-in',remainingMs:43080000,loginNonce:nonce,user:{id:'fixture-user',is_anonymous:false}});
}));
test('absolute server session expires and cannot be renewed by refresh or guest entry',()=>fixture(async({durable,nonce,advance,counts})=>{
 advance(43200000);const response=await postSession({step:'guest',allowStart:true},durable);assert.deepEqual(await response.json(),{step:'signed-out'});assert.match(response.headers.get('Set-Cookie'),/session=;.*Max-Age=0/);assert.deepEqual(counts(),{refreshes:0,rpcCalls:0});
}));
test('provider token refresh retains original absolute deadline and verifies exact native membership',()=>fixture(async({durable,nonce,advance,expireAccess,counts})=>{
 advance(3600000);expireAccess();const response=await postSession({step:'session'},durable);assert.deepEqual(await response.clone().json(),{step:'signed-in',remainingMs:39600000,loginNonce:nonce,user:{id:'fixture-user',is_anonymous:false}});assert.deepEqual(counts(),{refreshes:1,rpcCalls:2});assert.match(response.headers.get('Set-Cookie'),/Max-Age=39600;/);assert.ok(!JSON.stringify(await response.clone().json()).includes('access'));
}));
test('revoked product session fails closed without refreshing provider or creating a new trial',()=>fixture(async({durable,nonce,revoke,counts})=>{
 revoke();const response=await postSession({step:'guest',allowStart:true},durable);assert.deepEqual(await response.json(),{step:'signed-out'});assert.deepEqual(counts(),{refreshes:0,rpcCalls:1});
}));
test('tampered/wrong-key sessionCookies fail closed before provider requests',()=>fixture(async({durable,nonce,counts})=>{
 const at=durable.indexOf('=')+1;const changed=durable.slice(0,at)+(durable[at]==='A'?'B':'A')+durable.slice(at+1);for(const c of[changed,durable]){const r=await postSession({step:'session'},c,c===durable?{ACCOUNT_SECRET:'other-product-key'}:{});assert.deepEqual(await r.json(),{step:'signed-out'});}assert.deepEqual(counts(),{refreshes:0,rpcCalls:0});
}));
test('provider outages preserve encrypted cookie but do not grant an unverified session',()=>fixture(async({durable,nonce})=>{
 const r=await postSession({step:'session'},durable);assert.equal(r.status,503);assert.equal(r.headers.get('Set-Cookie'),null);assert.deepEqual(await r.json(),{error:'account-unavailable'});
},{unavailable:true}));
test('refresh cannot switch the verified subject',()=>fixture(async({durable,nonce,expireAccess,counts})=>{expireAccess();assert.deepEqual(await(await postSession({step:'session'},durable)).json(),{step:'signed-out'});assert.deepEqual(counts(),{refreshes:1,rpcCalls:1});},{swapSubject:true}));
test('session probe never creates a guest or contacts the provider without a durable cookie',async()=>{const f=mock.method(globalThis,'fetch',()=>{throw Error('Unexpected provider request');});try{const r=await postSession({step:'session'});assert.deepEqual(await r.json(),{step:'signed-out'});assert.equal(r.headers.get('Set-Cookie'),null);}finally{f.mock.restore();}});

test('product sign-out clears only its durable browser cookie without provider-wide logout or guest renewal',async()=>{
 const intercepted=mock.method(globalThis,'fetch',()=>{throw Error('No provider logout or user mutation allowed');});
 try{const response=await postSession({step:'sign-out'});assert.deepEqual(await response.json(),{step:'signed-out'});assert.match(response.headers.get('Set-Cookie'),/^__Host-adiguncabinlighting-session=;.*Max-Age=0/);assert.ok(!response.headers.get('Set-Cookie').includes('-trial'));}finally{intercepted.mock.restore();}
});

test('private workspace requires verified sealed subject and rejects stale initiating owner',()=>fixture(async({durable,nonce,revoke})=>{
 let response=await postSession({step:'workspace',expectedUserId:'other-user',payload:{operation:'project-list'}},durable);assert.equal(response.status,409);
 response=await postSession({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:'different-login',payload:{operation:'project-list'}},durable);assert.equal(response.status,409);
 response=await postSession({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list',expectedOwner:'forged-user'}},durable);assert.deepEqual(await response.json(),{step:'workspace',data:{owner:'fixture-user'}});
 revoke();response=await postSession({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list'}},durable);assert.equal((await response.json()).step,'signed-out');
}));
test('product logout revokes its own verified session and prevents sealed cookie replay',()=>fixture(async({durable,nonce})=>{
 const response=await postSession({step:'sign-out',expectedUserId:'fixture-user',expectedLoginNonce:nonce},durable);assert.equal(response.status,200);assert.equal((await response.json()).step,'signed-out');
 assert.equal((await(await postSession({step:'session'},durable)).json()).step,'signed-out');
}));
test('local logout deny fence rejects workspace use before provider access',async()=>{
 const response=await postSession({step:'workspace',expectedUserId:'A',payload:{operation:'project-list'}},'__Host-adiguncabinlighting-local-logout=1');assert.equal(response.status,401);
});

test('workspace refresh persists renewed sealed cookie without exposing token payload',()=>fixture(async({durable,nonce,expireAccess})=>{
 expireAccess();const response=await postSession({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list'}},durable);assert.equal(response.status,200);assert.match(response.headers.get('Set-Cookie'),/session=/);assert.ok(!JSON.stringify(await response.json()).includes('access-v2'));
}));

test('swapped cross-tab challenge is rejected before provider verification',async()=>{
 let verifies=0;const intercepted=mock.method(globalThis,'fetch',async(url)=>{if(url.pathname==='/auth/v1/verify')verifies++;return Response.json(true);});
 try{const first=await begin('register');const second=await begin('register');const firstId=(await first.clone().json()).challengeId;const secondId=(await second.clone().json()).challengeId;assert.notEqual(firstId,secondId);const response=await post({step:'verify',challengeId:firstId,code:'123456'},cookieFrom(second));assert.equal(response.status,400);assert.equal(verifies,0);}finally{intercepted.mock.restore();}
});


test('new private paths default closed and capability never bypasses verified membership',async()=>{const nonce='unverified';
 const denied=await postSession({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list'}},'',{PRIVATE_WORKSPACE_ENABLED:undefined});assert.equal(denied.status,503);assert.deepEqual(await denied.json(),{error:'private-workspace-not-enabled'});
 assert.deepEqual(await(await postSession({step:'capabilities'},'',{PRIVATE_WORKSPACE_ENABLED:undefined})).json(),{privateWorkspaceEnabled:false});
 assert.deepEqual(await(await postSession({step:'capabilities'})).json(),{privateWorkspaceEnabled:true});
 assert.equal((await postSession({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list'}})).status,401);
});
test('counted data categories retain auth caps and independent bounded logout',()=>fixture(async({durable,nonce})=>{
 const counts=new Map();const limiter={limit:async({key})=>{const n=(counts.get(key)||0)+1;counts.set(key,n);return{success:n<=10};}};const send=body=>postSession(body,durable,{ACCOUNT_LIMITER:limiter});
 for(let n=0;n<6;n++){assert.equal((await send({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list'}})).status,200);assert.equal((await send({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'profile-read'}})).status,200);}
 for(let n=0;n<4;n++)assert.equal((await send({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list'}})).status,200);
 assert.equal((await send({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'project-list'}})).status,429);
 for(let n=0;n<10;n++)assert.equal((await send({step:'begin'})).status,400);
 assert.equal((await send({step:'begin'})).status,429);
 assert.equal((await send({step:'sign-out',expectedUserId:'fixture-user',expectedLoginNonce:nonce})).status,200);
 assert.equal((await(await send({step:'workspace',expectedUserId:'fixture-user',expectedLoginNonce:nonce,payload:{operation:'profile-read'}})).json()).step,'signed-out');
 for(let n=0;n<9;n++)assert.equal((await send({step:'sign-out',expectedUserId:'fixture-user',expectedLoginNonce:nonce})).status,200);
 assert.equal((await send({step:'sign-out',expectedUserId:'fixture-user',expectedLoginNonce:nonce})).status,429);
}));

test('logout mutation is bound to the initiating stable owner and exact login nonce',()=>fixture(async({durable,nonce})=>{
 for(const body of [{step:'sign-out',expectedUserId:'another-user',expectedLoginNonce:nonce},{step:'sign-out',expectedUserId:'fixture-user',expectedLoginNonce:'old-login'}]){const response=await postSession(body,durable);assert.equal(response.status,409);assert.equal(response.headers.get('Set-Cookie'),null);}
 assert.equal((await(await postSession({step:'session'},durable)).json()).step,'signed-in');
}));
