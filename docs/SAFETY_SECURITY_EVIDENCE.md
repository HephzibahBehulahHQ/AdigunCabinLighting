# Initial safety and security evidence ledger

**Revision:** 0.8 · **Date:** 2026-11-14 · **Scope:** Gateway and firmware limits, dependency advisories, typed unsupported OEM contract, static-release inspection, and loopback Host validation
**Status:** Engineering evidence in progress. This ledger is not a safety case, certification package, aircraft approval, penetration-test report, or substitute for review by qualified aviation safety and security specialists.

## 1. System boundary and intended use

The deployed web app is a browser-based, offline lighting-scene editor and visual simulator. A separate optional Node process can preview a validated scene locally. The gateway binds to `127.0.0.1`, authenticates each route with a bearer token, accepts only loopback `Host` values, and returns deterministic simulation results. The gateway has no device transport, telemetry input, actuator route, physical output, or aircraft connection. The production Cloudflare Worker hosts the app and account endpoint. GitHub Pages publishes only the static build. The gateway runs separately on a local host.

**Intended use:** author, save, import/export, and visually review illustrative cabin RGBW scene timelines. The scene engine is not an irradiance calculation, fixture specification, hardware interface, or operational cabin control system.

**Out of scope:** operational airline use, aircraft integration, dispatch decisions, physical lighting control, flight-critical functions, passenger-safety functions, bench operation, aircraft-specific conformity, OEM compatibility, and airworthiness or certification claims.

## 2. Assets, trust boundaries, and assumptions

| ID | Asset or boundary | Current treatment |
| --- | --- | --- |
| A-01 | Scene definitions and locally stored drafts | Scene files are versioned and validated; drafts stay in the browser profile unless exported. |
| A-02 | Gateway bearer token | Supplied by the local process environment; the service does not log it. The operator must generate and protect it. |
| B-01 | Browser to static website | HTTPS is enforced for the public domain; the static app has no gateway connection. |
| B-02 | Local client to gateway | Plain HTTP on loopback only; bearer authentication and loopback `Host` check are enforced. |
| B-03 | Gateway to physical equipment | No such connection or route exists in this release. |

Assumptions: the local machine and Node runtime are controlled by the operator; the token is generated using a cryptographically secure random source; the process is not exposed through a reverse proxy or port forward; no safety credit is assigned to these assumptions.

## 3. Implemented controls and verification evidence

