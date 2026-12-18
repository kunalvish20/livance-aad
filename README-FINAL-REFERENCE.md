# Livance — Reference-accurate frontend / original live backend

This package starts with the uploaded **Livance-Corporate-Refined (2)(2).zip** and applies presentation-only changes to the public site and the customer-facing reference application. It does **not** replace the hosted Supabase database, Razorpay server handlers, admin CRM, authorization policies, or SEOILabs approved page definitions.

## What is included

- **Public homepage**: new `content/home-reference-SEO.html` uses the real structural layout of the supplied Livance Demo HTML: reception-photo hero, four service tabs, six image-led service cards, city tiles, service facts, information bands, FAQs, and full-width image CTA. This page is generated from the site's approved content rather than demo customers, vouchers, fake reviews, or simulated payments.
- **Reference styles**: `client/public/site/demo-public-scoped.css` is derived from the uploaded HTML stylesheet, scoped to `main.reference-home`. It cannot style the CRM or inner pages by mistake. `reference-shell.css` and `reference-inner.css` align the existing navigation, footer, and approved inner pages to the reference aesthetic without rewriting their content.
- **Calendar and filtering**: `reference-home-ui.js` and `reference-home-controls.css` supply an accessible calendar, responsive tabs, and service-card filters. They do not create or reserve slots. Selected centre/date are passed to the original live booking route, where Supabase availability remains authoritative.
- **Customer portal**: the existing React + same-origin reference UI, Supabase bridge, and Razorpay host are retained. The guest can inspect meeting-room and day-pass inventory and prices before sign-in. Virtual-office plan/add-on preview now runs before sign-in; log-in occurs on continuing toward business/billing details, with non-sensitive plan/centre choices retained in session storage. Final payment always requires the original authenticated secure checkout.
- **Admin**: existing React CRM (`client/src/crm.jsx`) and its APIs are preserved, as requested. The supplied demo admin uses simulated people and invoices and is **not** substituted for the real CRM.
- **Marketing pages**: all 24 SEOILabs page definitions, original headings/copy, canonical URLs, and sitemap are retained; the original inner-page sections remain intact and are restyled only.
- **Removed legacy presentation**: obsolete `content/workscape-home.html`, the unused India connectivity map runtime, and stale `.site-preview` are excluded. This prevents the old hero or extra map from reappearing via the active homepage generator.

## Guest checkout journey

| Service | Browse without login | Login required | Backend behavior |
| --- | --- | --- | --- |
| Meeting room | Centre → live room availability → date → slots → displayed price | Before checkout details/payment | Server verifies availability and signs Razorpay orders |
| Day pass | Centre → live date/capacity → quantity → displayed price | Before checkout/payment | Existing booking and payment endpoints |
| Virtual office | Centre → plan → add-ons → estimated pricing | Before business/billing data and payment | Original server-authenticated order/verification |
| Dedicated seats | Browse information / enquire | Not for enquiry | Enquiry API retained |

The browser's displayed price is illustrative until the server calculates the amount for the authenticated payment. Do not claim a booking or payment is confirmed before the signed Razorpay payment is verified on the backend.

## Setup (existing hosted Supabase)

1. Use **Node.js 22+** and extract into a **new empty folder**. Do **not** merge over an older project containing previous static CSS/templates or old node_modules.
2. Copy your own working `.env.local` to the project root. **It was intentionally not included** in the ZIP for security. `.env.example` lists required keys. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, or other server keys in Vite/browser code.
3. Run:

   ```bash
   npm ci
   npm run check:env
   npm run check:db
   npm run check
   npm run dev
   ```

4. Visit `http://localhost:5173/` for the public website, `http://localhost:5173/book` for booking, and `http://localhost:5173/admin` for authorized staff. Frontend Vite is port 5173, backend Express is port 3001. Check `http://localhost:3001/api/v2/health` when an API proxy displays `ECONNREFUSED`.
5. For production, run `npm run build`, then verify live auth, inventory, checkout amount, signature verification, actual Razorpay capture, order recovery, database booking, and admin data with authorized test accounts **before deploying**.

A fresh Supabase project is **not** ready by adding keys alone; you must first install the provided schema, required policies, authorized admin user and publish a live catalogue. An existing fully initialized Supabase project does not need new SQL for these presentation changes.

## Pre-launch blockers not bypassed

The original project has `privacyApproved`, `termsApproved`, and `refundApproved` set, but the corresponding approved HTML files under `content/legal/` were not in the uploaded ZIP. Production checkout remains protected by its existing legal-publishing guard. Obtain and add the actual approved files rather than inventing policies or disabling that guard.

Also verify room inventory, tax, add-on pricing, approval for reference photos, live Razorpay activation, Supabase Auth redirect URLs, and working email delivery. Never enable a global ₹1 checkout override for public normal-price orders.

## Verified in this environment

- 24 public page definitions regenerated; H1, canonical tags, footer and local asset references checked.
- Original `.site-preview/sitemap.xml`, `robots.txt`, and `llms.txt` were **byte-identical** to the new generation.
- **33 protected backend / SQL / CRM / content / SEO files** byte-for-byte matched the uploaded ZIP.
- Existing Razorpay SDK lifecycle regression passed.
- Express + mock Supabase HTTP fixture passed (not a real hosted database test).
- Guest-plan/login boundary and fail-closed availability safeguards passed static verification.
- HTML demo application's modified inline JavaScript passed `node --check`.

**Not verified here:** full Vite production build on Linux (the uploaded `node_modules` lacked the optional Linux Rollup native binary), pixel-by-pixel full browser screenshots, hosted Supabase connectivity, actual money movement, live data writes, or performance under load. Run `npm ci` on the target operating system and complete those tests before launch. Browser-specific mobile/desktop parity is a target, not a verified guarantee.
