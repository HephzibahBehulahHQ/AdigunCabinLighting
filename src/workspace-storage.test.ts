import {describe,it,expect,vi} from 'vitest';
import {createWorkspaceScope,currentWorkspaceScope,activateVerifiedWorkspace,retireVerifiedWorkspace,consentToCurrentGuest,consentForVerifiedAttempt} from './workspace-storage';
describe('immutable verified-owner browser workspaces',()=>{
 it('separates stable A/B keys and fresh document-only guest scopes without reading old shared keys',()=>{const values=new Map<string,string>([['adigun-cabin-studio:v1','unknown legacy']]);const storage=()=>({getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}});const a=createWorkspaceScope('A',storage),b=createWorkspaceScope('B',storage),guest=createWorkspaceScope(null,storage),clone=createWorkspaceScope(null,storage);a.write('scene','A private');expect(b.read('scene')).toBeNull();expect(guest.read('scene')).toBeNull();expect(clone.prefix).not.toBe(guest.prefix);expect(createWorkspaceScope('A',storage).read('scene')).toBe('A private');expect(values.get('adigun-cabin-studio:v1')).toBe('unknown legacy');});
 it('invalidated old callbacks cannot write under any current account',()=>{const values=new Map<string,string>();const scope=createWorkspaceScope('A',()=>({getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);}}));scope.active=false;expect(()=>scope.write('scene','stale')).toThrow('Account workspace changed');expect(scope.read('scene')).toBeNull();expect(values.size).toBe(0);});
});

it('guest adoption is deliberate, one attempt only, and never shared with the next account',()=>{
 const values=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)});
 try{
 activateVerifiedWorkspace(null);const guest=currentWorkspaceScope();guest.snapshot={projectId:'guest',state:{name:'own document'}};const consent=consentToCurrentGuest();expect(consent).not.toBeNull();
 const a=activateVerifiedWorkspace('verified-A',consent);expect(a.read('pending-guest-v1')).toContain('own document');expect(guest.active).toBe(false);expect(consent?.used).toBe(true);
 activateVerifiedWorkspace(null);const b=activateVerifiedWorkspace('verified-B',consent);expect(b.read('pending-guest-v1')).toBeNull();expect(b.read('recovery-v1')).toBeNull();
 activateVerifiedWorkspace(null);const nextGuest=currentWorkspaceScope();nextGuest.snapshot={projectId:'next',state:{name:'another'}};const expired=consentToCurrentGuest()!;Object.assign(expired,{expiresAt:0});expect(activateVerifiedWorkspace('verified-C',expired).read('pending-guest-v1')).toBeNull();
 }finally{activateVerifiedWorkspace(null);vi.unstubAllGlobals();}
});

it('guest consent requires the same verified email and challenge, not a swapped or resumed attempt',()=>{
 const scope=createWorkspaceScope(null),fresh=()=>({scope,expiresAt:Date.now()+10000,used:false});
 const consent=fresh();expect(consentForVerifiedAttempt(consent,'challenge-A','a@example.test','challenge-A','A@example.test')).toBe(consent);
 for(const [challenge,email] of [['challenge-B','a@example.test'],['challenge-A','b@example.test'],[undefined,'a@example.test']]){const value=fresh();expect(consentForVerifiedAttempt(value,'challenge-A','a@example.test',challenge,email)).toBeNull();expect(value.used).toBe(true);}
 expect(consentForVerifiedAttempt(null,'challenge-A','a@example.test','challenge-A','a@example.test')).toBeNull();
 const failed=fresh();failed.used=true;expect(consentForVerifiedAttempt(failed,'challenge-A','a@example.test','challenge-A','a@example.test')).toBeNull();
});


it('fresh entry retires only verified owners and preserves owner memory recovery when storage is full',()=>{
 vi.stubGlobal('localStorage',{getItem:()=>null,setItem:()=>{throw new DOMException('Full','QuotaExceededError');}});
 try{
 const a=activateVerifiedWorkspace('quota-owner-A');a.snapshot={projectId:'private-A',state:{name:'A only'}};
 const guest=retireVerifiedWorkspace();expect(a.active).toBe(false);expect(guest.owner).toBeNull();expect(guest.read('recovery-v1')).toBeNull();guest.snapshot={projectId:'current-guest'};expect(retireVerifiedWorkspace()).toBe(guest);expect(guest.snapshot).toEqual({projectId:'current-guest'});
 const b=activateVerifiedWorkspace('quota-owner-B');expect(b.read('recovery-v1')).toBeNull();retireVerifiedWorkspace();expect(activateVerifiedWorkspace('quota-owner-A').read('recovery-v1')).toContain('A only');
 }finally{retireVerifiedWorkspace();vi.unstubAllGlobals();}
});

it('a different login nonce for the same verified owner invalidates the old immutable scope',()=>{
 const first=activateVerifiedWorkspace('nonce-owner',null,false,'login-one');const second=activateVerifiedWorkspace('nonce-owner',null,false,'login-two');expect(first.active).toBe(false);expect(second.instance).not.toBe(first.instance);expect(second.prefix).toBe(first.prefix);expect(second.loginNonce).toBe('login-two');retireVerifiedWorkspace();
});
