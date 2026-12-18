# LIVANCE — React guest payment-first checkout, CRM & SMTP documents

**Scope:** This update extends the supplied Livance React + Supabase + Razorpay + CRM project. The original service content and 24 public SEO routes, booking catalogue, authentication screens, and admin CRM remain the base. No Digio, Aadhaar, new OTP provider, Zoho Books or Resend API was added.

## What the customer sees

1. Browse every public service, centre, pricing and live availability **without login**. The public homepage keeps the supplied image-led hero, Workspaces / Locations menu descriptions, four booking tabs and a shared header/footer on all 24 public routes + 404.
2. Select meeting room/day pass or virtual office plan; enter full name, **Indian mobile**, email and billing name; company/GSTIN + registered billing address are optional according to invoice needs. The form appears *after* the customer chooses a service, not on the initial browse screen.
3. Review server-authoritative total; accept published policies; complete Razorpay guest checkout. An opaque secret is retained in session storage and a separate private recovery code is emailed.
4. Razorpay captured payment is reconciled by the server: DB order -> captured status -> CRM lead marked won -> unique PDF document -> SMTP email to customer. Webhook is required so this still works if the browser closes.
5. After captured payment, existing Sign In / Create Account is shown. Verified purchasing-email ownership + private claim proof links the booking atomically to the authenticated customer and the existing customer dashboard. There is no new OTP login method.
6. Customer may download their PDF in dashboard after claim; CRM Payments displays awaiting-signup / account-linked and document email status, and admin can resend the PDF through SMTP.

Payment errors, uncaptured authorization, slot conflicts and mail failures must not be misrepresented as paid bookings. A paid unclaimed slot remains held in the database until securely claimed or handled by support.

## Mandatory one-time setup — ENV ALONE IS **NOT** ENOUGH

**1. Back up your existing Supabase database** before any migration. Check that `sql/009_production_checkout.sql`, `sql/010_live_crm.sql` and `sql/014_crm_workflow.sql` are already applied. In the Supabase SQL Editor, apply only the **new** `sql/015_guest_checkout.sql`. Do not blindly rerun old schema scripts against real data. This schema change drops the `NOT NULL` on checkout `user_id` to allow a paid-but-unclaimed guest order; it adds guest identity, CRM linkage, proof-of-ownership and an idempotent document/email outbox. All sensitive tables are accessed through the service-role **server** only, and paid booking claim requires confirmed Supabase Auth email. `npm run check:db` now checks the new tables/columns.

**2. Publish legally approved policies** as `content/legal/privacy-policy.html`, `terms.html` and `refund-policy.html`. The source ZIP deliberately does NOT invent them. Existing flags in `content/settings.json` don't compensate for missing files. Production checkout is blocked until all three exist. Confirm/refine actual cancellation rules and GST wording with your business adviser. The old hard-coded refund promise in the booking checkbox was removed and replaced by links to the approved policy pages.

**3. Copy `.env.example` to `.env.local` and configure** all values. Server-only secrets: `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SMTP_PASSWORD`. Public key: `SUPABASE_ANON_KEY`; Razorpay checkout receives only the public `RAZORPAY_KEY_ID`. Set `PUBLIC_SITE_URL=https://livance.co.in` and `CLIENT_ORIGIN=https://livance.co.in` in production. `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` are REQUIRED for guest payments. Configure your email domain's SPF/DKIM/DMARC and respect provider daily recipient limits. The sender must be verified and correspond to your domain. Never commit `.env.local` to Git or include it in a deployed public asset.

**4. In Razorpay Dashboard, configure the captured-payment webhook:** `https://livance.co.in/api/v2/checkout/webhook`. Subscribe to `payment.captured`, `payment.authorized`, `refund.processed` and `refund.failed`. Put the matching secret in `RAZORPAY_WEBHOOK_SECRET`. Without the webhook, browser-close recovery and automated invoice email cannot be guaranteed, so guest checkout remains disabled.

