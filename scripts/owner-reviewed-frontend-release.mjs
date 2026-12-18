// Product-local exact-source approval for this reviewed frontend increment only.
// This does not mark the canonical release gates passed or certify account services.
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve,relative,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {inspectReleaseGate} from './product-release-gate.mjs';
const recordPath='development/owner-reviewed-frontend-release.json';
export function sourcePaths(root=process.cwd()) {return execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(p=>p&&p!==recordPath&&!p.startsWith('dist/')&&!p.startsWith('.openai/')).sort();}
export function sourceDigest(paths,root=process.cwd()) {const hash=createHash('sha256');for(const path of paths){if(typeof path!=='string'||isAbsolute(path)||path.split(/[\\/]/).includes('..'))throw Error('Nonlocal path');const target=realpathSync(resolve(root,path)),rel=relative(realpathSync(root),target);if(isAbsolute(rel)||rel.startsWith('..')||!statSync(target).isFile())throw Error('Nonlocal file');hash.update(path+'\0');hash.update(readFileSync(target));}return hash.digest('hex');}
export function inspectReviewedFrontend(record,gate,{root=process.cwd()}={}) {
 const canonical=inspectReleaseGate(gate,{root}),pending=[...canonical.pending].sort();let allowed=false;
 try {const actual=sourcePaths(root);if(!Array.isArray(record.files)||!record.files.length||new Set(record.files).size!==record.files.length||JSON.stringify(record.files)!==JSON.stringify(actual))throw Error('Source inventory differs');if(!Array.isArray(record.acceptedPendingGates)||new Set(record.acceptedPendingGates).size!==record.acceptedPendingGates.length)throw Error('Pending set missing/duplicated');allowed=canonical.errors.length===0&&record.product==='AdigunCabinLighting'&&gate.product==='AdigunCabinLighting'&&record.authorization==='owner-delegated-root-approved-cabin-cinematic-frontend-v1'&&record.sourceDigest===sourceDigest(record.files,root)&&JSON.stringify(pending)===JSON.stringify([...record.acceptedPendingGates].sort());}catch{allowed=false;}
 return {ownerReviewedFrontendReleaseAllowed:allowed,canonicalReleaseGatePassed:canonical.releaseAllowed,pendingEvidenceStillUnverified:pending,scope:'Exact reviewed AdigunCabinLighting frontend/media source only. No account/backend/hardware service change or certification; original Studio/auth preserved.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{const result=inspectReviewedFrontend(JSON.parse(readFileSync(recordPath)),JSON.parse(readFileSync('development/release-gate.json')));console.log(JSON.stringify(result,null,2));if(!result.ownerReviewedFrontendReleaseAllowed)process.exitCode=1;}catch(error){console.error('Reviewed frontend record unavailable: '+error.message);process.exitCode=1;}}
