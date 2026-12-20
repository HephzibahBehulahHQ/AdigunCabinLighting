export type PendingAccountPrompt = {mode:'sign-in'|'register'|'reset-password';challengeId:string;expiresAt:number};
const key = 'adiguncabinlighting/pending-account-prompt-v1';
let memory: PendingAccountPrompt | null = null;
function valid(value: unknown): value is PendingAccountPrompt {
  const item = value as PendingAccountPrompt | null;
  return !!item && ['sign-in','register','reset-password'].includes(item.mode) &&
    typeof item.challengeId === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(item.challengeId) &&
    Number.isSafeInteger(item.expiresAt) && item.expiresAt > Date.now() && item.expiresAt <= Date.now()+600_000;
}
export function clearPendingAccountPrompt(): void {
  memory = null;
  try { sessionStorage.removeItem(key); } catch { /* No persistent fallback. */ }
}
export function readPendingAccountPrompt(): PendingAccountPrompt | null {
  let value: unknown = memory;
  try { const saved = sessionStorage.getItem(key); if (saved) value = JSON.parse(saved); } catch { /* This document can still resume. */ }
  if (!valid(value)) { clearPendingAccountPrompt(); return null; }
  // Copy only prompt metadata. This is never account/session authority or transfer consent.
  return {mode:value.mode,challengeId:value.challengeId,expiresAt:value.expiresAt};
}
export function savePendingAccountPrompt(prompt: PendingAccountPrompt): void {
  if (!valid(prompt)) { clearPendingAccountPrompt(); return; }
  memory = {mode:prompt.mode,challengeId:prompt.challengeId,expiresAt:prompt.expiresAt};
  try { sessionStorage.setItem(key,JSON.stringify(memory)); } catch { /* Memory-only, no disk claim. */ }
}
