import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {requiredGates} from './product-release-gate.mjs';
import {inventory,check,product,scope} from './cabin-account-source.mjs';

test('Cabin account review requires exact clean ancestor, pending evidence and both private flags off',t=>{
  const root=mkdtempSync(join(tmpdir(),'cabin-review-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  const commit=()=>{git('add','.');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','fixture');return git('rev-parse','HEAD');};
  git('init','-q');
  const flag=join(root,'wrangler.toml');
  writeFileSync(flag,'PRIVATE_WORKSPACE_ENABLED = "false"\n[env.production.vars]\nPRIVATE_WORKSPACE_ENABLED = "false"\n');
  const gate={product,schemaVersion:1,gates:requiredGates.map(id=>({id,status:'pending',verification:'manual',note:'Pending'}))};
  const record={product,scope,reviewer:'/root',decision:'approved',reviewedAt:new Date().toISOString(),commit:commit(),digest:inventory(root,'HEAD'),pending:[...requiredGates].sort()};
  assert.equal(check(record,gate,root).approved,true);
  for(const delta of [{product:'Other'},{scope:'film'},{decision:null},{reviewer:null},{pending:[]},{commit:'0'.repeat(40)},{digest:'wrong'}]){
    assert.equal(check({...record,...delta},gate,root).approved,false);
  }
  writeFileSync(flag,'PRIVATE_WORKSPACE_ENABLED = "true"');
  assert.equal(check(record,gate,root).approved,false);
  const updated=commit();
  assert.equal(check(record,gate,root).approved,false);
  assert.equal(check({...record,commit:updated,digest:inventory(root,updated)},gate,root).approved,false);
});
