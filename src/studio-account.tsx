import {readPendingAccountPrompt,savePendingAccountPrompt,clearPendingAccountPrompt} from './pending-account-prompt';
import {privateWorkspaceEnabled,subscribePrivateWorkspace,setPrivateWorkspaceEnabled} from './private-workspace';
import {PrivateAccountPanel} from './private-account-panel';
import {activateVerifiedWorkspace,retireVerifiedWorkspace,currentWorkspaceScope,subscribeWorkspaceScope,consentToCurrentGuest,consentForVerifiedAttempt,type GuestAdoptionConsent} from './workspace-storage';
import {cabinProject,type CabinProjectState} from './native-project';
import { cabinAccountCopy } from './account-copy';
import { readAppLocale } from './studio-localization';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';

type Mode = 'sign-in' | 'register' | 'reset-password';
type Guest = 'checking' | 'active' | 'expired' | 'unavailable';
type ServerUser = {id:string;is_anonymous:false;email?:string};
type Reply = { step: string; error?: string; remainingMs?: number;challengeId?:string; user?:ServerUser;privateWorkspaceEnabled?:boolean };
const logoutCookie="__Host-adiguncabinlighting-local-logout";
const identitySignal = 'adiguncabinlighting-identity-v2';
function openIdentityChannel() {
  try { return new BroadcastChannel(identitySignal); } catch { return null; }
}
function notifyPeers(channel: BroadcastChannel | null) {
  try { if (channel) { channel.postMessage({type:'identity-changed'}); return; } } catch { /* use storage */ }
  // An opaque wake-up only. Identity is always restored from the server.
  try { localStorage.setItem(identitySignal, crypto.randomUUID()); } catch { /* foreground revalidation stays active */ }
}
function listenForIdentity(channel: BroadcastChannel | null, onChange: () => void) {
  const storage = (event: StorageEvent) => { if (event.key === identitySignal) onChange(); };
  channel?.addEventListener('message',onChange);
  window.addEventListener('storage',storage);
  return () => {
    channel?.removeEventListener('message',onChange);
    window.removeEventListener('storage',storage);
  };
}
let localLogout=false;
function logoutDenied(){if(localLogout)return true;try{return document.cookie.split(";").some(value=>value.trim()===logoutCookie+"=1");}catch{return true;}}
function markLogout(denied:boolean){localLogout=denied;try{document.cookie=logoutCookie+"="+(denied?"1":"")+"; Path=/; Secure; SameSite=Strict; Max-Age="+(denied?31536000:0);}catch{/* in-memory denial remains active */}}
let guestRequest: Promise<Reply> | undefined;
let guestController: AbortController | undefined;

