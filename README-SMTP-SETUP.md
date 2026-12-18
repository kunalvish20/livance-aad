# Livance — SMTP-only CRM mail setup (no Resend)

This project adds a server-side SMTP transport (Nodemailer) to the existing CRM. No credentials are bundled, SMTP host/username/password are not available to frontend JS, and no live emails were sent during preparation.

## Configure

In `.env.local`, keep your existing Supabase/Razorpay config and add:

```dotenv
SMTP_HOST=YOUR_MAIL_PROVIDER_SMTP_SERVER
SMTP_PORT=465
SMTP_USER=invoices@livance.co.in
SMTP_PASSWORD=YOUR_MAILBOX_OR_APP_PASSWORD
EMAIL_FROM=Livance <invoices@livance.co.in>
SMTP_SEND_INTERVAL_MS=6000
```

- Port 465: TLS from connection. Port 587: STARTTLS required. Do not turn off certificate verification.
- Confirm exact host and sender permissions with your mailbox provider (Hostinger Email, Zoho Mail, Google Workspace, etc.). A mailbox password or provider-supported app password may be required. **Never share SMTP passwords in chat or commit to Git**.
- For an authenticated sender, publish the SPF, DKIM, and DMARC DNS records specified by the email provider. Allow time for DNS propagation.
- Run `npm ci`, `npm run check:smtp` and `npm run dev`. The check reports only whether config variables are populated, **not** that the SMTP server accepted an email.
- From Admin → Email, send **one** test email to your own mailbox. Confirm it is received and not marked as spam. The CRM shows `sent` only when the SMTP server accepted the message; inbox delivery requires separate delivery evidence.
- Admin → Payments → `Email receipt` sends a verified payment receipt to the **member email already stored in the paid transaction**, with a corresponding `livance_email_logs` record. It does not allow arbitrary recipient overrides.
- CRM marketing bulk mail requires recorded opt-in and honours suppression; max 20 recipients per request. This is separate from **transactional** payment receipt emails, which do not require marketing opt-in.

## 100 emails per day

100 legitimate invoices/receipts per day is feasible with a mailbox plan that permits that volume. This implementation spaces sends at least 6 seconds apart **per API process** to avoid bursts. The provider's official sending quotas, bounce handling, reputation policies and any new-mailbox warm-up still apply; no one can guarantee an account will never be limited or suspended. The in-process interval is not a global multi-server daily quota. Do not turn this into a marketing blast using invoice recipients.

## Scope / limitations

- SMTP replaces the previous Resend REST sender for CRM mail, lead notifications, booking-request notifications and existing marketing-consented mail flows.
- **Verified payment receipt** emailing added from admin Payments. A receipt **is not** a statutory GST invoice. The existing internal manual-invoice records are explicitly labelled internal receivables. No GST PDF invoice generator, tax invoice numbering or automatic invoice emailing was created in this SMTP-only update. Those require approved seller GST identity, GST rules, invoice-series design and secure server-side document generation.
- No guest pay-before-login feature is introduced by this SMTP update. Existing checkout still requires authentication unless separately migrated.
- Automated provider verification / live 100-recipient test was not possible without an actual SMTP mailbox and secrets.
- Nodemailer 10.6.7 was added to package manifest and lock. Install npm dependencies with internet access using `npm ci`. A production build was not executed here because package installation was unavailable in this environment.
- Email logs are in Supabase `livance_email_logs` as already used by the project. Provider rejects and API errors are logged as `failed`; inbox placement is not tracked by SMTP alone.
