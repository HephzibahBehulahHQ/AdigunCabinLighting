# Cabin landing and fixed Studio shell

The owner’s all-product landing/Studio redesign instruction supersedes the earlier landing-only chrome freeze. The native Cabin simulation, project/scene state, RGBW/timeline/fixture functions, account policy and `/studio` route remain unchanged.

## Public journey

- Root landing keeps the genuine interactive cabin and controls together. The verified company logo links to the company homepage, with all five brands immediately alongside it.
- `Open Studio →` is the rightmost header action; the account entry precedes it.
- `/studio` keeps its actual native lighting workspace in a three-row fixed viewport: header, bounded native work area, slim footer. Body/document scrolling is not used to reach controls. Existing panels retain their internal scrolling and rail navigation.
- On phones, all five branded icons remain visible, with accessible names and tooltips. Save and export use their existing More studio actions entries to leave room for account, Help and the five brand icons. No command handler or model is replaced.
- Landing and Studio expose the same verified official Contact, About, Website, GitHub, Facebook, X, Instagram, TikTok and LinkedIn destinations. Studio links scroll within the slim footer and remain keyboard reachable. Company labels use the selected native language.
- Existing native import/export, account dialogs, four locales, scene storage, capture and actual renderer are retained. No stock/AI media or remote shared runtime was added.

## Verification

95 native unit tests passed, TypeScript/gateway/OEM checks passed and publication build passed. New browser coverage checks five visible brand links, official corporate destination, footer reachability, no document overflow at320/390/768/1440, native panel scrolling and root→Studio→Back navigation in Chromium and WebKit. Mobile also checks that Help remains visible and the original Save scene locally / Export scene JSON actions remain reachable in More studio actions.

Exact-head CI and actual publication/live receipts are tracked separately; local build success alone is not a release claim.

The three previously failing native cases now pass locally at their original viewport, fidelity and budgets: A350 comparison moods4.5min, real GLB fixture1 projection/edit/save1.3min, HQ landing controls/capture1.8min. The functional fixture-edit case uses the existing Standard Rendering control; dedicated HQ/4K cases and all original assertions remain. Only automatic trace filmstrip screenshots are disabled; DOM snapshots, source traces, hit logs, failure screenshots and explicit native captures remain. The experimental renderer scheduler was discarded and CabinAsset3D restored byte-for-byte; no renderer/model changes ship. Full required CI and canonical live release remain gates.
