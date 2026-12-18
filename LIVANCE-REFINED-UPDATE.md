# Livance — editorial UI and motion update

Base: Livance-Corporate-India-Network-Final.zip. Original content, API, portal, booking, payment, and India connectivity map retained. Changes are scoped to the generated public marketing website; transactional and admin screens intentionally retain native behavior.

## Run locally

Requires Node.js 22+ and internet access to npm for the full project.

```sh
npm ci
npm run dev
```

`postinstall`, `predev` and `prebuild` copy the pinned GSAP 3.13.0 / ScrollTrigger and Lenis 1.3.11 assets from node_modules into `client/public/site/motion-vendor`. The HTML generator includes the enhancement module only when all three files exist. No runtime CDN dependency. The default native IntersectionObserver + Web Animations path remains fully usable if vendors are unavailable. On mobile and reduced-motion devices, native scrolling is retained. To test marketing pages without installing anything: `npm run preview:site` (port 4174). Full production: `npm run build`.

## Changes
- FAQ: native details/summary behavior, plus for closed and minus for open.
- How it works: two selectable service journeys, three steps each, illustrative UI and existing approved photos, real service CTAs; no claim of live floor availability or QR access.
- Get in touch: light orange repeating dot pattern, centered CTA and original contact links.
- Enquiry: split editorial layout, responsive field grid, retained names, validation, honeypot, status and submission contract.
- What do you need: minimum 100svh (not fixed height, to avoid cutting off cards or text on short/mobile viewports).
- Public pages: coordinated one-time progressive reveal, guarded plain-text line splitting, image scale/translation, staggered CTAs/FAQ/steps, reduced-motion and focus cleanup. Initial hero stays readable. Optional GSAP ScrollTrigger and desktop Lenis after local installation. No animation added to checkout, member or admin portal screens.

## Verification and limitations
- All nine existing regression suites and the India network test pass. New UI contract test: `node tests/refined-ui-check.mjs`.
- Static generation succeeded. Chromium inline rendered harness passed at 320, 390, 768, 1024, 1440, and 1920 px: no horizontal overflow, no page errors in the tested scripts, both service tabs and steps, FAQ open/close, form input and reduced-motion cleanup. Contact route checked at 390 and 1440 px. Browser harness used generated HTML, embedded local images/CSS and native motion scripts; it was not a live end-to-end HTTP or API test.
- npm registry/CDN access was blocked in the editing environment. GSAP/Lenis assets were not downloaded; new pinned lock entries are not registry-validated, and npm ci / GSAP / Lenis behavior must be checked on the target machine. The lock additions omit unavailable integrity hashes. If npm ci reports a lock error, run `npm install` once, then commit the resulting lock file. The included static dist is refreshed but the pre-existing portal bundle is preserved, not rebuilt. Original dependencies were Windows binaries; no complete Linux Vite build was verified.
- Safari, real mobile devices, production PageSpeed and live transactions were not tested. Existing missing legal policy source files remain unchanged and render awaiting-approval placeholders. Do not deploy before approving them. No promise of 100 Lighthouse scores.
