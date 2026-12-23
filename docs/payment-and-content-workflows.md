# Parish payment and content workflows

## Important release gate

The giving and resource pages are user-interface foundations only. They do not initiate or accept payments. Do not enable collection until the parish finance team has approved the merchant account, payment descriptions, reconciliation process, refunds, receipt wording and data-retention policy.

## M-Pesa Daraja STK Push

Required server-only Vercel environment variables (never prefix with NEXT_PUBLIC_):

- MPESA_ENVIRONMENT (sandbox or production)
- MPESA_CONSUMER_KEY
- MPESA_CONSUMER_SECRET
- MPESA_SHORTCODE
- MPESA_PASSKEY
- MPESA_TRANSACTION_TYPE (approved Daraja transaction type)
- MPESA_CALLBACK_URL (HTTPS endpoint on the production domain)

Before production activation:
1. Confirm the church's registered Paybill/Till/shortcode and legal payee identity with the parish finance office.
2. Obtain Daraja credentials through the authorised Safaricom account owner.
3. Configure the callback URL and validate provider callback signatures/fields according to current Daraja documentation.
4. Persist an immutable pending transaction before sending the STK request.
5. Generate a unique account/reference per contribution or resource purchase.
6. Verify the callback server-side, enforce idempotency on provider checkout/request IDs and receipt numbers, and reconcile with provider records.
7. Never mark a payment successful from a browser redirect, client response, or unverified callback.
8. Issue a receipt and grant document access only after verified success.
9. Keep donor phone numbers and transaction details private; restrict finance access and audit all administrative actions.
10. Test timeouts, duplicate callbacks, cancelled prompts, insufficient funds, wrong PIN, retries, refunds and reconciliation in sandbox before production.

Normalize Kenyan mobile numbers to 2547XXXXXXXX or 2541XXXXXXXX; reject invalid prefixes and lengths. Never log full phone numbers, credentials, passkeys or access tokens.

## Product catalogue

- Palm Sunday leaflets: KES 20
- Church songs collection: KES 20
- Sunday readings: KES 20

The catalogue price must be checked again on the server; never trust a browser-supplied amount. Resource records need an approved title, version, price, storage object, publication status and document checksum. Use private storage and short-lived signed download URLs. A user must own a verified successful purchase for the exact resource version before a download is issued.

## Calendar and publication

Maintain separate event categories for church-wide, youth, upcoming and past activities. Event publication should require an authorised coordinator/editor role. Store start/end timestamps with Africa/Nairobi timezone, venue, audience, capacity, registration state, safeguarding notes and cancellation status. Public calendar queries must not expose private attendee lists.

## Community and advertising

Community posts and sponsored placements require moderation. Mark sponsored content clearly, set expiry dates, identify the advertiser, and provide reporting/removal controls. Do not sell placement in ways that imply church endorsement of a product or organisation without explicit written approval.

## Required database entities

- profiles and role assignments
- events and event registrations
- announcements and community posts
- resource catalogue and resource versions
- resource purchases and verified payment transactions
- receipts and reconciliation records
- sponsorship campaigns and banner placements
- moderation actions and audit events

Every exposed table must have Row Level Security. Finance data, private youth information and pastoral support requests require restrictive policies and server-side authorization. No public write access should be granted to financial or youth records.

## Release blockers

- No church Supabase project/database is currently connected to this repository.
- No authorised Daraja merchant credentials or callback configuration have been supplied.
- No approved Palm Sunday leaflet, songbook or readings PDF files have been supplied.
- No confirmed event feed or parish calendar data has been supplied.

Until these dependencies are completed and tested, the UI must remain explicit that payments and protected downloads are not active.
