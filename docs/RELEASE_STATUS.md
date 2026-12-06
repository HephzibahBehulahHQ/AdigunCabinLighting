> Current owner-authorised shell update: see [PRODUCT_SHELL_RELEASE.md](PRODUCT_SHELL_RELEASE.md). Native simulation/account/project workflows and `/studio` are preserved; publication requires exact-head CI and live verification.

# Production release status

The landing page and Studio are owner-approved. The production Cloudflare Worker `adiguncabinlighting-product` serves static assets and routes `/api/account` to the product account service. GitHub Pages publishes a separate static build.

- [Login controls, PR #100](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/pull/100) added header access to the existing sign-in dialog.
- [Deployment workflow, PR #101](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/pull/101) added manual deployment from `main` using the GitHub environment `cloudflare-production`.
- [Production run 46259189147](https://github.com/HephzibahBehulahHQ/AdigunCabinLighting/actions/runs/46259189147) uploaded the Worker and assets. Both header controls were checked at 1440 px and 390 px and opened sign-in. Studio showed the offline simulation state.

Dispatch **Deploy production Cloudflare Worker** from `main`. Confirm the run succeeds, open both public routes, and verify the browser is serving the expected build and that key workflows work. Keep credentials in the deployment environment.

See [requirements traceability](REQUIREMENTS_TRACEABILITY.md) and [safety evidence](SAFETY_SECURITY_EVIDENCE.md) for implementation and external verification limits.
