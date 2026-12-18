# Livance — Demo 1 reference update

The homepage now renders `content/workscape-home.html`, directly derived from the supplied Demo 1 HTML. The twelve main sections retain their source order and content structure. Existing production header/footer data, SEO metadata, canonical URLs, contact details, pricing substitutions, photo approval gates, booking finder and enquiry form generator remain active. Demo URLs and switchers are excluded. The original footer column layout is retained without the preview switcher or extra decorative wordmark on the homepage.

The source linked external stylesheets (`workscape-theme.css`, `demo-bright.css`, etc.) which were not provided; the reference CSS is therefore reconstructed, not a pixel-perfect reproduction. The original `/site/image.png` is absent from both supplied project archives; the existing approved `home-hero.webp` is used instead. All other reference images and the supplied dotted SVG are retained, subject to existing photo approvals. The map's zoom and reset controls work locally; live member data is not configured and no sample activity is shown. The gallery pauses automatically offscreen and supports reduced motion.

The brand tokens remain #FFFFFF, #2563EB and #F97316, with contrast-safe blue/orange variants and white tints. The underlying portal/CRM, API, SQL, authentication and payment verification code has not changed in this revision.

## Verification for this revision

- Static generator: all 24 public routes generated successfully.
- Existing automated tests: all nine suites passed using temporary original bundled dependencies (offline fixtures; no live database or payment).
- Chromium isolated HTML rendering: home at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440 and 1920px: no horizontal overflow or JS errors. Tested mobile menu Escape, booking tabs, date selection, FAQ, slideshow pause/play, map zoom/reset and Delhi NCR selection. See `previews/reference-browser-results.json`.
- Preview screenshots: `previews/home-desktop.png` and `previews/home-mobile.png` are full-page images from the updated HTML. Other route screenshots are carried over from the previous revision.
- The dependency-free preview returned HTTP 200 through curl. Chromium direct localhost navigation was blocked by the environment, so browser checks used locally generated HTML with inline assets. Full network, Safari, Firefox, mobile hardware and authenticated/payment flows were not verified.
- Production Vite build could not complete with the original Windows dependencies on this Linux host. Install clean dependencies with Node 22+ (`npm ci`) before building.
- The previous legal-file blocker remains: `content/legal/privacy-policy.html`, `terms.html` and `refund-policy.html` are absent even though the settings mark them approved. Supply genuine approved files and verify privacy/payment gates before production.

## Run

For a dependency-free marketing preview: `npm run preview:site` (http://127.0.0.1:4174).
For the complete application: restore secure environment variables using `.env.example` as a guide, then run `npm ci`, `npm run dev` (http://localhost:5173), `npm run check`, and `npm run build`. No environment secrets or dependencies are included in the ZIP.
