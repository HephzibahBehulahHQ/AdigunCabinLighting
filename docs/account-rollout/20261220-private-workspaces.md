# CabinLighting account and saving rollout — in review

This product adopts the 20 December 2026 HB account-and-saving standard as a read-only design reference. It has no Global, hallo, or Brand Rules runtime dependency. The aircraft Studio remains simulation-only; no hardware output is enabled.

## Product-owned implementation

- Stable verified server subject, never an email or anonymous/demo identity, owns named browser projects and recovery.
- Guest storage is document-only. Unknown historic shared browser keys and guest data from old documents are quarantined, not assigned to a new account or deleted. Download before leaving a guest document.
- Exact-attempt consent before sign-in can offer that document's guest project for explicit import. The sealed challenge has a fresh nonce; verification requires its exact nonce, and adoption additionally matches the provider-confirmed email. Swapped challenges are rejected before provider verification. Consent expires, is consumed once, and is cancelled by dismissal, failed codes, mode changes, navigation and peer identity changes. Reopening a pending code prompt never restores transfer consent. A restored session never adopts a guest project.
- Logout, peer identity changes, expiry and Back/forward navigation invalidate the old canvas, pending callbacks and immutable audio scope. Audio lives in an owner-specific IndexedDB database. Late requests cannot switch to another owner's database.
- Manual Save requires a name and explicit browser, native-file or account destination. Browser recovery is labelled separately. Supported OS file pickers open directly from the user action; the compatibility download does not claim a durable disk acknowledgement. Cancellation does not rename/save the project.
- Full native project files use `AdigunCabinLightingProject` v1 / `.adigun-cabin.json`, preserving scene, zone, cabin and mesh identity. Audio blobs remain in their owner's browser and are explicitly excluded. Existing scene/scenario exports retain their distinct meanings.
- Private profile/avatar and account projects use the existing sealed-cookie account service. The actual verified subject authorizes the operation; the initiating subject is only a stale-client precondition. The security-invoker product RPC additionally checks expected owner, product-verified provider session and row-level ownership. Cloud update/delete require the previously read revision. No provider token is exposed to the page.

## Applied database receipt — do not replay

ROOT applied `20261220114029_adiguncabinlighting_private_workspaces` to the existing main Supabase project after independent PostgreSQL/PGlite role proof. Exact source SHA-256:

`0ddad72faed0c4495504f31c2f16f8de339bc31b3f5a560ab78c26aa2cf79639`

Source: `supabase/migrations/DRAFT_20261220_private_workspaces.sql` (retained byte-for-byte, despite its original draft filename). Root verified both new tables have RLS, one restrictive verified-session policy each, no anonymous read/RPC, no authenticated TRUNCATE, and authenticated RPC access. Existing product membership/provider settings were not recreated. The strengthened helper also requires provider session/user identity, provider expiry, JWT expiry and confirmed email; logout revokes only the same product session.

## Validation and release boundary

The isolated PostgreSQL/PGlite harness uses the actual product helper and migration source. It exercises two owners, forged ownership, anonymous/unverified/expired/revoked access, profile separation, insert/read/list/update/delete RPCs and stale revisions. Browser transport fixtures are synthetic and explicitly labelled; they do not prove hosted real-account mail or privacy acceptance.

The full canonical release checklist, real two-account HTTP/mail acceptance, actual owner-operated file picker and complete deployment validation remain pending. No source approval from a prior frontend-only release applies to this increment. Deployment requires a fresh exact-source reviewed release record, full required CI and a clear publishing window.

## Validation-only workflow

`Account validation (no publication)` runs the complete native/unit/Worker/static/aircraft checks on pull requests, with contents-read permission only. It has no deployment job, protected environment, provider secret, publishing trigger or Wrangler command. Production still listens only to the existing `CI` workflow and retains the original exact-source approval plus trusted-main checks. Passing this independent validation does not authorize or trigger publication.

### Follow-up native validation corrections

