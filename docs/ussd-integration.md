# USSD service — *8445#

## Scope
The callback is implemented at POST /api/ussd. It supports a standard form-encoded session callback (sessionId, serviceCode, phoneNumber, text) and JSON equivalents.

## Menu
- Main: 1 Giving, 2 Today's announcement.
- Giving: 1 Tithe, 2 Offering, 3 Contribute.
- Contribute: Thanksgiving, Building fund, Pastoral care, Community outreach.
- Today's announcement reads the latest currently published, non-archived, non-expired church notice.

The USSD channel is an information/menu channel in this release. It does not accept a mobile-money PIN, initiate an STK Push, or mark a payment successful. Members are directed to the authenticated giving portal for payment and official receipts. Tithe requires an approved Jumuiya and verified zone.

## Required deployment configuration
- USSD_CALLBACK_SECRET: at least 32 random characters. Configure the same value in the USSD gateway's callback authentication header (X-USSD-Secret) or bearer token. Never put this value in the browser, PWA manifest, or source control.
- NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are already used by published notices.

## Provider mapping
The network/aggregator must POST to https://holy-spirit-church.vercel.app/api/ussd and map the callback fields to the names above. Set the callback secret in the provider's supported custom header or token field. Confirm whether the provider expects CON/END text responses, callback HTTP timeout and message-length limits before production.

## Activation
The shortcode *8445# is not activated by deploying this application. Safaricom's published USSD request form asks for the selected USSD code, service overview, server location, tariff/charges, projected traffic, activation/deactivation format, response expectations and support contacts. Production checklist includes payment confirmation, completed USSD application and corporate forms, PIN/VAT certificate, signed CSP agreement, production application URL and certificate of incorporation. Testbed requirements include payment confirmation, test URL and ten numbers for whitelisting.

Request the code and written confirmation that it is available and can be provisioned for the intended Kenyan networks. Do not advertise it as active before operator confirmation, testbed testing and production activation.

Official application form: https://www.safaricom.co.ke/images/Downloads/Resources_Downloads/VAS/USSD_Code_Application_Form.pdf
Kenya short-code guidelines: https://repository.ca.go.ke/items/7cb84613-5835-41be-b640-43cafe92f94f
