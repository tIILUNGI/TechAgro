# TECAGRO ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Architecture (Foundation)

## Overview

TECAGRO uses a modular-monolith foundation:

- **apps/web**: Next.js (TypeScript) dashboard and user workflows.
- **backend**: FastAPI service exposing versioned REST APIs (`/api/v1`).
- **PostgreSQL + PostGIS**: relational + geospatial persistence.
- **ai/**: reserved for model training/inference pipelines (future phases).

## Current implemented slice

- Health check with DB connectivity.
- Auth foundation: register/login/me/logout/change-password, JWT Bearer tokens, PBKDF2 password hashing.
- User management (org-scoped): list/create/update role/active (admin-managed).
- RBAC permission matrix enforced on backend endpoints (users/orgs/farms/parcels) + basic org isolation.
- Organization, Farm, Parcel, CropCycle create/list/update (real persistence) with authenticated access.
- Parcel geometry stored as PostGIS geometry (SRID 4326), GeoJSON accepted/returned by API.
- Frontend login/register flow, session guard, real user context, admin users page.
- Audit log model/service + admin audit endpoint for key actions.
- Backend automated tests (pytest + FastAPI TestClient) covering auth, RBAC, audit and core CRUD flows.

## Domain foundation

- Organization 1-N Users
- Organization 1-N Farms
- Farm 1-N Parcels
- Parcel 1-N CropCycles

All primary keys are UUIDs. Timestamps are stored in UTC.

## Design decisions

- **Monorepo** for coordinated evolution across web/backend/infra/docs.
- **Modular monolith** (not microservices) to keep early delivery fast and coherent.
- **PostGIS geometry on Parcel** to support spatial queries and map rendering later.
- **No fake data / no mock API** for implemented operations.
- **Placeholders** for future modules are explicit and non-simulated.

## Next architecture steps

- Authentication + RBAC (server-enforced).
- Crop/CropCycle APIs and UI.
- Geometry editor (MapLibre draw) + spatial validation.
- Audit logging and observability.
- Satellite/vision pipelines with evidence/provenance metadata.
