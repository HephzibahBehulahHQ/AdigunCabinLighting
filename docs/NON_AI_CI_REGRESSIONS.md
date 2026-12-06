# Non-AI CI regression receipt

6 December 2026. Preserve the approved landing page and Studio. These corrections touch browser acceptance fixtures and time budgets only; no runtime, account policy, scene engine, UI or Bible/AI work is included.

The failure trace from run47582370237 showed software WebGL taking about61seconds for individual scene actions. Its A350 screenshot proves the real four-minute guest trial expired during the long rendering sequence, making Studio inert before the next timeline keypress. Long scene-rendering cases now sign in through the existing account dialog with a local test-only account response. The separate guest-expiry/sign-in acceptance case remains unchanged and passes; production still rejects guest deadlines beyond four minutes.

Other traces show a shared60second budget expiring across two real GLB loads, four viewport screenshots exceeding30seconds, and camera changes exceeding30seconds. The specific cases receive bounded budgets; all layout, inventory, lighting, keyboard and camera assertions remain. No test is skipped, marked flaky or silently retried.

Targeted acceptance: seven cases passed in8.5minutes with CI mode and system Chromium: Qantas galley, A220 moods, A350 moods, guest expiry/fresh sign-in, Zone Inspector inventory, four desktop viewports and camera presets. Type checks, lint and all95 native unit tests pass. Required full GitHub CI for the updated PR must still pass before merge; this focused receipt does not claim that gate or production publication succeeded.
