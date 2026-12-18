# LIVANCE — Hero, Navigation, FAQ, Marquee and Guest Checkout Crash Fix

This archive is the **complete Livance project source**, based on the prior guest-payment + CRM + SMTP version. It is not a standalone HTML demo. No Digio integration has been added.

## Fixes in this revision

1. **Guest `/checkout` crash**: `client/public/reference/livance-public.html` no longer evaluates `u.id` if `me()` is null. Guest meeting-room/day-pass checkout renders normally; member-credit purchases still redirect to the existing login. Regression test: `tests/guest-checkout-null-check.mjs`.
2. **Screenshot-reference hero**: image-backed reception hero, centered 1360px desktop canvas, typography, overlapping white four-service booking tabs and orange button; maintained via `content/home-reference-SEO.html` and `client/public/site/final-ui-tuning.css`.
3. **Navigation dropdowns**: Workspaces descriptions and Locations section headings match supplied references. The public pre-rendered routes and React user/admin shell share menu data in `shared/site-chrome.js`.
4. **FAQ**: centered constrained column and plus/minus accordion styling with existing text retained.
5. **Logo marquee**: screenshot-supplied brand names in a seamless animated marquee, pause on hover, and reduced-motion accessible fallback. Confirm permission to publish third-party brand/client names before going live.
6. **Cross-platform light theme**: explicit CSS light color scheme and sRGB hex tokens, reducing unintended macOS dark-mode differences. Screen calibration and browser color management can still affect appearance.
7. **Source checks**: `npm run check:ui` validates relevant reference elements and the guest null-user regression. `npm run check:guest` covers the guest payment/CRM/email implementation contract at source level.

## Files changed this revision

- `client/public/reference/livance-public.html` — checkout null-user guard + shared style link.
- `client/public/site/final-ui-tuning.css` — shared UI polish and responsive layout.
- `content/home-reference-SEO.html` — hero, marquee, FAQ and truthful onboarding copy.
- `shared/site-chrome.js` — unified screenshot-reference dropdown content.
- `scripts/build-site.mjs` — shared stylesheet and location-group rendering.
- `client/src/crm.jsx` — same menu data across account/admin shell.
- `portal.html` — shared light-theme styles.
- `package.json` — added the regression tests to the check tasks.
- `tests/guest-checkout-null-check.mjs`, `tests/final-ui-reference-check.mjs` — regression coverage.

## Local setup (Node.js 22+)

```bash
npm ci
cp .env.example .env.local
# Fill the environment variables privately; never publish secrets.
npm run check:env
npm run check:db
npm run check:smtp
npm run check:guest
npm run check:ui
npm run dev
```

On Windows, copy `.env.example` to `.env.local` using File Explorer or PowerShell rather than `cp` if needed. `npm run dev` should start **both** Vite (`localhost:5173`) and Express API (`localhost:3001`). Inspect `http://localhost:3001/api/health` if `/admin` or checkout shows an API error. API `configured` alone does not prove database migrations succeeded.

## Supabase SQL: exact migrations

**For an existing provisioned production project**: back up your Supabase database and check which migrations are already installed before applying any SQL. The guest-payment architecture introduced in the preceding release requires **`sql/015_guest_checkout.sql`**. This revision changes **no SQL schema** and does not require a new migration beyond that existing guest migration. The archive includes all SQL files under `sql/`: `001`–`005`, `009`–`015`, plus original administrative/setup scripts. Do not reapply `SETUP_ALL.sql` over a live database without inspecting its effects on current records.

Guest checkout requires existing `009_production_checkout.sql`, `010_live_crm.sql`, `011_original_catalogue.sql`, `012_customer_invoices.sql`, `013_live_access_repair.sql` and `014_crm_workflow.sql` where applicable, followed by `015_guest_checkout.sql`. The actual prerequisite set depends on your existing schema. Run `npm run check:db` against your configured Supabase after migration. SQL must be applied manually using approved database credentials; filling the ENV cannot execute migrations automatically.

## Before enabling live Razorpay payments

- Provide and publish approved `content/legal/privacy-policy.html`, `content/legal/terms.html` and `content/legal/refund-policy.html`. All three are currently missing from the source; the existing secure production checkout deliberately blocks them until approved.
- Configure real Supabase keys and publish actual centre/room inventory (never fake a vacant slot).
- Configure Razorpay captured-payment webhook at `https://livance.co.in/api/v2/checkout/webhook`, matching `RAZORPAY_WEBHOOK_SECRET`; verify it using Razorpay test mode and never mark a booking paid from client-side callbacks alone.
- Configure authenticated SMTP in `.env.local` and your provider SPF, DKIM and DMARC DNS. Do not use Resend.
- For a legally valid **GST tax invoice**, configure correct seller GST identity and have your statutory invoice layout/numbering approved. Without that, the existing feature sends a PDF **payment receipt**, not a purported GST tax invoice.
- Test logged-out checkout → captured payment → CRM order → PDF email → existing login/signup → secure booking claim, including retries and browser-close recovery, in a real test environment before public payments.

## Actual verification performed here

- PASS: `npm run check:ui` (24 public route + 404 shared header/footer checks, reference hero/dropdowns/FAQ/marquee source checks, anonymous checkout null regression).
- PASS: `npm run check:guest` (guest checkout, CRM, receipt and login-claim source checks plus anonymous checkout regression).
- PASS: Razorpay frontend lifecycle and `reference-complete-check.mjs` source tests.
- PASS: isolated Chromium desktop 1440px, narrow 1280px and mobile 390px layout snapshots (no horizontal overflow or script errors in the isolated HTML harness; NOT a full running-app browser test).
- PASS: static 24-page prerender generation and archive integrity.
- NOT VERIFIED: `npm ci` completion/complete Vite build in this restricted environment (npm tarball cache incomplete); API tests requiring installed Express; actual customer Supabase migration/RLS, live Razorpay verification/webhook or SMTP inbox delivery; physical Mac/Windows matching.

**This is an updated integration source release, not a certification of production readiness.** Verify those dependencies before taking customer payments.
