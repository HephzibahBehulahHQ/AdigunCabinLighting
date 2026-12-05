# CabinLighting copilot

The local product adapter reads actual scene zones, selects an inspector zone and prepares RGBW drafts. Apply requires explicit review and uses native snapshot/undo. Changing the project, scene or zones invalidates the draft. Emergency, exit and protected zones are refused. This is a simulation-only tool; it does not operate aircraft, bench gateways or physical lighting.

The existing EN/DE/YO/PCM UI copy is retained; commands are currently English. This adapter and its configuration live in this repository and do not depend on the corporate runtime or other product deployments.

Validation: source unit tests, production build and Chromium/WebKit at 1440px and 390px passed. The browser test uses an explicit local guest-account fixture and verifies review-before-apply, actual persisted channel values and protected-zone refusal. This is not a live authentication or hardware test. Run `node scripts/copilot-browser.mjs` with Playwright engines installed and the local studio on port4175. `COPILOT_BASE_URL`, `CHROMIUM_PATH` and `WEBKIT_PATH` can override defaults.
