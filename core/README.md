# DATA HQ Core — Phase 2.1
Separate, owner-only Cloudflare Worker. Existing frontend and deployment commands are unchanged.
No outbound AI calls, no key, no spending or project storage in this revision. The AI endpoint is hard-disabled.

## Deployment (after review)
Create a NEW Worker named data-hq-core; do not replace data-hq. Connect Data-HQ, select the reviewed branch (main after merge), set root directory to core, no build command, deploy command npx wrangler deploy, disable preview builds. The Wrangler configuration enables the production workers.dev URL and disables preview URLs.
Enable Worker-level Cloudflare Access on this Worker only, with an owner-only Allow policy (specific email); do not protect all Workers or allow everyone. Configure ACCESS_AUD (the Access application's audience tag) and OWNER_EMAIL (the exact verified owner's email) in Worker runtime variables; OWNER_EMAIL may be a secret. No provider key is needed. Keep both out of Git. Missing configuration, missing verified Access context, wrong audience and wrong identity deny access. Cloudflare documents that ctx.access is unavailable behind static asset routing; this Worker intentionally has no assets or service binding.
See https://developers.cloudflare.com/workers/configuration/cloudflare-access/ and https://developers.cloudflare.com/workers/wrangler/configuration/.

## Validation
Run node --test core/worker.test.mjs from repo root (Node 20+). Local tests mock Cloudflare's Access context and do not prove production Access integration.
After deployment, check anonymous browser prompts for sign-in or gets denied; wrong email cannot use the service; owner can GET /api/status and see aiEnabled:false; POST /api/ask returns 503 even for owner. Confirm existing public data-hq still loads. Do not use an AI key before the production checks and spending controls are implemented.
## Next phase
Implement globally coordinated usage reservation (e.g. SQLite Durable Object), conservative provider cost/token ceilings, bounded inputs and outputs, timeout, no automatic retries, a kill switch, and owner-only interface. Use a dedicated provider project and verify actual billing controls; budget alerts alone are not hard caps. Configure secrets directly in Cloudflare, never in browser code or GitHub. No provider/model is selected yet.

## Phase 2.2 — free-plan AI lab
Use Workers Free only. Do not upgrade, buy credits or add external API keys. Mistral Small 3.1 24B is the fixed model, using the native Workers AI binding. Verify current pricing and model availability before enabling. With root directory core, set build command `node --test *.test.mjs` and deploy command `npx wrangler deploy`. Verify all tests pass and live owner authorization works before activating. The AI_ENABLED runtime variable must be absent or off initially; only set it to free-only after free-plan and live checks. The global SQLite-backed quota reserves 20 attempts per UTC day with 15-second cooldown, 3000-character prompt limit and 512 output-token limit. No retries; no paid fallback. The switch does not independently verify the account billing plan: disable AI before changing plans. Visit /assistant after deployment. Unit tests mock platform services and do not establish real inference or billing behavior.
