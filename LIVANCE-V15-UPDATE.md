# Livance V15 — viewport and CTA polish

- Removed hard-coded brown dropdown states. Current, hover and focus states use the existing brand blue on pale blue; no artificial selection of the first menu item.
- Homepage choice section is viewport-fit on desktop (100dvh at 1050px+ and 650px+ height), with header clearance, equal-height cards, adaptive photos, aligned 48px CTA pairs, and 16px gaps. On smaller devices it grows naturally rather than clipping content.
- Primary blue / secondary outlined blue CTAs for choice cards and header; added Explore workspaces beside the existing hero Enquire action, using the existing workspace URL. Existing routes and form handlers retained.
- Pure-white customer feedback layout retains the existing text and adds a restrained editorial orange rule.
- Public marketing motion uses a trigger at 64% of viewport height on desktop, 70% mobile, rather than pre-entering the viewport. Below-fold elements are armed only after JS initializes; initial visible content stays readable. Focus, reduced motion, printing, visibility and teardown restore pending content. Existing local optional GSAP/ScrollTrigger/Lenis support retained; native WAAPI fallback tested.

## Verification
- Static site generation succeeded; updated dist marketing HTML and assets included. Existing portal bundle retained unchanged.
- Chromium inline rendering harness (real generated homepage and CSS, local motion JS): 320x640, 390x844, 768x1024, 1024x768, 1280x720, 1440x900, 1886x984 and 1920x1080: zero horizontal overflow, no measured card content clipping, no JS page errors in the harness. Desktop measured height matched viewport in the tested sizes. Mobile stacks and grows.
- Native reveal: hidden at 80% viewport position; actively animating at 60%; final opacity 1, no lingering animation; reduced motion removed all pending classes. Hero/outline button colors and 48px height, dropdown blue hover, and white feedback background checked.
- Seven of nine original regression suites passed independently; v6 and v9-api blocked by absent Express dependency. Both additional refined UI and India network checks passed. Full npm/Vite build, installed GSAP/Lenis runtime, live backend/payment, Safari and Lighthouse not tested here. Three legal policy HTML files remain missing in original source; no fabricated legal content added.

## Run
`npm ci` then `npm run dev` (configure existing .env as before). For dependency-free marketing preview run `npm run preview:site`. For production `npm run build`.
