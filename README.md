# AdigunCabinLighting

**Hephzibah Behulah · HB Elektroniker**

AdigunCabinLighting is a browser-based RGBW cabin lighting design simulator.

## Production

- [Landing page](https://adiguncabinlighting.hephzibahbehulah.com/) offers six lighting previews, an interactive lighting challenge, and entry points to Studio and account sign-in.
- [Cabin Studio](https://adiguncabinlighting.hephzibahbehulah.com/studio/) provides 16 editable mood presets, interactive 2D and 3D views, per-zone RGBW controls, timeline interpolation and playback, undo/redo, and browser-local projects. It supports versioned scene import/export, engineering preflight export, and scenario package import.
- The browser bundles 29 cabin meshes (23 generic aircraft and six airline layouts), plus a separate image-derived VVIP visualization. The scene engine defines 17 zone IDs. The selected cabin determines which controls are available. Emergency and exit settings are independent of decorative moods.
- The landing page and Studio expose English, German, Yoruba, and Nigerian Pidgin. Some Studio strings remain English, and native-speaker review is pending.
- Projects are browser-local. Optional mood, welcome, and tour audio uses IndexedDB. The separately hosted account endpoint handles sign-in and does not synchronize scenes.

Studio operates in **SIMULATION · OFFLINE · NO HARDWARE CONNECTED**. Cabin data combines sourced references with documented authored geometry. See [fixture coverage](docs/FIXTURE_DATA_REGISTER.md) and [cabin provenance](docs/CABIN_DATA_PROVENANCE.md).

## Develop and verify

Use Node.js 22 and the npm lockfile.

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
node --test cloudflare/account.test.mjs scripts/check-static-release.test.mjs
npm run build
node scripts/check-static-release.mjs dist
npx playwright install chromium
npm run test:e2e
```

The [local simulation gateway](docs/GATEWAY.md), [operator tools](docs/OPERATOR_WORKFLOWS.md), [bench firmware](firmware/bench-controller/README.md), and [OEM SDK contract](packages/oem-sdk/README.md) have separate entry points and verification requirements.

## Release

The [release record](docs/RELEASE_STATUS.md) identifies the production Worker, GitHub Pages workflow, and published checks. See [AGENTS.md](AGENTS.md), the [build directive](docs/CODEX_MASTER_PROMPT.md), and the [approved UI baseline](docs/APPROVED_UI_BASELINE.md) before changing the product.
