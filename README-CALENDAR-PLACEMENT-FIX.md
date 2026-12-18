# Livance — Calendar Placement Fix (16 December 2026)

## Scope

This ZIP is the **complete React/Express source project** from `Livance-React-Shared-Header-Footer-Final.zip`, with a small frontend-only date-popover repair. It is not a replacement mockup or a new payment integration.

**Changed application files:**

- `client/public/site/reference-home-ui.js`: renders the reference homepage calendar in `document.body` while open, positions it above the date field when below-space is insufficient, clamps it inside the browser viewport, and repositions on scroll/resize. Reattaches it on closing; supports outside click, keyboard Escape and focus handling.
- `client/public/site/reference-home-controls.css`: maintains reference styling with a viewport-fixed, high-stacking popover so the next homepage section cannot cover it.
- `client/public/site/admin-calendar.js`: applies the same viewport-aware floating calendar pattern to the admin date controls.
- `client/public/site/admin-calendar.css`: supports the detached admin popover.

No other application source files were intentionally changed. Backend, database schema, Razorpay endpoints, auth/permissions, SEOILabs page content, sitemap configuration, and header/footer remain the same as the original ZIP.

## Actual checks

- `npm run check` **PASSED**, including public routing and header/footer, reference page checks, Razorpay host lifecycle, and Express/Supabase mocked API regression.
- `node --check` **PASSED** for both modified JavaScript modules.
- Isolated Chromium fixture tests **PASSED** at `1440×900`, `390×844`, and `1280×550` for each calendar: opening above when space is low, remaining inside the viewport, selecting a date and closing on Escape. JSON logs are under `docs/qa/`.
- `npm run build` **DID NOT COMPLETE** in this container. The preinstalled `node_modules` lacks Linux optional package `@rollup/rollup-linux-x64-gnu`. On your Windows environment, extract the ZIP into a new folder and run `npm ci` to install platform-specific dependencies.
- Browser fixtures are isolated calendar tests, **not full end-to-end live bookings**. Real Supabase writes and Razorpay payment capture were **not** executed or certified.

## Quick start (Node 22+)

```bash
npm ci
# Copy your existing .env.local into the project root; never paste service keys into client code.
npm run check:env
npm run check:db
npm run check
npm run dev
```

Frontend: `http://localhost:5173/` · Express API: `http://localhost:3001/api/v2/health` · Admin: `http://localhost:5173/admin`.

## Important: Payment-first guest requirement from attached brief

The existing secure checkout backend calls `userId(req)` before creating/verifying a Razorpay order and ties it to the authenticated `user_id`. Therefore, **this frontend-only calendar patch does not implement payment before login**, post-payment guest claiming, or offline recovery. Those requirements need a separately designed, additive secure guest-order/claim service, database constraints/RLS, server-side reconciliation and integration testing. This release preserves the original existing authenticated payment flow rather than weakening security.

## Launch blockers unrelated to the calendar

The supplied source is still missing approved `content/legal/privacy-policy.html`, `terms.html`, and `refund-policy.html` files despite approved flags. The build reports warnings and keeps its production checkout guard. Do not disable this guard to force payments through.