**5. Optional GST invoice:** Without approved billing fields, the system deliberately sends a verified, numbered **payment receipt** (PDF), not a statutory GST tax invoice. For GST PDFs, set `INVOICE_SELLER_NAME`, `INVOICE_SELLER_ADDRESS`, `INVOICE_SELLER_GSTIN`, `INVOICE_SERVICE_SAC`, and set `INVOICE_GST_INVOICE_APPROVED=true` ONLY when the actual invoice wording, taxable supplies and rules have been reviewed and signed off for Livance. Check legal requirements such as place of supply, SAC, e-invoicing/IRN applicability, exemptions, invoice-series rules and cancellation/credit notes before enabling. No legal compliance certification is implied by the code.

**6. Publish actual room inventory and prices from Admin CRM.** This code never invents live slots. Guest checkout fails closed if the public catalogue is absent, the booked slot is already held or an amount is unavailable.

## Run locally

Node.js 22 or newer; an Internet connection for initial npm dependency installation:

```bash
npm ci
npm run check:env
npm run check:db
npm run check:smtp
npm run check:guest
npm run dev
```

Frontend `http://localhost:5173`, API `http://localhost:3001`, admin `http://localhost:5173/admin`.

When the environment, database and legal policies are ready, run `npm run build` before deploying; set the production server and webhook endpoints appropriately. The configured `RAZORPAY_PRODUCTION_ENABLED=true` permits real money capture; clear `CHECKOUT_AMOUNT_INR` before selling at normal rates. Never live-test with real money without explicit authorization.

## Verification in this delivered ZIP

- **PASS:** Source syntax validation for new backend and browser payment scripts.
- **PASS:** `npm run check:guest` validates frontend form, guest checkout API route declarations, ownership claim, Razorpay verification bridge and SMTP/PDF sources (static assertions, not E2E).
- **PASS:** `node tests/chrome-consistency-check.mjs`: 24 public routes + 404 share one header/footer and real nav links.
- **PASS:** `node tests/reference-complete-check.mjs`: homepage source image, active booking links, no old India-map asset, 24 SEO metadata/routes and guest payment boundary.
- **PASS:** `node tests/razorpay-host-check.mjs`: static Razorpay script lifecycle (does not charge money).
- **PASS:** Generated payment receipt PDF was parsed by `pdfinfo` and rendered to a readable A4 image.
- **NOT VERIFIED:** `npm ci` / full production Vite build (npm packages not installed in the working environment); tests requiring Express/SDK cannot run here.
- **NOT VERIFIED:** Actual Supabase SQL execution, RLS with your live accounts, real Razorpay capture/webhook, SMTP inbox delivery and production browser pixel-perfect Mac/Windows rendering. Host browser navigation was restricted, so isolated live UI automation was unavailable here.

It would be unsafe to call this ZIP *zero bugs / production verified*. Use a real authenticated + guest E2E test on your already configured infrastructure before enabling live public payments.

## Core modified / added files

`sql/015_guest_checkout.sql`, `server/guest-checkout.js`, `server/pdf-receipt.js`, `server/checkout.js` (webhook guest handling), `server/live.js` (availability and CRM guest email status), `server/smtp-mailer.js` (PDF attachments), `server/customer-documents.js`, `server/index.js` (new guest route), `client/public/site/guest-payment.js`, `client/public/reference/livance-public.html` (short form + guest start), `client/src/live-bridge.js` (claim, verify, PDF), `client/src/main.jsx` (private email recovery fragment), `client/src/crm.jsx` (admin resend/document status), `client/public/site/unified-chrome.css`, `client/public/site/demo-public-scoped.css`, `scripts/check-db.mjs`, `tests/reference-complete-check.mjs`, `tests/guest-source-check.mjs`, `.env.example`, `public/.well-known/ard.json` (missing in input bundle).

No Digio code or external identity-verification credentials were added. Existing account login/signup, admin auth, data access policies, webhook signature validation and Razorpay server-side amounts are preserved except required guest checkout additions.
