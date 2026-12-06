# Landing page live lab

Owner request, 6 December 2026: keep the cabin preview and its settings visible together; redesign the public landing page only. This revision is prepared locally and is not a deployment record.

The root page now uses a compact identity/introduction and a single bounded workspace. Desktop and tablet place the preview beside an independently scrolling control panel. Phones stack the preview over that control panel inside the same viewport-height workspace, so moving through controls never scrolls the preview away. The workspace remains reachable with keyboard focus and the existing `#lighting-challenge` anchor.

All six native lighting moods, live window/sidewall edits, comparison, fixture isolation, transition playback, optional sound, validated scenario JSON export and local project transfer into Studio remain available. Added controls scrub the actual scene timeline and reset the actual camera. The four existing languages remain available. Essential offline/no physical output information remains visible; detailed geometry limitations stay inside fixture inspection.

Corporate brand links appear beside the landing identity and in its footer. Capabilities, engineering and safety anchors still resolve. The large duplicate profile-count/workflow section is removed.

Scope is limited to the landing functions in `src/App.tsx`, landing copy, a new stylesheet scoped under `.landing`, its import and focused tests. The shared renderer, scene engine, account policy, Studio defaults and Studio layout are untouched. The raw `App.tsx` bytes beginning at `function Channel` match the pre-change SHA-256 `cfc03eb0bae080b817f97a978ada1682002560441486b57ace7875a0eb5acc7a`.

Tests and release status must be recorded with their actual final results before publication. No AI service, GitHub workflow, merge or deployment is required to exercise this local revision.

## Local verification

- `npm run lint`: passed.
- `npm run build`: passed, including frontend, gateway and OEM SDK type checks. Vite retains its existing large-chunk warning.
- `npm run test`: all 95 tests passed across 21 files.
- Focused Chromium checks: all seven cases passed across the initial run and a targeted rerun. Coverage includes actual GLB loading, six-mood selection, preview/sound, four locales, scenario export validation, exact scene transfer into Studio and reimport, plus 320/390/768/1440 px workspace behavior.
- WebKit workspace checks: all four viewport cases passed across the initial run and the phone rerun after fixing explicit slider labeling. Each checks horizontal overflow, preview stability while the panel scrolls, keyboard editing and timeline scrubbing.
- The scenario-transfer test uses the Studio's existing standard-rendering toggle for its functional import step; default HQ rendering and production Studio behavior are unchanged. This corrected a local software-rendering delay in the original five-second toast assertion.
- The full 39-case Studio regression suite was not rerun for this isolated landing revision. Studio source bytes and shared renderer/scene-engine/CSS remain unchanged.
- Local-only candidate; no GitHub job, push, merge, or deployment was performed.