| Control | Implemented behavior | Evidence and status |
| --- | --- | --- |
| C-01 No physical command path | Only health, capability, and scene-preview routes exist; output is explicitly false. | Gateway route inspection; tests passed in CI run [43368044191](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43368044191). |
| C-02 Local bind | Listener binds to IPv4 loopback `127.0.0.1`; no configurable non-loopback address. | `gateway/server.ts`; gateway tests passed in CI. |
| C-03 Request authentication | Minimum 32 UTF-8 byte token; bearer comparison uses constant-time comparison when lengths match. | `gateway/server.ts`; strong-token/auth tests passed in CI. |
| C-04 Host validation | Requests with missing, malformed, userinfo-bearing, path-bearing, separator-containing, or non-loopback `Host` authorities are rejected before rate-limit accounting. | `gateway/server.ts` rejects malformed authorities; `gateway/server.test.ts` covers non-loopback hosts, userinfo, paths, comma-separated hosts, and verifies rejected hosts do not consume the authorized loopback quota. This is not a complete DNS-rebinding assessment. |
| C-05 Input size and schema | Request body capped at 64 KiB; scene file and preview time validated by the shared scene engine. | `gateway/server.ts`; invalid-scene/time and deterministic-preview tests passed in CI. |
| C-06 Explicit simulation labeling | Health, capability, and preview responses identify simulation and disabled physical output. | `gateway/server.ts`; gateway tests passed in CI. |
| C-07 Build and static code checks | ESLint, frontend/gateway TypeScript checks, unit/integration tests, production build, and browser tests. | PR CI run [43368044191](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43368044191) passed; Pages deployment [43368627448](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43368627448) succeeded. |
| C-08 HTTP resource bounds | Limits headers to 64, headers to 10 seconds, request receipt to 15 seconds, keep-alive to 5 seconds, and simultaneous connections to 64. | PR #18 CI run [43375463726](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43375463726), post-merge CI [43375854021](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43375854021), and Pages deployment [43375854073](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43375854073) succeeded. This does not establish production hardening. |
| C-09 Firmware output inhibition | Firmware core has no GPIO/PWM or transport initialization; scene/target commands remain rejected and `fw_physical_outputs_enabled()` is hard-coded false. Startup checks the CRC-32 known-answer vector before entering `SAFE_DISABLED`. | PR CI [43377838769](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43377838769) and post-merge firmware CI [43378608098](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/43378608098) passed the ESP-IDF v6.1 ESP32-S3 build and portable protocol-core checks. No board flash, serial transport, or hardware test has been performed. |
| C-10 Unsupported OEM adapter boundary | The default adapter reports `unsupported`, `AIRCRAFT_LOCKED`, disconnected, no capabilities, and physical output disabled. Scene translation returns `command: null`; the SDK defines no connect/send/commit API. | Contract tests in `packages/oem-sdk/src/index.test.ts` cover status, rejection, and invalid identifiers. No vendor-specific adapter, approved ICD, OEM verification, or airworthiness approval exists. |
| C-11 Offline scene preflight boundary | The operator validator applies the shared schema validator, reads at most 64 KiB, and reports simulation-only/no physical output. | `operator/scene-review.ts` and `scripts/validate-scene.mjs`; tests cover schema and RGBW/time bounds. The tool does not perform cabin-fit, OEM, electrical, or hardware verification. |
| C-12 Local request flood bound | Gateway applies an in-memory fixed-window limit of 120 requests per peer per minute by default, before host/auth/route handling; rejected requests receive HTTP 429 and `Retry-After`. | `gateway/server.ts`; tests cover rejection, retry header, window reset, and invalid configuration. This is a single-process local safeguard, not distributed abuse protection or a substitute for OS process supervision. |
| C-13 Bounded process shutdown | SIGINT/SIGTERM closes the listener, allows in-flight work to drain for up to 20 seconds, then closes remaining connections and exits with failure status. | `gateway/shutdown.ts` and `gateway/shutdown.test.ts`; graceful, forced, idempotent, and invalid-timeout paths are unit-tested. This is shutdown handling, not an external service supervisor or restart policy. |
| C-15 Static release inspection | CI scans the built static artifact for gateway-source markers, private-key headers, common credential patterns, bearer-like secrets, missing root HTML, and symlinks. | `scripts/check-static-release.mjs` runs after production build; CI/Node fixtures cover clean/flagged artifacts. This narrow scan is not a complete secret scanner or source-history review. |
| C-16 Loopback Host authority regression | Gateway accepts only simple localhost/IPv4/IPv6 loopback authorities; userinfo, paths, delimiters, malformed syntax, and non-loopback hosts are rejected before rate accounting. | Gateway integration test covers spoofed authority rejection and confirms rejected requests do not consume authorized-loopback quota. This is software regression evidence, not an independent DNS-rebinding review. |
| C-17 Dependency advisory gate | CI runs `npm audit --audit-level=high` after install; high/critical findings fail the PR check. | Current audit after upgrading Vite to 6.4.4 and Vitest to 5.1.0 reports zero high/critical and seven moderate findings in the `typescript-eslint` toolchain and `minimatch`. The prior lockfile snapshot reported 13 total (10 moderate, one high, two critical). Remaining advisories are not suppressed; CI's threshold currently permits moderate findings and must be revisited when fixed versions are available. |
| C-14 Local gateway token lifecycle guidance | Operators generate 32 random bytes locally, keep the bearer token in the current shell environment, and rotate it by stopping the old process before starting a replacement with a fresh token. | `docs/GATEWAY_OPERATIONS.md`; the service never prints or persists the token. This is procedural guidance, not online rotation or a production secret manager. |
| C-15 Static release inspection | CI scans the built static artifact for source markers from the separate gateway, private-key headers, common credential patterns, bearer-like secrets, missing root HTML, and symlinks; findings identify only the file and rule, never print matched text. | `scripts/check-static-release.mjs` runs after production build; native Node tests cover clean/flagged artifacts and fail-closed filesystem cases. This is a narrow pattern scan, not a complete secret scanner or source-history review. |

