# TECAGRO â€” PRD (Foundation)

## Product
**TECAGRO** (AgriTech / DeepTech) â€” Intelligent Agriculture Ecosystem for Angola and African markets.

**Vision:** "An integrated technological infrastructure that connects every stage of agricultural production, from land preparation and cultivation to harvesting, post-harvest management, storage, traceability and commercialization."

**Tagline:** "From Soil to Market. Powered by Intelligence."

## Modules (target)
1. **TECAGRO GROW** â€” production, farms/parcels, crop cycles, monitoring, satellite/climate.
2. **TECAGRO HARVEST** â€” harvest planning, records, batches, CV maturity support.
3. **TECAGRO POSTHARVEST** â€” quality, grading, storage, losses, traceability.
4. **TECAGRO MARKET** â€” inventory, listings, orders, commercial history.
5. **TECAGRO INTELLIGENCE** â€” cross-module risk/recommendations with evidence provenance.

## Current phase (completed): Technical Foundation
Scope delivered:
- Monorepo (`apps/web`, `backend`, `ai`, `infrastructure`, `docs`)
- Next.js dashboard shell + navigation + required placeholder pages
- FastAPI `/api/v1` with health, organizations, farms, parcels (real DB persistence)
- PostgreSQL + PostGIS (Docker), Alembic migration
- Frontend-backend integration for health/farm/parcel create+list
- Setup documentation

## Foundation acceptance criteria
- Starts locally (DB + backend + frontend)
- Frontend connected to backend
- PostgreSQL/PostGIS connected
- API docs exposed (`/docs`)
- Farm/parcel create and list work (real API + DB)
- Setup instructions included

## Non-goals (foundation)
- No auth/RBAC enforcement yet
- No real satellite/CV/harvest/postharvest/market business logic yet
- No fake production data or simulated AI results

## Next phase (priority)
Phase 2 hardening (in progress): identity/RBAC. Completed: auth foundation (register/login/me/logout, JWT, password hashing), protected API routes, basic org isolation, user management (admin), RBAC permission matrix enforced on implemented endpoints, frontend login/session/users admin page. Remaining: forgot-password reset flow, invitation/email verification, broader audit coverage, full permissions across future modules, crop cycle CRUD, parcel geometry editing.
