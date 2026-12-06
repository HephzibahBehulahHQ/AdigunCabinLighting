# Non-AI CI regression receipt

6 December 2026. Preserve the approved landing page and Studio. These corrections touch browser acceptance fixtures and time budgets only; no runtime, account policy, scene engine, UI or Bible/AI work is included.

The failure trace from run47582370237 showed software WebGL taking about61seconds for individual scene actions. Its A350 screenshot proves the real four-minute guest trial expired during the long rendering sequence, making Studio inert before the next timeline keypress. Long scene-rendering cases now sign in through the existing account dialog with a local test-only account response. The separate guest-expiry/sign-in acceptance case remains unchanged and passes; production still rejects guest deadlines beyond four minutes.

Other traces show a shared60second budget expiring across two real GLB loads, four viewport screenshots exceeding30seconds, and camera changes exceeding30seconds. The specific cases receive bounded budgets; all layout, inventory, lighting, keyboard and camera assertions remain. No test is skipped, marked flaky or silently retried.

Targeted acceptance: seven cases passed in8.5minutes with CI mode and system Chromium: Qantas galley, A220 moods, A350 moods, guest expiry/fresh sign-in, Zone Inspector inventory, four desktop viewports and camera presets. Type checks, lint and all95 native unit tests pass. Required full GitHub CI for the updated PR must still pass before merge; this focused receipt does not claim that gate or production publication succeeded.


## Follow-up from the full required run

Run47588676005 passed37of39 cases. The signed-in fixture fixed the guest-expiry problem; remaining failures were timeouts in A350 mood comparison and RGBW edit/persistence. The trace shows up to69seconds in individual renderer-bound actions and repeated14second Enter-key operations.

Those two functional cases now explicitly select the existing standard-rendering control. The other37 cases, including viewport/camera and geometry checks, retain their prior default HQ behaviour. All functional assertions and the product's default quality setting remain unchanged. The edit/persistence case has a bounded90second budget after exceeding its old60second limit; A350 retains its existing300second ceiling.

Focused source checks passed both affected cases in3.7minutes: A3502.9minutes and RGBW44.5seconds. Type checks pass. The revised exact-candidate full GitHub suite remains required before merge. No runtime, layout, data, account policy, AI or rendering implementation changed.


## Production publisher identity

The existing live domain is routed to `adiguncabinlighting-product`, confirmed by read-only Cloudflare inspection47592038046. Its assets, account bindings and namespace64 match the production config. The latest legacy Pages run46281470083 failed during configure-pages, while the Cloudflare release for the same source succeeded. Private repositories now skip that unused Pages publication; the original steps remain for legacy public hosting. Product notifications listen only to the real Cloudflare publisher. Native acceptance remains mandatory; no hosting, route or DNS configuration changes.
