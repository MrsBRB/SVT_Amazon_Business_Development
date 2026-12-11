# Captive Transition Hub on Cloudflare

Live at https://captive-transition-hub.brooke-benkert.workers.dev (Cloudflare Access app "Captive Transition Hub", emailed one-time code).

A no-account copy of the transition dashboard for the SVT team. People sign in with a one-time code that
Cloudflare Access emails to approved addresses. There is no account and no password. Everyone edits one shared copy.

- `worker.js` serves the built page (`transition/captive-customer-transition.html`) and a shared store at
  `/api/db`. It uses the same API as `tools/serve_ops.py` and keeps the data in one Durable Object.
- The Worker checks the Access sign-in token itself, so it serves nothing if Access is ever switched off or misconfigured.
- Edits are stamped with the signed-in person's name, taken from their email.
- This copy has its own data. It is separate from the claude.ai artifact.

## Deploy or update
1. `python3 tools/build_pages.py` (from the repo root)
2. `cd cloudflare/transition && npm install && npx wrangler deploy`
3. First time only:
   - Create a Zero Trust Access application (self-hosted) for the workers.dev hostname.
   - Add a policy that allows the approved emails or email domain. The one-time PIN login method is used.
   - Put the team domain and the application's AUD tag in `wrangler.toml` [vars], then deploy again.

## Local test
`npx wrangler dev --var DEV_EMAIL:you@example.com` then open http://localhost:8787. DEV_EMAIL only works on localhost.

End-to-end test of the insurance flow against the real Worker and store (start from an empty `--persist-to` folder):
`npx wrangler dev --local --port 8787 --var DEV_EMAIL:tester@example.com --persist-to /tmp/hub-test` then, from the repo root, `node tools/transition_insurance_e2e.js`.

## Backup
`curl` the /api/db endpoint with a signed-in session, or use Cloudflare's Durable Object point-in-time recovery (30 days).

Test Location walkthrough (with screenshots for the how-to guide): same local run with a fresh, empty `--persist-to` folder, then `node tools/transition_test_location_e2e.js` (screenshots go to transition/guides/howto/) and `node tools/transition_howto_pdf.js` (builds transition/guides/SVT-Captive-Transition-Hub-How-To-Guide.pdf).
