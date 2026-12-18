# Livance — Unified Header/Footer and Safe ENV Setup

## Before running
**Rotate all credentials you previously pasted into any chat or screenshot**: Supabase service-role/secret key, Razorpay LIVE key secret, Gmail App Password and old Resend API key. Consider all of them compromised. Do not keep exposed secrets in an `.env.local` copied into the production server.

Do not put credentials in source code, VITE_ fields (other than Supabase publishable key and URL), or version control. No secret values are in this ZIP.

## What was changed
- The same four-column reference footer is included in the customer/guest iframe on **every route**, including `#/admin`, `#/login`, `#/dashboard` and booking/checkout. Previously iframe admin explicitly suppressed the footer.
- Customer/guest iframe header now uses the same **Workspaces / Locations dropdown markup, text, link order, Livance wordmark, white surface and orange Book now styling** as generated SEO pages and the React CRM.
- React CRM header keeps an account-specific label ('Admin', 'My account' or 'Log in'), without an extra duplicate CRM login chip. Shared footer still shows existing centres, legal links and workspaces.
- Shared chrome width is capped at **1280px** on desktop, with mobile-responsive gutters. Color scheme is explicitly light to limit OS dark-mode variation. Mac and Windows displays can still render colors differently due to browser font rasterization/color profiles.
- Both desktop and mobile Book now buttons trigger the same booking form behavior.
- The original Supabase CRM, guest checkout, payment verification, and SQL migration files are retained, except a safe, explicit **local-only Razorpay sandbox opt-in** was added. Never set sandbox enabled in production.
- Added `npm run check:config` to inspect the local env safely (no credentials printed, no network calls). See `config/` for sanitized examples.

## Required environment and launch setup
1. Install Node.js 22 or newer. Extract the ZIP to a new directory.
2. For local UI/testing, copy `config/local-sandbox.env.example` to `.env.local` and fill in **new credentials for a dedicated TEST Supabase project**, test Razorpay and Gmail SMTP mailbox. For production use `config/production.env.example` as a reference, with fresh LIVE keys. Never enable both modes.
3. `npm ci` → `npm run check:config` → `npm run check:env` → `npm run check:db` → `npm run check:smtp` → `npm run check` → `npm run dev`.
4. Ensure `sql/015_guest_checkout.sql` is applied **once** to the appropriate Supabase project, after examining existing migration history. Don't rerun `sql/SETUP_ALL.sql` blindly on a live project.
5. Configure Razorpay webhook `https://livance.co.in/api/v2/checkout/webhook` with the intended events and exact matching new secret. For local test webhooks use a securely configured test endpoint; browser-only callbacks are insufficient for post-payment recovery.
6. Complete and approve `content/legal/privacy-policy.html`, `terms.html`, and `refund-policy.html` before accepting production guest payments.
7. Configure Gmail `SMTP_USER` with an actual email address, `SMTP_PASSWORD` with a newly generated App Password (no spaces), `EMAIL_FROM` exactly once with that mailbox or an authorized alias. SMTP acceptance does not prove inbox delivery.
8. Keep `CHECKOUT_AMOUNT_INR=` blank for normal live pricing. A live override of `1` charges customers ₹1, not a harmless test. Use Razorpay test keys + isolated test DB for sandbox testing.
9. GST tax invoices need validated seller GSTIN, seller address, applicable SAC and accountant-approved statutory PDF layout. Otherwise the email must be labelled **payment receipt**.
10. Configure hosting DNS, public domain, API backend and secrets, webhook reachability, separate local/production `CLIENT_ORIGIN` / `PUBLIC_SITE_URL` values. Only configure `RAZORPAY_PRODUCTION_ENABLED=true` after checking these steps.

## Additional notes
- Protected CRM data remains behind authenticated role checks; changing chrome does not grant admin permissions.
- Header/footer is shared **visually and structurally** between the SEO renderer, customer iframe, and native React CRM shell. The user/member booking interface still hosts legacy HTML inside a React iframe; it is **not** a full JSX component migration.
- Physical displays and color profiles can vary slightly. Authored light-mode CSS uses consistent sRGB color values.
- No live Supabase, SMTP inbox or Razorpay payment was attempted during packaging. Don't consider a source check a production payment certification.
