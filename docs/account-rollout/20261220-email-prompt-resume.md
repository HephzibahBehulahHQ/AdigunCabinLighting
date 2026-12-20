# Pending email prompt recovery

Account code prompts now resume after close/reopen, refresh and BFCache restoration
without automatically issuing another email. Session storage contains only mode,
challenge reference and bounded expiry. Email, password, code, session authority
and guest-transfer consent are never persisted by this mechanism. Verification
still uses the existing server-sealed challenge and matching nonce; this metadata
does not authenticate anyone or extend server expiry.

Successful authentication, explicit restart/mode change, sign-out, expiry and peer
identity changes clear the prompt. Page retirement aborts pending requests, drops
password/code and transfer consent, while retaining only resumable prompt metadata.
Blocked browser storage falls back only to the current document's memory.

Local validation: lint, production build and all 110 unit tests passed. The new
synthetic-transport browser test passed close/reopen, reload, BFCache and final
verification with exactly one begin request. The wider session/account ownership
suite and hosted CI remain required. No real email delivery or two-owner provider
acceptance is claimed. Approved dialog styling, four-language copy, native Studio,
backend configuration, private capability and release protections are unchanged.
