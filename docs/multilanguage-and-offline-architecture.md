# Multilanguage engineering and offline application architecture

## Core web application
- TypeScript: Next.js App Router pages, components, validation, typed API contracts and server actions. This is the primary application language.
- JavaScript: browser APIs, service-worker runtime and small progressive-enhancement scripts where the platform requires JavaScript.
- CSS: responsive visual system, themes, motion, reduced-motion support and accessible layouts.

## Service languages (add only when a real service needs them)
- Python: scheduled content imports, reporting, data cleanup, PDF generation/validation and optional analytics workers. Run as a separately deployed worker/service, not inside the browser.
- PHP: optional integration adapter only where an existing parish/diocesan system or hosting environment requires PHP. Do not duplicate Next.js business logic without a concrete integration requirement.
- Rust: optional high-performance or security-sensitive standalone service/CLI after profiling demonstrates a need; expose a narrow authenticated API.
- C++: optional native device/edge integration or computational module only when a measured requirement justifies it. Do not ship C++ to the browser for ordinary church workflows.

## Offline-first PWA foundation
The app has a web manifest, SVG install icon, service worker, online/offline indicator, install prompt and offline landing page. The service worker caches public same-origin GET pages and assets using a network-first navigation strategy with cached fallback. It does not intercept POST requests, API routes, admin routes or account routes.

Offline users can view previously cached public pages and static content. The following must remain online-only: M-Pesa STK Push, payment callbacks/status, receipts, login/session validation, member profiles, youth personal data, registrations that write to the server, moderation, admin actions and protected resource purchase checks/download authorisation. The UI must display pending/offline state clearly and never claim an offline payment or submission succeeded.

## Next implementation phases
1. Add a versioned public-content data layer and cache only approved public readings/news/event summaries with expiry and visible last-synced timestamps.
2. Add background sync only for low-risk, non-sensitive draft submissions; require explicit user confirmation on reconnect and server-side deduplication. Never queue payment initiation offline.
3. Add secure authentication, role-based permissions and database-backed event/news/resource management.
4. Integrate Daraja STK Push with provider-verified callbacks and transaction reconciliation.
5. Add Python worker only when PDF processing/reporting requirements are confirmed. Add PHP/Rust/C++ only against a documented integration or performance requirement.

## Localisation
Plan English and Kiswahili first, with a translation catalogue and locale-aware dates/currency (KES, Africa/Nairobi). Church-approved prayers, liturgical texts and readings must be reviewed by authorised church editors; do not machine-publish doctrinal translations without review.

## Release checklist
- Verify install prompt and manifest on Android Chrome and desktop Chromium.
- Verify offline navigation after a successful first online visit.
- Verify cache invalidation when CACHE version changes.
- Verify no API/private/payment response is stored in Cache Storage.
- Test online/offline transitions and slow-network behaviour.
- Run npm run typecheck, npm run lint and npm run build before production promotion.
- Test keyboard navigation, screen-reader labels and reduced-motion preferences.
