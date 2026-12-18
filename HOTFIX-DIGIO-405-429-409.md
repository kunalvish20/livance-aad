# Digio KYC hotfix: 405 / rate limit / 409 (18 Dec 2026)

Changed only `server/digio.js` and `client/public/reference/livance-public.html`; public and admin auth, Razorpay, SQL, and pricing have not been modified.

## Fixes
- DigiStudio Get Details API status request now uses POST to `/client/kyc/v2/{id}/response`, matching the comprehensive Digio Client API contract.
- Parses authoritative `approved`, `approval_pending`, `requested`, `rejected` including `request_details.status`. `approved` can transition to `verified`; submitted/pending is not sufficient.
- Provider API errors are returned to the UI instead of incorrectly showing a stale `pending`.
- Prevents excessively rapid status checks; separately throttles `/start` and `/status`. Server throttles are in-memory per process and are not suitable as a production distributed rate-limit solution.
- Existing requests with no SDK access token are not reopened.
- On a 409 (changed plan/identity), the browser drops the stale local session, warns the customer and requires explicit request restart. It does NOT delete the old Digio request from Supabase.

## How to test
1. Back up the existing app and use this patched ZIP; leave `.env.local` out of Git and do not share it.
2. `npm ci`, `npm run dev`; do not create another Digio request if the existing one is completed.
3. Go to `/virtual-office`, use the original choices, and check status of the original request.
4. If Digio shows `approved`, expect Livance `verified`. If `approval_pending`, expect `review` until the provider approves; check Digio workflow approval settings.
5. If backend responds with 502, capture the HTTP status and sanitized code (not API secrets or Aadhaar data).
6. Check `/api/v2/digio/config` and migrations 015/016. Run a test-mode Razorpay transaction only after verified KYC.

## Launch blockers
- No live Digio integration test was possible without the user's private credentials and Digio account. API response variants need confirmation against the actual sandbox.
- Digio eSign and signed agreement automation are not in this hotfix.
- A live payment, SMTP delivery, deployment, and full project build must be validated separately before production.
- Digio secret was exposed in chat screenshot. Revoke/rotate it in Digio dashboard.
