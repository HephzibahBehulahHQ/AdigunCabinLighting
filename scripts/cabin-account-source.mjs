import process from 'node:process';
import console from 'node:console';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {inspectReleaseGate,requiredGates} from './product-release-gate.mjs';

export const receipt='development/cabin-account-source.json';
export const product='AdigunCabinLighting';
export const scope='cabin-account-and-native-saving-private-off-v1';
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']});
export function inventory(root,commit){
  // Include modes, object IDs and paths. Exclude only the review record itself.
  const entries=git(root,'ls-tree','-rz',commit).split('\0').filter(line=>line&&!line.endsWith('\t'+receipt));
  if(!entries.length||entries.some(line=>!/^100(644|755) blob [a-f0-9]+\t/.test(line)))throw Error('Unexpected tracked entry');
  return createHash('sha256').update(entries.join('\0')).digest('hex');
}
export function check(record,gate,root=process.cwd()){
  const canonical=inspectReleaseGate(gate,{root});
  const pending=[...canonical.pending].sort();
  const result={product,scope,approved:false,pending,canonicalReleaseGatePassed:canonical.releaseAllowed};
  try{
    if(record.product!==product||gate.product!==product||record.scope!==scope||
       record.reviewer!=='/root'||record.decision!=='approved'||!record.reviewedAt||
       !/^[a-f0-9]{40}$/.test(record.commit)||canonical.errors.length||
       gate.gates.some(g=>g.status!=='pending')||
       JSON.stringify(pending)!==JSON.stringify([...requiredGates].sort())||
       JSON.stringify(record.pending)!==JSON.stringify(pending))return result;
    git(root,'merge-base','--is-ancestor',record.commit,'HEAD');
    git(root,'diff','--quiet','HEAD','--','.',':(exclude)'+receipt);
    if(inventory(root,record.commit)!==record.digest||inventory(root,'HEAD')!==record.digest)return result;
    const flags=readFileSync(resolve(root,'wrangler.toml'),'utf8').split('\n').filter(line=>line.includes('PRIVATE_WORKSPACE_ENABLED'));
    result.approved=flags.length===2&&flags.every(line=>line.trim()==='PRIVATE_WORKSPACE_ENABLED = "false"');
  }catch{return result;}
  return result;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const read=path=>JSON.parse(readFileSync(path,'utf8'));
  const result=check(read(receipt),read('development/release-gate.json'));
  console.log(JSON.stringify(result));
  if(!result.approved)process.exitCode=1;
}
