# Leads CRM UI update (18 December 2026)

This update is based on the user's screenshot of `/admin` → Leads (CRM).

## Fixed
- A duplicated page heading and duplicated toolbar were shown because both the generic admin titlebar and the LeadsWorkspace header rendered. The generic titlebar is now omitted in the Leads tab; other admin pages still render it.
- The standalone List/Board switch had excessive whitespace; it now sits beside the Pipeline label.
- The lead list uses a defined 9-column table layout to keep the contact, requirement, stage, owner, follow-up, amount, date, and actions aligned.
- Desktop filters and cards have more consistent spacing, and mobile buttons/filters use a responsive two-column/one-column layout.
- The bulk-email action remains available inside the single Leads toolbar.
- On small screens, Board view no longer renders a second copy of leads below the board.

## Unchanged
- Supabase tables, permissions, leads, stages, assignment, note history, email, discount, Digio, Razorpay, auth, payments, booking and API logic.
- Environment variable names; no SQL migration is needed.

## Validation
Run `npm ci && npm run build` and inspect `/admin` -> Leads at desktop, 1280px laptop, 768px tablet and 390px phone. Test List, Board, stage chips, search, filters, Add lead, export, bulk email, owner/stage changes and follow-up calendar with an authorized account.

The patch is scoped to source and CSS. Live database, user account, browser and provider integrations have not been verified in this build environment.
