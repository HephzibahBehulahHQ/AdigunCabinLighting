
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

type Mode = 'sign-in' | 'register' | 'reset-password';
type Guest = 'checking' | 'active' | 'expired' | 'unavailable';
type Reply = { step: string; error?: string; remainingMs?: number };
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
  const [guest, setGuest] = useState<Guest>('checking');
  const [sessionDeadline, setSessionDeadline] = useState(0);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [retry, setRetry] = useState(0);
  const revision = useRef(0);
  const deadlineRef = useRef(0);
  const activeCheck = useRef<AbortController | null>(null);
  const cancelSessionCheck = useCallback(() => {
    revision.current++;
    activeCheck.current?.abort(); activeCheck.current = null;
    if (guestController && !guestController.signal.aborted) {
      guestController.abort();
      setGuest(previous => previous === 'checking' ? 'unavailable' : previous);
    }
  }, []);
  const signedIn = sessionDeadline > 0;
  const acceptSession = useCallback((remainingMs: unknown) => {
    if (typeof remainingMs !== 'number' || !Number.isInteger(remainingMs) || remainingMs <= 0 || remainingMs > 12 * 60 * 60_000) throw new Error('Invalid account session deadline');
    cancelSessionCheck();
    setSessionEnded(false);
    deadlineRef.current = Date.now() + remainingMs;
    setSessionDeadline(deadlineRef.current);
  }, [cancelSessionCheck]);
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const startedRevision = revision.current;
    void requestGuest().then(({ step, remainingMs }) => {
      if (!active || startedRevision !== revision.current) return;
      if (step === 'signed-in') { acceptSession(remainingMs); setGuest('expired'); return; }
      if (step === 'signed-out') { setSessionEnded(true); setGuest('expired'); return; }
      if (step !== 'guest' || typeof remainingMs !== 'number' || !Number.isInteger(remainingMs) || remainingMs < 0 || remainingMs > 240000) throw new Error('Invalid guest deadline');
      setGuest(remainingMs > 0 ? 'active' : 'expired');
      if (remainingMs > 0) timer = window.setTimeout(() => setGuest('expired'), remainingMs);
    }).catch(() => { if (active && startedRevision === revision.current) setGuest('unavailable'); });
    return () => { active = false; window.clearTimeout(timer); };
  }, [retry, acceptSession]);
  useEffect(() => {
    if (!sessionDeadline) return;
    const timer = window.setTimeout(() => { if (deadlineRef.current !== sessionDeadline) return; revision.current++; deadlineRef.current = 0; setSessionDeadline(0); setSessionEnded(true); setGuest('expired'); }, Math.max(0, sessionDeadline - Date.now()));
    let checking = false;
    const recheck = async () => {
      if (document.hidden || checking) return;
      checking = true;
      const startedRevision = revision.current;
      try {
        const controller = new AbortController();
        activeCheck.current = controller;
        const result = await request({ step: 'session' }, controller.signal);
        if (startedRevision !== revision.current) return;
        if (result.step === 'signed-in') acceptSession(result.remainingMs);
        else { revision.current++; deadlineRef.current = 0; setSessionDeadline(0); setSessionEnded(true); setGuest('expired'); }
      } catch {
        if (startedRevision === revision.current) { revision.current++; deadlineRef.current = 0; setSessionDeadline(0); setSessionEnded(true); setGuest('unavailable'); }
      } finally { checking = false; }
    };
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', recheck);
    return () => { window.clearTimeout(timer); activeCheck.current?.abort(); activeCheck.current = null; window.removeEventListener('focus', recheck); document.removeEventListener('visibilitychange', recheck); };
  }, [sessionDeadline, acceptSession]);
  return {
    guest, signedIn, sessionEnded, acceptSession, cancelSessionCheck,
    signOut: async () => {
      cancelSessionCheck();
      const result = await request({ step: 'sign-out' });
      if (result.step !== 'signed-out') throw new Error('Could not sign out.');
      revision.current++; deadlineRef.current = 0; setSessionDeadline(0); setSessionEnded(true); setGuest('expired');
    }, locked: !signedIn && guest !== 'active',
    retryGuest: () => { revision.current++; setGuest('checking'); setRetry((count) => count + 1); },
  };
}

