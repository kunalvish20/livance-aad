# Livance React — CRM, checkout and Digio KYC upgrade (18 December 2026)

## What is included

- Removed the double-mounted React Leads workspace; keeps one CRM lead table, with owner/stage filters and actions.
- The public header remains consistent across routes, but the public footer is not mounted in the authenticated React admin route.
- Custom accessible follow-up/date filter picker (desktop and mobile).
- React CRM `Discount codes`: real admin create/disable/enable/usage reporting; server-side validation and pre-GST calculation. This is **not** the demo coupons table from the original standalone HTML.
- React CRM `Virtual offices & KYC`: status list with privacy-safe customer metadata; no raw document numbers or API secrets.
- Virtual office checkout: Guest browses service -> selects plan/add-ons -> enters details -> consents/completes Digio -> review/quote -> Razorpay -> sign in/create account -> manual signed-document and operations activation stage.
- The existing receipt, CRM lead creation, Supabase signup, password recovery and account-claiming code are retained. No new OTP flow.
- Meeting rooms/day passes use existing guest checkout, without Digio KYC.

## Important exclusions / release blockers

1. **Do not go live based only on putting credentials in `.env.local`.** A Digio *DigiStudio KYC template*, enabled API entitlement, callback/SDK semantics and response schema need a real sandbox E2E test. The server deliberately fails CLOSED when it cannot conclusively verify the provider's result.
2. **Digio eSign is not active.** An approved agreement document/template and licensed Digio eSign product are required. No code may mark a service active merely because a Razorpay charge succeeded or KYC returned complete. Admin approval and legally valid signed paperwork must still be implemented/verified per the client agreement.
3. Existing public website is an HTML site shown within the React app via a same-origin iframe. This patch preserves that architecture. An under-1-second load on all networks/devices is **not guaranteed**; a full native React migration and real device profiling are separate tasks.
4. No live hosted Supabase/Razorpay/SMTP/Digio test was run here because external secrets/accounts were unavailable. `npm run build` was not verified in this offline Linux environment because the previous ZIP included Windows-only native build dependencies. Run `npm ci` on your machine before building.
5. The older standalone HTML admin screenshots also show SEO, posts and centre-management screens. These have **not** been converted into full React CMS modules by this upgrade. Existing React availability catalogue can manage current centres/rooms, but third-centre setup needs new validated pricing/route/checkout configuration.
6. The codebase's legal-policy approval guard may block production payment. Do not bypass it; get approval for Privacy Policy, Terms and Refund Policy.
7. Payments are recovered by Razorpay webhook and server reconciliation; a client callback is not proof of capture.

## Install / run

1. Unzip. Open folder in VS Code.
2. `npm ci` (Node.js 22+; fetch matching OS-native dependencies).
3. Copy `.env.example` to `.env.local`.
4. Fill real `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, SMTP config and `RAZORPAY_WEBHOOK_SECRET` **only on the server**. Set approved `PUBLIC_SITE_URL`.
5. Fill `DIGIO_CLIENT_ID`, `DIGIO_CLIENT_SECRET`, `DIGIO_KYC_TEMPLATE` (your *actual* DigiStudio workflow template name), `DIGIO_ENV=sandbox`, `DIGIO_REQUIRE_KYC_FOR_VO=true`. The `.env.example` template name is only an example; verify with Digio.
6. First ensure that all PREVIOUS migrations in the existing project (through `015_guest_checkout.sql`) have been applied, then apply the **new** SQL files in Supabase SQL Editor in this order: `sql/016_digio_kyc.sql` then `sql/017_discount_codes.sql`. Review against your real database schema and back up production data. **Do not re-run `sql/SETUP_ALL.sql` on a populated database**.
7. `npm run check:env`, `npm run check:config`, `npm run check:db`, `npm run check`, `node tests/upgrade-2026-12-18-check.mjs`, `npm run build`, then `npm run dev`. Complete local QA before launch.
8. Configure Razorpay signed webhook at `https://YOUR_DOMAIN/api/v2/checkout/webhook` with required capture/refund events; verify full ₹1/real-price sandbox test before live (price override is NOT free and applies to all orders).
9. In Supabase Auth configure Site URL and redirect allowlist including `/user-login`, verify email delivery and reset-password URLs; do NOT use secrets in `VITE_*` variables or commit `.env.local`.
10. Create a real discount code in Admin -> Discount codes. The old fixture codes in the standalone demo are not seeded into the production database.

## Business scenario QA (must run with your credentials)

- Anonymous user browses service, edits add-ons, sees correct final price and GST, enters valid name/phone/email; invalid input rejected.
- VO KYC created with consent, Digio popup/link completes, provider status is server-side **verified**, changed business/name/selection cannot reuse previous KYC.
- VO payment blocked if KYC `pending`, `review`, `rejected` or missing, and if SQL 016/017 aren't applied. Day pass/meeting room are unaffected.
- If Razorpay modal closes, status is not marked paid; retries preserve payment attempt, webhook reconciliation works. No duplicate booking/payment.
- After captured payment, email receipt, signup/password reset, account claim and dashboard are validated.
- Discount applied by server only; no demo-code assumption, discount scoped to service and minimum checked, GST recomputed.
- CRM admin route has one Leads heading/workspace, no public footer; date calendar is usable by keyboard and pointer; roles/permissions checked for both admins and unauthorized users.
- eSign/activation require signed agreements and admin review; **currently unresolved** (see exclusions).

## Notes on status

This is a **source-code upgrade**, not a certified live release. Treat a passing static/source test as code-level verification only. Complete a Vite build and live sandbox end-to-end tests before deployment.
