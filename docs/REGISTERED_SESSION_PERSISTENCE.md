# Registered CabinLighting sessions

The existing native password and fresh email-code flow now issues an encrypted, Secure, HttpOnly, SameSite=Lax host-only product session cookie. Browser JavaScript receives only signed-in state and the remaining session lifetime; provider access/refresh tokens stay inside the encrypted cookie. The cookie uses the existing ACCOUNT_SECRET with a separate session encryption purpose and does not change the guest cookie or another product's namespace.

The absolute lifetime is twelve hours from the verified sign-in, matching the existing product verified-session registry. Restoration and provider token refresh cannot extend that deadline. Each restoration or focus/visibility recheck uses the existing zero-argument `adiguncabinlighting_has_verified_product_session()` RPC (or the configured preview prefix). It checks the authenticated subject, provider session identifier and native registry expiry. Failed/revoked membership locks the existing workspace; provider unavailability grants no unverified session. A refreshed provider response cannot switch the original subject.

Landing navigation starts no trial. Studio entry retains the existing server-issued 240,000 ms guest lease; refreshing, returning from the landing or opening another tab cannot renew its signed deadline. Registered session restoration does not issue a replacement guest lease. The native Sign out button clears only this product's durable browser cookie, without provider-wide logout, deleting users, deleting projects or resetting guest time. No real user is signed out by tests or deployment.

The existing scene stays mounted behind the access gate and can be continued after a legitimate fresh sign-in. Fresh authentication and product sign-out cancel older in-flight session checks, preventing a delayed cookie refresh from overwriting the newer browser session; revision guards also reject stale UI responses. No password, token or account record is stored in localStorage or emitted in the public API response.

No new secret, service, SQL migration or provider configuration is required. Existing authenticated RPC permissions must be present; an unavailable function fails closed. This change does not claim that an Admin per-device revocation interface has been deployed.

## Validation

The existing `node --test cloudflare/account.test.mjs` command includes the durable-cookie, immutable deadline, token refresh, subject, tamper/wrong-key, revoked membership, outage and bounded product sign-out tests. Native Playwright tests additionally cover reload restoration, zero landing issuance, revoked-access locking with draft retention, fresh native OTP unlock, stale-response rejection and server-deadline expiry. Existing account, guest, native simulation and explicit HQ/4K tests remain required.
