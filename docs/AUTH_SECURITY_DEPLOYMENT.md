# Authentication security deployment checklist

This release keeps Supabase Auth as the only password authority. Application tables must never store plaintext passwords, password hashes, recovery tokens, or access/refresh tokens.

## Supabase Auth dashboard settings

In the Supabase project for Holy Spirit Catholic Church:

1. Authentication → URL Configuration → add the production redirect URL:
   - `https://holy-spirit-church.vercel.app/auth/reset`
2. While validating the Vercel preview, temporarily add the exact preview redirect URL:
   - `https://holy-spirit-church-git-security-auth-hard-23afcf-mycogoldafrica.vercel.app/auth/reset`
   Remove the preview URL after acceptance.
3. Authentication → Sign In / Providers:
   - Keep email confirmation enabled for member sign-up.
   - Set minimum password length to at least 12 characters.
   - Enable leaked-password protection (Have I Been Pwned). Supabase documents this feature as Pro plan and above.
   - Keep password recovery links/OTP expiry at 1 hour or less.
   - Configure custom SMTP before relying on production recovery emails; Supabase's built-in sender is rate-limited and best-effort.
4. Enable MFA for Supabase organization/project administrators. Enroll TOTP for church super-administrator accounts where the application MFA flow is enabled and tested.

## Application behavior

- Sign-in and sign-up are same-origin JSON POST requests.
- Auth responses are marked no-store.
- Access and refresh tokens are stored in HttpOnly cookies, never localStorage.
- Access cookies are short-lived; refresh tokens rotate through Supabase Auth and the refresh cookie expires after 14 days.
- Logout revokes the current Supabase session where possible and clears both cookies.
- Password recovery responses do not reveal whether an email address has an account.
- Recovery links are exchanged for a short-lived HttpOnly session; successful password changes revoke the session and clear cookies.
- Supabase Auth applies its own endpoint/IP rate limits. Do not add an in-memory-only limiter to Vercel serverless routes as a substitute for a shared rate limiter.

## Acceptance tests before production

1. Create a new member with a 12+ character password and verify email confirmation is required.
2. Confirm no password value appears in profiles, logs, localStorage, sessionStorage, or admin user listings.
3. Verify wrong-password sign-in fails and does not create an application session.
4. Request recovery for both a registered and unregistered address; the UI must show the same response.
5. Open a valid recovery email on the production host, set a new password, and confirm the old password fails while the new password succeeds.
6. Verify expired/reused recovery links fail.
7. Verify cross-origin POST requests to login, signup, recovery, and password update are rejected.
8. Verify sign-out revokes the session and removes both cookies.
9. Confirm admin/finance endpoints reject a normal member and that financial data remains protected by RLS.