export function CabinAccount({
  access, close,
}: { access: ReturnType<typeof useStudioAccess>; close: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    access.cancelSessionCheck();
    setBusy(true);
    try {
      if (!waiting) {
        const clicked = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const action = clicked?.value === 'register' ? 'register' : mode;
        const result = await request({ step: 'begin', mode: action, email, password });
        if (result.step !== 'verify') throw new Error('Could not request an email code.');
        setWaiting(true);
        setMessage('Enter the code sent to your email.');
        return;
      }
      const result = await request({ step: 'verify', code });
      if (result.step === 'signed-in') {
        access.acceptSession(result.remainingMs);
        close();
      } else if (result.step === 'registered') {
        setMessage('Account verified. Sign in with your CabinLighting password and a fresh email code.');
      } else if (result.step === 'password-reset') {
        setMessage('Password reset. Sign in with your new password.');
      } else throw new Error('Could not verify the email code.');
      setWaiting(false);
      setMode('sign-in');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not complete the account request.');
    } finally {
      setCode('');
      setPassword('');
      setBusy(false);
    }
  }

  return <div className="cabin-account-backdrop">
    <section className="cabin-account" role="dialog" aria-modal="true" aria-labelledby="cabin-account-heading">
      <h2 ref={heading} id="cabin-account-heading" tabIndex={-1}>CabinLighting account</h2>
      <p>{access.locked ? access.guest === 'expired' ? access.sessionEnded ? 'Sign in again to continue your CabinLighting project.' : 'Your four-minute Studio trial has ended.' : access.guest === 'unavailable' ? 'Could not verify Studio access.' : 'Checking Studio access…' : 'Use your CabinLighting password and an email code to sign in.'}</p>
      {access.guest === 'unavailable' && <button className="button button-outline" onClick={access.retryGuest}>Retry Studio access</button>}
      {access.signedIn ? <button className="button button-outline" disabled={busy} onClick={() => { void (async () => { setBusy(true); try { await access.signOut(); close(); } catch { setMessage('Could not sign out. Try again.'); } finally { setBusy(false); } })(); }}>Sign out</button> :
        <form onSubmit={(event) => void submit(event)}>
          {waiting ? <label>Email code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} value={code} onChange={(event) => setCode(event.target.value)} /></label> : <>
            <label>Email<input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>{mode === 'reset-password' ? 'New password' : 'Password'}<input required type="password" minLength={12} maxLength={256} autoComplete={mode === 'reset-password' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          </>}
          <div className="cabin-account-actions">
            <button className="button button-primary" type="submit" disabled={busy}>{waiting ? 'Verify code' : mode === 'reset-password' ? 'Send reset code' : 'Sign in'}</button>
            {!waiting && mode === 'sign-in' && <button className="button button-outline" type="submit" value="register" disabled={busy}>Create account</button>}
            <button className="button button-outline" type="button" disabled={busy} onClick={() => {
              setMode(waiting || mode === 'reset-password' ? 'sign-in' : 'reset-password');
              setWaiting(false);
              setMessage('');
              setCode('');
              setPassword('');
            }}>{waiting ? 'Start again' : mode === 'reset-password' ? 'Back to sign in' : 'Forgot password?'}</button>
          </div>
        </form>}
      {message && <p role="status">{message}</p>}
      <div className="cabin-account-actions">
        {!access.locked && <button className="button button-quiet" onClick={close}>Close</button>}
        <a className="button button-quiet" href="/">Back to product page</a>
      </div>
    </section>
  </div>;
}