## 4. Preliminary hazard and threat register

Qualitative items below identify failure paths; no formal severity, probability, or acceptable-risk classification has been performed.

| ID | Hazard or threat | Existing mitigation | Residual risk / required evidence |
| --- | --- | --- | --- |
| H-01 | An operator mistakes a visual preview for aircraft or hardware behavior. | Explicit simulation/offline labels; no physical command path; illustrative geometry caveat. | Human misunderstanding remains possible. Conduct operator usability and labeling review before field use. |
| H-02 | A malformed or hostile scene produces invalid preview output or crashes the process. | 64 KiB body cap, JSON parsing, shared scene validation, bounded preview time, deterministic engine. | Fuzzing, parser/resource analysis, and broader property tests are outstanding. |
| H-03 | An unauthorized local process invokes preview routes. | Loopback-only binding, bearer token, `Host` allowlist, no CORS headers. | Local-machine compromise, leaked token, browser-origin edge cases, and secret rotation are not fully assessed. Perform threat-model and penetration testing. |
| H-04 | Local request flooding or slow upload degrades the machine. | 64 KiB body cap, header/request timeouts, 64-connection cap, and 120 requests/minute per peer in the gateway process. | Limits are not load-tested; no process supervisor or resource monitoring exists. This local-only control does not support shared deployment. |
| H-05 | A future change adds a physical command path without adequate safeguards. | Current route set has no actuator endpoint; hardware integration is explicitly out of scope. | Require a separate approved design, code review, authorization boundary, board-specific validation, interlock, and bench evidence before any such change. |
| H-06 | A generic cabin visualization or derived reference is represented as aircraft-exact. | Source and limitation notes distinguish planning references from a cabin fit or certified twin. | Independent source/provenance review and exact approved operator configuration are absent. |
| H-07 | Token or scene data is exposed in logs, browser bundles, or support artifacts. | Token is not emitted by startup or route logging; gateway is not bundled into the browser app. | Secret scanning, log review, distribution review, and operator guidance testing remain outstanding. |
| H-08 | A generic or unsupported adapter identifier is mistaken for OEM compatibility. | Adapter status is `unsupported`, fields for manufacturer/model are null, capabilities and evidence references are empty, translation is rejected, and an ICD worksheet lists missing evidence. | Review labels and operator understanding with actual OEM/operator stakeholders before enabling any adapter; no compatibility claims are supported. |
| H-09 | A schema-valid scene is mistaken for an approved cabin/bench command. | Preflight says `SIMULATION` and `SCHEMA_ONLY`, sets physical output false, and lists the validation limits. | It cannot validate an aircraft fit, driver limits, crew procedures, or operational acceptance; require distinct reviewed gates and clear handoff material before bench use. |

## 5. Release gates and open evidence

The following must remain open until supported by actual artifacts and independent review:

1. **Safety requirements:** identify intended operational context, users, system hazards, safety requirements, traceability, and qualified approvers.
2. **Security engineering:** reviewed threat model; dependency and vulnerability policy; secret lifecycle; security testing; incident and update process; documented residual risk acceptance. Current npm audit baseline has no high/critical advisories after the toolchain update, but seven moderate toolchain advisories remain open.
3. **Operator workflows:** authorization model, project ownership, auditability, backup/restore, change review, training, and human-factors validation.
4. **Hardware/bench:** selected board and exact firmware provenance; schematic/BOM; isolation and current limits; independent physical interlock; test plan, instruments/calibration, test records, fault injection, and signed review. No suitable bench is currently evidenced.
5. **OEM/aircraft:** OEM and operator approvals, exact cabin/fixture/controller configuration, interface control documents, conformance and integration evidence, and applicable safety/certification review.
6. **Localization:** professional translations and review, accessibility checks, and locale-specific operator validation before enabling translated operational workflows.

Until those gates are met, retain offline simulation-only positioning. A passing CI suite verifies the tested software behavior; it does not verify physical hardware, operational safety, OEM conformity, or aircraft suitability.



