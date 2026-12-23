# Holy Spirit Catholic Church — Digital Platform

A mobile-first church and community platform, initially scoped for Holy Spirit Catholic Church (outstation), within the Ruai Parish / St. Peter's context. Organisational naming and delegated authority must be confirmed by church leadership before public launch.

## Product goals
- Publish approved church news, notices, services and events.
- Support ministries, youth activities, volunteering and community initiatives.
- Provide secure member accounts and role-scoped administration.
- Introduce transparent, auditable giving workflows after finance approval.
- Support clearly labelled, moderated local sponsorships and banners.

## Technology
- Next.js App Router, React and TypeScript
- CSS design tokens and responsive components
- Planned PostgreSQL data layer and managed authentication
- GitHub Actions for continuous integration

## Local development
1. Install Node.js 20.9+ and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and configure only the values required by the feature being developed.
4. Run `npm run dev` and open http://localhost:3000.

## Engineering rules
- Never commit secrets, real member records, donor data or private pastoral information.
- Never trust client-side role checks; enforce permissions on the server and database.
- Do not represent a payment as successful until a provider response is verified server-side.
- Use synthetic data in development and staging.
- Keep youth information private and follow church-approved safeguarding procedures.
- All public content, financial workflows and sponsored placements require the relevant church approval.

## Current status
Foundation scaffold only. Authentication, database, payments, messaging and administration workflows are not yet implemented. Do not use this starter to collect real personal or financial data until those controls are implemented, tested and approved.

See [project documentation](docs/architecture.md), [security baseline](docs/security.md), and [product requirements](docs/requirements.md).