The first independent full validation found six genuine integration/test-boundary issues. The candidate now uses the verified-owner fixture for the native Qantas/model cases, reads actual recovery envelopes rather than assuming autosave creates named saved records, counts only session probes, and waits for verified Studio activation before collecting fixed-panel geometry. The translated browser-recovery badge stays on one line. During identity revalidation only the generic Account action is usable; private canvas, avatar and profile stay masked/inert, so users can sign out without exposing stale work. Initial unresolved guest access no longer constructs a redundant private 3D renderer.

Local follow-up: lint, typecheck, production build,102 native unit tests and16 Worker protocol tests pass. Actual composed two-page A/B/recovery/file-picker-cancel and stale-session/new-sign-in cases pass using synthetic transport; restored-session request-count case also passes. The local four-locale geometry case timed out in software3D before reaching its layout comparison; it is not recorded as passed. Full native/graphics validation is rerun in the separate validation-only workflow before any release decision. Existing cinematic-only authorization and every normal publication gate remain untouched.

The second hosted full validation resolved five of the six initial failures; the only remaining failure was the actual fixed-canvas German height drift (651→647). Its content-sized bottom grid row resized the centre when translated controls grew. The bounded follow-up gives the desktop bottom dock a fixed160px allocation and its panels internal scrolling. The existing pixel-alignment and all other native assertions are retained; rerun results are required before treating the correction as verified.

### Default-off private services and current-document guest safety

Hosted native validation at7992ed1 succeeded in run50632450053, including the fixed four-language canvas geometry. The historical cinematic-only approval still does not authorize account/backend scope; normal release remains blocked until a distinct permitted review decision. No historical approval or canonical pending gate is rewritten.

The follow-up makes new private profiles/cloud/avatar calls server-controlled and default off in both deployment configurations. Browser and native-file Save/Open remain available; cloud controls and account-import consent require the actual server capability, and the Worker rejects private operations while disabled. Existing authentication email limits remain unchanged; fixed data/session/logout categories each retain their configured bounded cap.

Local guest export and its four-language warning stay available during expiry, recovery/code modes and unknown/disabled private capability. Guest-only BFCache revalidation preserves the current document instead of rotating it. Verified owner retirement preserves only that owner's recovery; quota failure retains a current-document memory copy without claiming durable storage. Fresh Studio entry and route retirement clear provisional owner state before rendering or restoring native browser work, pending actual server identity verification.

New actual native regressions cover disabled-capability download/read-back, expiry/code mode/BFCache and SPA A→Landing→other-tab B→Studio with a held server reply. Their final hosted outcomes must be recorded before release; local pure helper/Worker checks do not certify hosted two-user privacy. Login-nonce binding and blocked-storage peer-logout review remain separate pending checks. No email, provider change, private activation or deployment occurred in this follow-up.

### Separate login-continuity follow-up (not integrated into the frozen first candidate)

The follow-up binds sealed sessions and private/logout requests to the initiating stable UID plus an opaque per-login nonce. A fresh OTP creates a positive marker for that exact login; logout retires/removes only that marker, independently of storage quota. A current-document-only fallback allows a fresh verified login to continue when marker writes fail, preserving its immutable identity across repeated focus checks. New documents and BFCache restoration require their own positive persisted login marker and fresh server membership; no legacy cookie is silently upgraded.

The reviewed Power/Ai pattern is kept product-local. Peer logout and storage-marker removal retire stale work before restoration; a late logout for A cannot retire a different current B marker. The existing cookie fence remains a fallback when removal is unavailable. Actual native quota/blocked-cookie/held-logout and missing-marker regressions are added, with explicitly synthetic transport and no email. The fixed-name HTTP cookie late-response race remains a separate real-HTTP acceptance item; this follow-up does not claim to redesign or certify that protocol.

First follow-up run50646552064 atadfbd2d completed with61/64 native cases passing, including both new expired-guest export/BFCache and held-reply SPA privacy cases. Three fixture boundary failures are corrected in the separate follow-up: file import waits for verified Studio activation rather than uploading into an inert provisional scope; public capability metadata is not counted as session/trial renewal; and a fresh successful OTP makes the simulated provider's new session valid instead of leaving it permanently revoked. Product stale-scope/member checks are retained. The corrected combined candidate requires its own full native run before release.
