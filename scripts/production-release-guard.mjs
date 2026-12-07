import assert from 'node:assert/strict';
import process from 'node:process';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const SHA=/^[a-f0-9]{40}$/;
export function trustedRun(run,repository,sha){
  return run?.name==='CI' && run.path==='.github/workflows/ci.yml' && run.event==='push' && run.conclusion==='success' && run.head_branch==='main' && run.head_repository?.full_name===repository && run.head_sha===sha;
}
export function requestedRelease(event,context){
  assert.match(context.repository??'',/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/);
  assert.equal(context.ref,'refs/heads/main','Only main can publish');
  const sha=context.eventName==='workflow_run'?event.workflow_run?.head_sha:context.sha;
  assert.match(sha??'',SHA,'A complete source SHA is required');
  if(context.eventName==='workflow_run')assert.ok(trustedRun(event.workflow_run,context.repository,sha),'Only successful trusted main push CI can publish');
  else assert.equal(context.eventName,'workflow_dispatch','Unsupported deployment event');
  return sha;
}
export async function assertCurrentValidatedRelease({event,context,checkoutSHA,readAPI}){
  const sha=requestedRelease(event,context);
  assert.equal(checkoutSHA,sha,'Checkout must be the exact validated source');
  const current=await readAPI(`/repos/${context.repository}/git/ref/heads/main`);
  assert.equal(current?.object?.type,'commit','Current main identity unavailable');
  assert.equal(current.object.sha,sha,'Refuse superseded source');
  if(context.eventName==='workflow_dispatch'){
    const result=await readAPI(`/repos/${context.repository}/actions/runs?head_sha=${sha}&event=push&status=success&per_page=100`);
    assert.ok(Array.isArray(result?.workflow_runs)&&result.workflow_runs.some(run=>trustedRun(run,context.repository,sha)),'Main source must first pass complete native CI');
  }
  return sha;
}
async function main(){
  const context={eventName:process.env.GITHUB_EVENT_NAME,ref:process.env.GITHUB_REF,repository:process.env.GITHUB_REPOSITORY,sha:process.env.GITHUB_SHA};
  const event=JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
  assert.ok(process.env.GH_TOKEN,'Read-only GitHub token required');
  assert.equal(process.env.GITHUB_API_URL,'https://api.github.com','Unexpected API origin');
  const readAPI=async path=>{
    const response=await globalThis.fetch(`https://api.github.com${path}`,{headers:{Authorization:`Bearer ${process.env.GH_TOKEN}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:globalThis.AbortSignal.timeout(15000)});
    assert.equal(response.status,200,'Unable to verify current validated source');return response.json();
  };
  const sha=await assertCurrentValidatedRelease({event,context,checkoutSHA:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),readAPI});
  process.stdout.write(`Verified current main source ${sha} and trusted complete native CI.\n`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{process.stderr.write('Production source verification failed; no publication is permitted.\n');process.exitCode=1});
