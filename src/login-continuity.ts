// A positive marker belongs to one verified login, never a shared signed-in bit.
export type VerifiedLogin=Readonly<{id:string;nonce:string}>;
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export const loginMarker=(nonce:string)=>'adiguncabinlighting/active-login-v4/'+nonce;
export function createLoginContinuity(storage:()=>Store=()=>localStorage,denyRestore:()=>void=()=>{document.cookie='__Host-adiguncabinlighting-local-logout=1; Path=/; Secure; SameSite=Lax; Max-Age=43200';}){
 const retired=new Set<string>();let identity:VerifiedLogin|null=null,volatile:VerifiedLogin|null=null;
 const valid=(id:unknown,nonce:unknown):id is string=>typeof id==='string'&&!!id&&id.length<=200&&typeof nonce==='string'&&!!nonce&&nonce.length<=200;
 const select=(id:string,nonce:string)=>{if(!valid(id,nonce))throw Error('Unverified login continuity');if(identity?.id!==id||identity.nonce!==nonce)identity=Object.freeze({id,nonce});return identity;};
 return {
  current:()=>identity,
  retired:(nonce:unknown)=>typeof nonce==='string'&&retired.has(nonce),
  clear(){identity=null;volatile=null;},
  select,
  remember(id:string,nonce:string){const current=select(id,nonce);volatile=null;try{storage().setItem(loginMarker(nonce),'1');if(storage().getItem(loginMarker(nonce))!=='1')volatile=current;}catch{volatile=current;}},
  restorable(id:unknown,nonce:unknown){if(!valid(id,nonce)||typeof nonce!=='string'||retired.has(nonce))return false;if(volatile&&identity===volatile&&volatile.id===id&&volatile.nonce===nonce)return true;try{return storage().getItem(loginMarker(nonce))==='1';}catch{return false;}},
  retire(nonce:unknown){if(typeof nonce!=='string'||!nonce)return;retired.add(nonce);if(identity?.nonce===nonce){identity=null;volatile=null;}try{storage().removeItem(loginMarker(nonce));if(storage().getItem(loginMarker(nonce))===null)return;}catch{/* Try retiring the existing key without allocating a new storage key. */}try{storage().setItem(loginMarker(nonce),'0');if(storage().getItem(loginMarker(nonce))==='0')return;}catch{/* The configured cookie fence also blocks restoration. */}try{denyRestore();}catch{/* This document still rejects the retired nonce. */}},
 };
}