async function request(body: object, signal?: AbortSignal): Promise<Reply> {
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  const timer = window.setTimeout(forwardAbort, 15000);
  signal?.addEventListener('abort', forwardAbort, { once: true });
  if (signal?.aborted) controller.abort();
  try {
    const response = await fetch('/api/account', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null) as Reply | null;
    if (!response.ok || !result) {
      const messages: Record<string, string> = {
        'invalid-product-credentials': 'That email and password did not match a CabinLighting account.',
        'invalid-or-expired-email-code': 'That email code is incorrect or expired.',
        'email-code-request-required': 'Request a fresh code in this tab.',
        'product-account-not-authorized': 'Could not complete this request. If you already have an account, sign in or reset your password.',
        'wait-and-retry': 'Wait before requesting another code.',
      };
      throw new Error(messages[result?.error ?? ''] ?? 'CabinLighting account service is unavailable.');
    }
    return result;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

function requestGuest() {
  if (!guestRequest) {
    guestController = new AbortController();
    guestRequest = request({ step: 'guest', allowStart: true }, guestController.signal).finally(() => { guestRequest = undefined; guestController = undefined; });
  }
  return guestRequest;
}

export function useStudioAccess() {
  // A fresh Studio mount is unverified until the server restores its actual owner.
  useState(retireVerifiedWorkspace);
  const workspace=useSyncExternalStore(subscribeWorkspaceScope,currentWorkspaceScope,currentWorkspaceScope);
  const privateEnabled=useSyncExternalStore(subscribePrivateWorkspace,privateWorkspaceEnabled,()=>false);
  useEffect(()=>{const controller=new AbortController();setPrivateWorkspaceEnabled(false);void request({step:"capabilities"},controller.signal).then(result=>{if(!controller.signal.aborted)setPrivateWorkspaceEnabled(result.privateWorkspaceEnabled===true);}).catch(()=>{if(!controller.signal.aborted)setPrivateWorkspaceEnabled(false);});return()=>{controller.abort();setPrivateWorkspaceEnabled(false);};},[]);
  const channel=useRef<BroadcastChannel|null>(null);
  useEffect(()=>{channel.current=openIdentityChannel();return()=>{channel.current?.close();channel.current=null;};},[]);
  const [guest, setGuest] = useState<Guest>('checking');
  const [sessionDeadline, setSessionDeadline] = useState(0);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [retry, setRetry] = useState(0);
  const revision = useRef(0);
  const deadlineRef = useRef(0);
  const activeCheck = useRef<AbortController | null>(null);
  const maskVersion=useRef(0);
  const [checkingIdentity,setCheckingIdentity]=useState(false);
  const startIdentityMask=useCallback(()=>{const token=++maskVersion.current;setCheckingIdentity(true);document.body.classList.add('cabin-owner-check');return token;},[]);
  const finishIdentityMask=useCallback((token:number)=>{if(token!==maskVersion.current)return;setCheckingIdentity(false);document.body.classList.remove('cabin-owner-check');},[]);
  const cancelSessionCheck = useCallback(() => {
    revision.current++;
    activeCheck.current?.abort(); activeCheck.current = null;
    if(!currentWorkspaceScope().owner)finishIdentityMask(maskVersion.current);
    if (guestController && !guestController.signal.aborted) {
      guestController.abort();
      setGuest(previous => previous === 'checking' ? 'unavailable' : previous);
    }
  }, [finishIdentityMask]);
  const signedIn = sessionDeadline > 0;
  const acceptSession = useCallback((remainingMs: unknown,user:unknown,consent:GuestAdoptionConsent|null=null,freshVerifiedSignIn=false) => {
    const identity=user as Partial<ServerUser>|undefined;
    if(!identity || typeof identity.id!=="string" || !identity.id || identity.id.length>200 || identity.is_anonymous!==false)throw new Error("Unverified account identity");
    if (typeof remainingMs !== 'number' || !Number.isInteger(remainingMs) || remainingMs <= 0 || remainingMs > 12 * 60 * 60_000) throw new Error('Invalid account session deadline');
    if(freshVerifiedSignIn)markLogout(false);
    cancelSessionCheck();clearPendingAccountPrompt();
    const changed=currentWorkspaceScope().owner!==identity.id;
    activateVerifiedWorkspace(identity.id,consent);
    if(changed&&freshVerifiedSignIn)notifyPeers(channel.current);
    setSessionEnded(false);
    deadlineRef.current = Date.now() + remainingMs;
    setSessionDeadline(deadlineRef.current);
  }, [cancelSessionCheck]);
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const startedRevision = revision.current;
    void requestGuest().then(({ step, remainingMs,user }) => {
      if (!active || startedRevision !== revision.current) return;
      if (step === 'signed-in') { if(logoutDenied()){activateVerifiedWorkspace(null);setGuest('expired');return;}acceptSession(remainingMs,user); setGuest('expired'); return; }
      if (step === 'signed-out') { retireVerifiedWorkspace();setSessionEnded(true); setGuest('expired'); return; }
      if (step !== 'guest' || typeof remainingMs !== 'number' || !Number.isInteger(remainingMs) || remainingMs < 0 || remainingMs > 240000) throw new Error('Invalid guest deadline');
      retireVerifiedWorkspace();setGuest(remainingMs > 0 ? 'active' : 'expired');
      if (remainingMs > 0) timer = window.setTimeout(() => setGuest('expired'), remainingMs);
    }).catch(() => { if (active && startedRevision === revision.current){retireVerifiedWorkspace();setGuest('unavailable');} });
    return () => { active = false; window.clearTimeout(timer); };
  }, [retry, acceptSession]);
  useEffect(() => {
    if (!sessionDeadline) return;
    const timer = window.setTimeout(() => { if (deadlineRef.current !== sessionDeadline) return; revision.current++; deadlineRef.current = 0; setSessionDeadline(0);activateVerifiedWorkspace(null); setSessionEnded(true); setGuest('expired'); }, Math.max(0, sessionDeadline - Date.now()));
    let checking = false;
    let effectCheck:AbortController|null=null;
    const recheck = async () => {
      if (checking) return;
      checking = true;
      const mask=startIdentityMask();
      if(logoutDenied()){revision.current++;deadlineRef.current=0;setSessionDeadline(0);activateVerifiedWorkspace(null);setSessionEnded(true);setGuest("expired");checking=false;finishIdentityMask(mask);return;}
      const startedRevision = revision.current;
      try {
        const controller = new AbortController();
        activeCheck.current = controller;effectCheck=controller;
        const result = await request({ step: 'session' }, controller.signal);
        if (startedRevision !== revision.current) return;
        if (result.step === 'signed-in') acceptSession(result.remainingMs,result.user);
        else { revision.current++; deadlineRef.current = 0; setSessionDeadline(0);activateVerifiedWorkspace(null); setSessionEnded(true); setGuest('expired'); }
      } catch {
        if (startedRevision === revision.current) { revision.current++; deadlineRef.current = 0; setSessionDeadline(0);activateVerifiedWorkspace(null); setSessionEnded(true); setGuest('unavailable'); }
      } finally { checking = false;finishIdentityMask(mask); }
    };
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', recheck);
    return () => { window.clearTimeout(timer); effectCheck?.abort();if(activeCheck.current===effectCheck)activeCheck.current=null; window.removeEventListener('focus', recheck); document.removeEventListener('visibilitychange', recheck); };
  }, [sessionDeadline, acceptSession,startIdentityMask,finishIdentityMask]);
  useEffect(()=>{
    const clear=(preservePrompt=false)=>{cancelSessionCheck();if(!preservePrompt)clearPendingAccountPrompt();deadlineRef.current=0;setSessionDeadline(0);activateVerifiedWorkspace(null,null,Boolean(currentWorkspaceScope().owner));setGuest('checking');return startIdentityMask();};
    const restore=async(preservePrompt=false)=>{const mask=clear(preservePrompt);const started=revision.current;if(logoutDenied()){setGuest('expired');finishIdentityMask(mask);return;}const controller=new AbortController();activeCheck.current=controller;let accepted=false;try{const reply=await request({step:'session'},controller.signal);if(started!==revision.current)return;if(reply.step==='signed-in'){acceptSession(reply.remainingMs,reply.user);accepted=true;}else{setGuest('expired');setSessionEnded(true);}}catch{if(started===revision.current)setGuest('unavailable');}finally{if(accepted||started===revision.current)finishIdentityMask(mask);}};
    const peer=()=>{void restore();};const hide=()=>{clear(true);};const show=(event:PageTransitionEvent)=>{if(event.persisted)void restore(true);};
    const detach=listenForIdentity(channel.current,peer);window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);
    return()=>{detach();window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);};
  },[acceptSession,cancelSessionCheck,startIdentityMask,finishIdentityMask]);
  return {
    workspace,privateEnabled,guest, signedIn, sessionEnded, checkingIdentity,acceptSession, cancelSessionCheck,
    signOut: async () => {
      cancelSessionCheck();clearPendingAccountPrompt();markLogout(true);deadlineRef.current=0;setSessionDeadline(0);activateVerifiedWorkspace(null);finishIdentityMask(maskVersion.current);setSessionEnded(true);setGuest("expired");notifyPeers(channel.current);
      const result = await request({ step: 'sign-out' });
      if (result.step !== 'signed-out') throw new Error('Could not sign out.');
      // Identity was cleared before the request. A late logout response must not clear a newer sign-in.
    }, locked: !signedIn && guest !== 'active',
    retryGuest: () => { revision.current++; setGuest('checking'); setRetry((count) => count + 1); },
  };
}

