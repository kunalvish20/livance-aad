# Livance — Unified Header & Footer (React + Public Pages)

This package updates the header/footer presentation and navigation only, using the latest supplied Livance public and admin HTML demos as the visual reference.

## What changed

- The public pre-rendered pages now use the same white Figtree header, orange Book now CTA, Workspaces/Locations dropdowns, mobile hamburger menu, and four-column navy footer.
- The member login, account dashboard, and secure CRM React shell render matching `ChromeHeader` / `ChromeFooter` elements. Authentication and admin authorization remain unchanged.
- The existing demo-based booking iframe uses the same chrome stylesheet and the same footer structure. Demo-only bars are hidden; no demo content has been connected to production payment services.
- The 404 page uses the same shared header/footer and provides a Return home link.
- Navigation items are sourced from `shared/site-chrome.js` in both the SEO generator and the React shell.
- Static SEO pages continue to use `content/settings.json` for phone numbers and addresses. Existing page copy, all 24 routes, canonicals, sitemap, redirects, and the underlying business workflow are untouched.

## Primary changed frontend files

- `shared/site-chrome.js` — common navigation/footer links.
- `client/public/site/unified-chrome.css` — shared responsive design rules.
- `scripts/build-site.mjs` — public and 404 header/footer generation.
- `scripts/polish-site.mjs` — loads unified chrome stylesheet after existing styling.
- `client/src/crm.jsx` — React shell header/footer with mobile menu, role-based CRM access and sign out.
- `client/public/reference/livance-public.html` — iframe demo chrome presentation only; existing live bridge and secure checkout calls remain intact.
- `portal.html` — loads the shared stylesheet on account/admin pages.
- `tests/chrome-consistency-check.mjs` — 24-page + 404 structural checks, real links and admin/iframe alignment.

## Local run

Use a **new empty folder** to avoid stale CSS files from earlier versions, and copy your existing `.env.local` to the root. Do not put the Supabase service-role secret into a `VITE_` environment variable.

```bash
npm ci
npm run check
npm run dev
```

Frontend `http://localhost:5173` · API default `http://localhost:3001` · Admin `http://localhost:5173/admin`.

`npm run dev` starts both Vite and the API. If the admin shows an `ECONNREFUSED` proxy error, check that the API process starts successfully and that `/api/v2/health` responds, before changing any SQL.

## Verified in this environment

- All 24 public routes + 404 generated with a single matching header and footer.
- Footer paths, mobile menu markup, and keyboard Escape behaviour checked. Isolated headless Chromium views at 1440px and 390px had no horizontal overflow.
- Original 24-page main content, titles, descriptions, canonical URLs, `sitemap.xml` and `robots.txt` compared unchanged against the uploaded project.
- `npm run check` passed with pre-existing dependencies made available for test execution: chrome consistency, reference integrity, Razorpay SDK lifecycle and mocked API/permissions cases.
- No hosted Supabase database was contacted by the mocked API test.

## Not verified / pre-launch checks

- Full Vite production compilation could **not** complete in the Linux validation environment because the supplied Windows-origin dependencies do not contain the optional Linux Rollup binary (`@rollup/rollup-linux-x64-gnu`). On a normal machine, `npm ci` installs platform-specific binaries; run `npm run build` there.
- Live Supabase read/write, Razorpay payment capture and real admin session role checks were **not** exercised against your hosted environment.
- Approved `content/legal/privacy-policy.html`, `terms.html`, and `refund-policy.html` are missing from the supplied source. Their resulting noindex legal placeholders and any checkout approval gates were intentionally **not** bypassed.

Do not deploy until the production build, all required legal policy content, and a real test payment / booking / admin session have been verified.
