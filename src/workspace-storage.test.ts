import {describe,it,expect,vi} from 'vitest';
import {createWorkspaceScope,currentWorkspaceScope,activateVerifiedWorkspace,consentToCurrentGuest} from './workspace-storage';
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
