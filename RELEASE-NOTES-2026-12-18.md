# Livance React — integration and UX patch (18 Dec 2026)

## Changes made
- Preserved existing public HTML/React iframe architecture, account flows, guest payment-first API endpoints and shared site chrome.
- Preconnect and preload hints for reference HTML and Razorpay host; warm payment SDK on checkout/CTA interaction.
- Strengthened visibility-toggle CSS for both legacy login form and React CRM form.
- Added stricter 10-digit Indian mobile validation on React account registration.
- Improved password-reset feedback against account enumeration, and corrected account messaging for payment-first onboarding.
- Removed uploaded `.env.local` and git history from release ZIP to avoid exposing credentials.

## Install and run
1. Node.js 22+, run `npm ci`.
2. Copy `.env.example` to `.env.local`; fill real private values from your secure credential manager. Do not put secrets in VITE_* variables.
3. Run `npm run check:env`, `npm run check:config` and `npm run check:db`.
4. Apply the project's reviewed SQL migrations in a staging Supabase database first; see `sql/README.md` where present and compare migration history before execution. **Do not blindly run SETUP_ALL.sql against existing production tables.**
5. Configure Razorpay webhooks, Supabase Auth URLs and SMTP as listed below.
6. Run `npm run dev`; production build: `npm run build` then `npm start` using the deployment's specified Vercel/server routing.

## External dashboard configuration required
- Supabase Auth Site URL and redirect allow-list: live https://livance.co.in and https://livance.co.in/user-login?recovery=1, plus localhost test URL, and applicable www variant. Configure custom SMTP if delivery is required.
- Razorpay: publishable key in server environment, active checkout, webhook `/api/v2/checkout/webhook` with expected payment/refund events and webhook secret.
- SMTP: verified sender domain, host/user/password, and invoice sender details.
- For Digio: **NOT integrated** in this patch; API scopes/workflow, allowed collection, approval gates, webhook authentication and client-authorized position in journey are not defined in the uploaded project. Do not paste client secrets into browser variables.

## Verification caveats
This is a source-level improvement patch. Real-world payment speed cannot be guaranteed under 1 second: it depends on browser connection, payment-order API and Razorpay infrastructure. Supabase email delivery, Razorpay payments, Digio KYC, and admin permissions require staging/live credentials and endpoint testing. The React public iframe architecture itself still contributes extra initial render cost; removing it requires a larger migration, not a safe one-line performance fix.

## Source checks run on this package
- PASS: `tests/chrome-consistency-check.mjs`, `tests/unified-chrome-check.mjs`, `tests/final-ui-reference-check.mjs`, `tests/reference-complete-check.mjs`, `tests/guest-checkout-null-check.mjs`, `tests/razorpay-host-check.mjs`.
- Existing FAIL: `tests/guest-source-check.mjs` expects all `content/legal/*.html` legal files to be absent, while the supplied project includes those files and sets `privacyApproved`, `termsApproved`, and `refundApproved` to true. Requires legal/business review; do not delete approved policies just to satisfy outdated test.
- NOT RUN: production bundle/server integration tests, because local npm cache lacks required packages; `npm ci --offline` fails for uncached yargs-parser. Install dependencies in your development/CI environment and run full tests.
- Screenshots show dashboard screens that have a different layout from the current React admin. Screenshot-perfect reconstruction of every CRM screen is **not completed**; do not mistake this source patch for a fully audited redesign.
