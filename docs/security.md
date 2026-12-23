# Security baseline

- Deny by default; enforce authorisation on every server-side operation.
- Use a maintained identity provider; require MFA for privileged accounts.
- Keep secrets in deployment secret storage; never commit credentials.
- Use private storage and expiring signed URLs for restricted files.
- Validate and rate-limit public forms; protect against XSS, CSRF, SQL injection, SSRF and IDOR.
- Apply organisation/outstation scope checks in both application logic and database policies.
- Log privileged role, content approval and finance state changes without logging secrets.
- Verify payment webhook signatures and reconcile provider settlement data.
- Minimise personal data; document purpose, lawful basis, retention and rights handling under applicable Kenyan data-protection law.
- Treat youth and pastoral information as restricted; obtain appropriate consent and follow church safeguarding policy.
- Use synthetic data in development and staging.
- Maintain encrypted backups and test restoration.
- Review dependencies, permissions and access at least periodically.

This document is a technical baseline, not legal advice or a substitute for church safeguarding and finance approval.
