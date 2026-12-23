# Architecture baseline

## Decision
Begin as a modular monolith using the Next.js App Router. Avoid microservices until measurable scale or operational requirements justify them.

## Logical layers
1. Experience: public portal, member workspace and role-specific administration.
2. Application domains: identity, organisation, content, events, ministries, finance, community, advertising and notifications.
3. Data/integrations: PostgreSQL, private object storage, payment gateway, email/SMS/push.
4. Operations: CI, monitoring, backups, secrets and incident response.

## Data ownership and scope
Every organisation-owned record must be scoped to its parish/outstation. The intended hierarchy is Diocese → Parish → Outstation → Ministry, but actual governance and naming must be validated by church leadership. Enforce scope in server-side queries and database policies, not merely in the UI.

## Planned domain entities
Organisation, Outstation, Ministry, UserProfile, RoleAssignment, ConsentRecord, Announcement, Event, Registration, VolunteerShift, Contribution, PaymentAttempt, LedgerEntry, Receipt, ReconciliationBatch, CommunityProject, AssistanceRequest, Advertiser, Campaign, CreativeAsset and AuditEvent.

## Integration boundaries
Use provider adapters for authentication, payments and messaging. Verify payment webhooks server-side, make handlers idempotent and reconcile settlement records. Never store card security codes or mobile-money PINs.

## Time and identifiers
Use UUID primary keys, UTC timestamps in storage and Africa/Nairobi for display. Use migrations for all schema changes.