export function CabinAccount({
  access, close,
}: { access: ReturnType<typeof useStudioAccess>; close: () => void }) {
  const text = cabinAccountCopy(readAppLocale());
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const resume=readPendingAccountPrompt();
  const [mode, setMode] = useState<Mode>(resume?.mode??'sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [waiting, setWaiting] = useState(!!resume);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [adoptGuest,setAdoptGuest]=useState(false);
  const attempt=useRef<{controller:AbortController;consent:GuestAdoptionConsent|null;challengeId:string|null;email:string}|null>(resume?{controller:new AbortController(),consent:null,challengeId:resume.challengeId,email:''}:null);
  useEffect(()=>()=>{attempt.current?.controller.abort();if(attempt.current?.consent)attempt.current.consent.used=true;attempt.current=null;},[]);
  const resetAttempt=()=>{attempt.current?.controller.abort();if(attempt.current?.consent)attempt.current.consent.used=true;attempt.current=null;clearPendingAccountPrompt();setAdoptGuest(false);};
  useEffect(()=>{const cancel=(preservePrompt=false)=>{attempt.current?.controller.abort();if(attempt.current?.consent)attempt.current.consent.used=true;attempt.current=null;if(!preservePrompt)clearPendingAccountPrompt();const pending=preservePrompt?readPendingAccountPrompt():null;if(pending)attempt.current={controller:new AbortController(),consent:null,challengeId:pending.challengeId,email:''};setWaiting(!!pending);setBusy(false);setCode('');setPassword('');};const peer=openIdentityChannel();const peerCancel=()=>cancel();const hide=()=>cancel(true);const detach=listenForIdentity(peer,peerCancel);window.addEventListener('pagehide',hide);return()=>{detach();peer?.close();window.removeEventListener('pagehide',hide);};},[]);
  const downloadGuest=()=>{try{const snapshot=access.workspace.snapshot as {projectId:string;state:CabinProjectState}|null;if(!snapshot)return;const file=cabinProject(snapshot.projectId,snapshot.state);const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=(file.state.projectName||'CabinLighting').replace(/[<>:"/\\|?*]/g,'-')+'.adigun-cabin.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{setMessage(text.failed);}};

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    access.cancelSessionCheck();
    setBusy(true);
    try {
      if (!waiting) {
        const clicked = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const action = clicked?.value === 'register' ? 'register' : mode;
        resetAttempt();
        const started={controller:new AbortController(),consent:access.privateEnabled&&action==='sign-in'&&adoptGuest?consentToCurrentGuest():null,challengeId:null as string|null,email:email.trim().toLowerCase()};attempt.current=started;
        const result = await request({ step: 'begin', mode: action, email, password },started.controller.signal);
        if(attempt.current!==started||started.controller.signal.aborted)return;
        if (result.step !== 'verify'||typeof result.challengeId!=='string'||!result.challengeId) throw new Error(text.requestFailed);
        started.challengeId=result.challengeId;
        savePendingAccountPrompt({mode:action,challengeId:result.challengeId,expiresAt:Date.now()+10*60_000});
        setWaiting(true);
        setMessage(text.sent);
        return;
      }
      const started=attempt.current;if(!started)throw Error(text.requestFailed);
      const result = await request({ step: 'verify', code,challengeId:started.challengeId },started.controller.signal);
      if(attempt.current!==started||started.controller.signal.aborted)return;
      if (result.step === 'signed-in') {
        access.acceptSession(result.remainingMs,result.user,consentForVerifiedAttempt(started.consent,started.challengeId,started.email,result.challengeId,result.user?.email),true);
        resetAttempt();close();
      } else if (result.step === 'registered') {
        setMessage(text.registered);
      } else if (result.step === 'password-reset') {
        setMessage(text.reset);
      } else throw new Error(text.verifyFailed);
      resetAttempt();setWaiting(false);
      setMode('sign-in');
    } catch (error) {
      if(attempt.current?.consent){attempt.current.consent.used=true;attempt.current.consent=null;}setAdoptGuest(false);
      setMessage(error instanceof Error ? error.message : text.failed);
    } finally {
      setCode('');
      setPassword('');
      setBusy(false);
    }
  }

  const dismiss=()=>{if(attempt.current?.consent)attempt.current.consent.used=true;attempt.current?.controller.abort();close();};
  return <div className="cabin-account-backdrop">
    <section className="cabin-account" role="dialog" aria-modal="true" aria-labelledby="cabin-account-heading" onKeyDown={event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss();return;}
      if(event.key!=='Tab')return;
      const controls=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')).filter(control=>control.getClientRects().length>0);
      if(!controls.length){event.preventDefault();heading.current?.focus();return;}
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===heading.current)){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!event.currentTarget.contains(document.activeElement))){event.preventDefault();first.focus();}
    }}>
      <h2 ref={heading} id="cabin-account-heading" tabIndex={-1}>{text.heading}</h2>
      <p>{access.locked ? access.guest === 'expired' ? access.sessionEnded ? text.again : text.expired : access.guest === 'unavailable' ? text.unavailable : text.checking : text.guide}</p>
      {access.guest === 'unavailable' && <button className="button button-outline" onClick={access.retryGuest}>{text.retry}</button>}
      {access.signedIn ? <button className="button button-outline" disabled={busy} onClick={() => { void (async () => { setBusy(true); try { await access.signOut(); close(); } catch { setMessage(text.signOutFailed); } finally { setBusy(false); } })(); }}>{text.signOut}</button> :
        <form onSubmit={(event) => void submit(event)}>
          {waiting ? <label>{text.code}<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} value={code} onChange={(event) => setCode(event.target.value)} /></label> : <>
            <label>{text.email}<input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>{mode === 'reset-password' ? text.newPassword : text.password}<input required type="password" minLength={12} maxLength={256} autoComplete={mode === 'reset-password' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          </>}
          {access.privateEnabled && !waiting && mode==='sign-in' && !access.workspace.owner && !!access.workspace.snapshot && <label><input type="checkbox" checked={adoptGuest} onChange={event=>setAdoptGuest(event.target.checked)}/>{text.guestConsent}</label>}
          <div className="cabin-account-actions">
            <button className="button button-primary" type="submit" disabled={busy}>{waiting ? text.verify : mode === 'reset-password' ? text.resetCode : text.signIn}</button>
            {!waiting && mode === 'sign-in' && <button className="button button-outline" type="submit" value="register" disabled={busy}>{text.register}</button>}
            <button className="button button-outline" type="button" disabled={busy} onClick={() => {
              resetAttempt();setMode(waiting || mode === 'reset-password' ? 'sign-in' : 'reset-password');
              setWaiting(false);
              setMessage('');
              setCode('');
              setPassword('');
            }}>{waiting ? text.startAgain : mode === 'reset-password' ? text.backSignIn : text.forgot}</button>
          </div>
        </form>}
      {!access.workspace.owner && !!access.workspace.snapshot && <><button type="button" className="button button-outline" onClick={downloadGuest}>{text.downloadGuest}</button><p>{text.guestWarning}</p></>}
      {access.privateEnabled&&access.signedIn&&<div data-private-profile><PrivateAccountPanel scope={access.workspace} locale={readAppLocale()} close={close}/></div>}
      {message && <p role="status">{message}</p>}
      <div className="cabin-account-actions">
        <button className="button button-quiet" onClick={dismiss}>{text.close}</button>
        <a className="button button-quiet" href="/">{text.back}</a>
      </div>
    </section>
  </div>;
}
