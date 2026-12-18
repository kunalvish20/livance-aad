# Livance — screenshot-driven premium update

## What changed
- Production home template retains all 12 existing sections. Hero uses the approved Delhi coworking floor photo with white headline and a separate white right-side note; overlapping four-tab booking finder on desktop, stacked form on phones.
- Two image-led choice cards, one blue/white and one white/blue; three equal image-led virtual office pricing cards with existing checkout plan parameters, inclusions and authoritative configured pricing.
- Two-column process cards, split heading/accordion FAQ, responsive gallery and community map retained. Existing approved photo gates remain active.
- Shared one-shot viewport animation for public pages: measured text-line masks, staggered reveals, image masks, mild hero photo scale and reduced-motion handling. GSAP 3.13.0 is requested asynchronously from jsDelivr; when unavailable the Web Animations API supplies the same reveal behavior. No smooth-scroll hijacking or blocking loader. No GSAP license files are bundled. The animation script does not require CDN availability to show content.
- Source design colours are white #FFFFFF, blue #2563EB, orange #F97316, with tints and contrast-safe shades. The exact original blue-desk hero asset is not in the supplied source. Genuine existing workspace photography was substituted; reference URL could not be retrieved.
- No server, SQL, authentication, payment verification or CRM business-logic changes.

## Verification
- 24 public routes generated; all nine existing automated suites passed (offline fixtures).
- Isolated Chromium render: 11 widths (320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920), no horizontal overflow. Mobile menu, booking tabs/calendar, FAQ, map and gallery controls passed.
- Native motion fallback: normal-motion scroll triggered reveals; reduced-motion reset cleared pending reveals; all five newly added photo cards present; no browser JS exceptions in the short motion test. A longer full-scroll test timed out while attempting to scroll every pending element; no claim of complete motion coverage. GSAP CDN was unreachable in this environment, so its execution path and real-device frame rates were not verified.
- Full Vite build blocked by platform-specific original dependencies (Vite executable permission failure). Install clean dependencies on your development machine. Live auth, payments, enquiry delivery, real-device Safari/Firefox and performance metrics were not verified. Existing missing legal HTML remains a release blocker.

## Run
Use Node.js 22+.
- `npm run preview:site` — static public design preview, no dependencies required, http://127.0.0.1:4174.
- `npm ci` then `npm run dev` — complete application, with secure environment settings from `.env.example`.
- `npm run check` and `npm run build` before deployment. Restore approved legal files and verify live integrations in test mode before real payments.

Current full-page screenshots: `previews/home-desktop.png` and `previews/home-mobile.png`. Historical report files document earlier versions, not this revision.
