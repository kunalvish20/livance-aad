# Corporate readability update

Based on the previous Premium Workscape project. No page section ordering, card structure, prices, payment logic, API routes, database schema or business workflows were changed.

## Presentation
- Near-black (#171717) headings, plan names and prices; neutral charcoal body text (#30343b), muted text (#505661). White and light neutral/blue surfaces; blue #2563EB for primary actions and selected controls; orange #F97316 for key conversion buttons and accents, with black text on bright orange. Darker orange #A84300 is reserved for small text on light surfaces. White text retained on the photographic hero and inverse controls for contrast.
- Hero uses a neutral photographic scrim instead of a saturated blue overlay. Existing card layout, gallery, map, typography hierarchy and booking finder structure are retained.
- Reuses the existing locally embedded Figtree family for marketing, member portal and CRM; no remote font dependency. Exact pixel rendering can differ by OS/browser.
- Explicit `data-theme="light"`, `color-scheme: only light` and removal of legacy dark-mode overrides. Scoped text-fill, form and autofill protections; no universal forced text colour that would break inverse buttons.
- Text is visible before JavaScript and while awaiting the observer. Scroll reveals still use GSAP or WAAPI but text movement no longer depends on opacity zero; timed cleanup, reduced-motion, tab-hide and back-forward-cache reset prevent stale reveal states.

## Validation in this environment
- 24 public routes generated; nine original automated suites passed (offline fixtures, no real transactions).
- Actual generated homepage rendered in isolated Chromium with local CSS/images/scripts inlined because browser policy blocked loopback navigation. Both emulated OS light/dark settings, 11 widths each (320–1920px), zero horizontal overflow, no page JS exceptions in reduced-motion test. Figtree loaded; all three pricing values and heading computed #171717; each price had text fill #171717 and opacity 1. Native reveal fallback tested with external network blocked, including reduced-motion cleanup. Baseline pricing visibility also tested with JS disabled.
- Screenshots in previews are current desktop/mobile viewport captures and pricing section capture. The earlier reports refer to previous revisions.
- Not verified on physical Mac/Windows/iOS/Android or Safari/Firefox. Real GSAP CDN execution, live portal/CRM, authentication and payment integrations not verified. Full Vite production build blocked by unavailable Linux-native Rollup dependency in supplied/cached Windows dependencies. Clean platform-specific npm install is required; approved legal documents remain absent, as in the previous version. These are not new payment/backend changes.

## Run
Node 22+: `npm ci` then `npm run dev` after configuring the environment from `.env.example`. For a dependency-free marketing preview: `npm run preview:site`. Run `npm run check` and `npm run build` on the deployment machine before deploying. Do not deploy until approved legal documents and live integration checks are complete.
