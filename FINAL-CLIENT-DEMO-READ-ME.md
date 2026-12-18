# Livance — customer payment and account recovery hotfix

Source based on `Livance-Digio-KYC-405-429-409-Hotfix.zip` supplied in this conversation.

## Applied

- After a **server-confirmed paid payment**, account-claim errors now show a **single calm success notice**: `Your payment is saved.` The previous client-visible internal backend/Supabase error is not displayed.
- Failed account claims do **not** clear the existing pending booking-recovery token or change the verified payment status.
- The account-claim API separately checks the purchaser email and its confirmation before the database RPC. It returns non-sensitive issue codes and logs a diagnostic internally, not a technical error to the customer.
- Checkout email is saved alongside the existing claim token **in sessionStorage in the same browser tab** and prefilled on the login/sign-up form, reducing accidental mismatched-account claims.
- After the server verifies a payment is `paid`, a same-tab guard prevents a second Razorpay payment attempt while that paid order is waiting for account linking. The customer is redirected to account access instead.
- Confirmation notice has calm green styling, not orange/red error styling.
- Includes previous Digio 405/429/409 source hotfix and existing virtual-office KYC gate. Does **not** bypass mandatory KYC or enable checkout based on an untrusted SDK callback.

## Quick setup (test/sandbox only)

1. Preserve your existing running folder and database backup.
2. Extract the ZIP, open `Livance-React` in VS Code.
3. Copy `.env.example` to `.env.local` and insert your **own** secrets. Never expose these or prefix server secrets with `VITE_`.
4. Check that migrations through `sql/015_guest_checkout.sql`, `sql/016_digio_kyc.sql`, and `sql/017_discount_codes.sql` have been applied, in order. **Do not re-run `SETUP_ALL.sql` against an active database.** No new SQL migration is required for this hotfix.
5. Run `npm ci`, then `npm run check:env`, `npm run check:config`, `npm run check:db`, `npm run check:demo`, then `npm run dev`.
6. Use **matching sandbox credentials** for Digio and Razorpay. Check that the Digio KYC workflow is enabled for the sandbox account. Razorpay guest checkout also requires configured webhook secret and SMTP. `CHECKOUT_AMOUNT_INR=1` is for isolated tests only.
7. Test `/virtual-office` -> plan -> customer details -> Digio consent/verification -> server `verified` -> Razorpay test payment -> `/user-login` -> sign in/sign up using **the same email used to pay** -> dashboard. If email confirmation is required, verify the email first. Do not pay again for the same order.
8. Use `/admin` to inspect bookings and customer records; validate paid orders in Supabase and test emailed PDFs.

## Production safety and known incomplete verification

- Payment confirmation is server-authoritative and never set from the browser.
- Account linking requires the **confirmed purchasing email**; it cannot be silently linked to another signed-in account. Payment can be captured even if booking linking is pending. The claim is retained for recovery; operations must resolve actual DB errors.
- Do not imply that a green `Your payment is saved.` confirmation means account linking or service activation has completed. Verify the booking in dashboard/admin.
- `DIGIO_ESIGN_TEMPLATE` being set does **not** create a complete eSign implementation; approved agreement/eSign and activation remain outstanding in this source.
- Digio status mapping must be tested against your account's **actual** provider response. Razorpay capture/webhook, SMTP delivery, Supabase migrations, auth email confirmation and live UI were not end-to-end exercised here.
- Local source regression checks passed (`npm run check:demo`), and inline JS syntax checks passed. The full build/integration suite could not be completed in this environment because `npm ci` dependency installation timed out. Do not call this production-certified without live validation.
- Existing `tests/guest-source-check.mjs` has an old assertion against the presence of legal-content files despite `content/settings.json` marking them approved. Verify client-approved legal copy rather than removing legal files just to satisfy that stale test.

## If payment is paid but booking is not visible

1. Stay signed in with the **purchasing email**, and confirm that address.
2. Revisit the login/dashboard page in the same browser tab, or open the private recovery link sent to the purchase email. A claim attempt is idempotent and does not initiate another payment.
3. In the admin SQL editor, inspect the paid row without updating payment status:

```sql
select id, status, guest_email, user_id, booking_request_id, paid_at
from public.livance_checkout_orders
where status = 'paid'
order by paid_at desc
limit 10;
```

4. If paid and unclaimed, inspect the `[guest claim]` server log and the confirmed-email state. Do not manually mark payments `paid`, do not disable the confirmed-email restriction, and do not create a replacement paid order.

**Security:** rotate the Digio Client Secret previously revealed in screenshots, and avoid committing `.env.local`.
