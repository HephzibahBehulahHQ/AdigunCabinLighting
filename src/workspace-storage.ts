// Verified-account browser data never shares the old unassigned storage keys.
export type WorkspaceScope = {
  readonly owner: string | null;readonly loginNonce:string|null; readonly prefix: string; readonly instance: string;
  active: boolean; snapshot: unknown;
  read: (key: string) => string | null; write: (key: string, value: string) => void;
};
const memoryRecovery=new Map<string,string>();
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
export function createWorkspaceScope(owner: string | null, storage: () => StorageLike = () => localStorage,loginNonce:string|null=null): WorkspaceScope {
  if (owner !== null && (!owner || owner.length > 200)) throw new Error('Invalid verified owner');
  const instance = crypto.randomUUID();
  const prefix = 'adiguncabinlighting/workspace-v2/' + (owner ? 'user/' + encodeURIComponent(owner) : 'guest-document/' + instance) + '/';
  const scope: WorkspaceScope = {
    owner, loginNonce, prefix, instance, active: true, snapshot: null,
    read(key) { if (!scope.active) return null; if(owner&&key==='recovery-v1'&&memoryRecovery.has(owner))return memoryRecovery.get(owner)!; try { return storage().getItem(prefix + key); } catch { return null; } },
    write(key, value) { if (!scope.active) throw new Error('Account workspace changed'); try{storage().setItem(prefix+key,value);if(owner&&key==='recovery-v1')memoryRecovery.delete(owner);}catch(error){if(owner&&key==='recovery-v1')memoryRecovery.set(owner,value);throw error;} },
  };
  return scope;
}
export type GuestAdoptionConsent = { readonly scope: WorkspaceScope; readonly expiresAt: number; used: boolean };
export function consentToCurrentGuest(): GuestAdoptionConsent | null {
  return !current.owner && current.active && current.snapshot ? {scope:current,expiresAt:Date.now()+10*60_000,used:false} : null;
}
let current = createWorkspaceScope(null);
const listeners = new Set<() => void>();
export const currentWorkspaceScope = () => current;
export function subscribeWorkspaceScope(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function activateVerifiedWorkspace(owner: string | null, consent: GuestAdoptionConsent | null = null, forceGuestReset = false,loginNonce:string|null=null) {
  if (current.owner === owner && current.loginNonce===loginNonce && !(forceGuestReset && owner===null)) return current;
  const previous = current;
  if (previous.owner && previous.snapshot) { try { previous.write('recovery-v1', JSON.stringify(previous.snapshot)); } catch { /* The immutable owner retains the in-memory draft until unmount. */ } }
  const mayAdopt = consent && !consent.used && consent.scope === previous && consent.expiresAt > Date.now();
  if (consent) consent.used = true;
  previous.active = false;
  current = createWorkspaceScope(owner,undefined,loginNonce);
  // Only this fresh document's first verified account can explicitly import its pre-sign-in work.
  if (!previous.owner && owner && mayAdopt && previous.snapshot) {
    try { current.write('pending-guest-v1', JSON.stringify({owner, document: previous.instance, snapshot: previous.snapshot})); } catch { /* No durable-save claim. */ }
  }
  for (const listener of listeners) listener();
  return current;
}

export function retireVerifiedWorkspace(){return current.owner?activateVerifiedWorkspace(null):current;}

export function consentForVerifiedAttempt(consent:GuestAdoptionConsent|null,expectedChallenge:string|null,expectedEmail:string,verifiedChallenge:unknown,verifiedEmail:unknown){
 if(!consent)return null;
 if(!expectedChallenge||expectedChallenge!==verifiedChallenge||typeof verifiedEmail!=='string'||verifiedEmail.trim().toLowerCase()!==expectedEmail.trim().toLowerCase()||consent.used||consent.expiresAt<=Date.now()){consent.used=true;return null;}
 return consent;
}
