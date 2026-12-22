# TECAGRO — Technical Foundation

TECAGRO is an intelligent agriculture ecosystem for the Angolan and African markets. This repository contains the technical platform foundation plus integrated base modules up to Phase 10 (rules-based intelligence, notifications and CSV exports).

> Scope note: phases 0–10 are implemented as integrated base slices (real DB/API/UI/tests). Some capabilities remain intentionally limited by external dependencies: SMTP delivery requires configuration, Sentinel/HLS live ingestion is not connected, and the vision model is an experimental baseline (not agronomically validated).

## Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn-style UI components, MapLibre GL
- **Backend:** Python, FastAPI, SQLAlchemy 2, Pydantic v2, Alembic
- **Database:** PostgreSQL + PostGIS
- **Infrastructure:** Docker Compose (local-first)

## Repository structure

```text
TechAgro/
├── apps/
│   └── web/                 # Next.js dashboard
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Versioned API endpoints
│   │   ├── core/            # Config and DB session
│   │   ├── models/          # SQLAlchemy domain models
│   │   └── schemas/         # Pydantic schemas
│   ├── migrations/          # Alembic migrations
│   ├── tests/
│   ├── alembic.ini
│   └── requirements.txt
├── ai/                      # Reserved for AI pipelines (future phases)
├── infrastructure/
│   └── docker/initdb/       # DB init (PostGIS extensions)
├── docs/
├── docker-compose.yml
├── .env.example
└── README.md
```

## What is implemented (foundation)

### Frontend (apps/web)
- Professional enterprise dashboard shell (sidebar + header + mobile nav)
- Organization/user context in header (foundation/dev context)
- Working navigation for all required pages:
  - Overview (`/`)
  - Farms (`/farms`)
  - Satellite monitoring placeholder (`/satellite`)
  - Computer vision scanner placeholder (`/vision`)
  - Harvest management placeholder (`/harvest`)
  - Post-harvest management placeholder (`/postharvest`)
  - Intelligence center placeholder (`/intelligence`)
- Real API integration (no mock responses) for:
  - Health status
  - Organization listing/creation (supporting farm flow)
  - Farm listing/creation
  - Parcel listing/creation
- Loading, empty, and error states on data-driven screens
- MapLibre base map (OpenStreetMap tiles) on overview

### Backend (backend)
- FastAPI app with OpenAPI docs (`/docs`)
- API versioning under `/api/v1`
- Endpoints:
  - `GET /api/v1/health` (includes DB connectivity check)
  - `POST /api/v1/auth/register` (creates organization + admin user)
  - `POST /api/v1/auth/login`
  - `GET /api/v1/auth/me` (Bearer token)
  - `POST /api/v1/auth/logout`
  - `POST /api/v1/auth/change-password` (Bearer token)
  - `GET/POST /api/v1/organizations` (auth required; org-scoped)
  - `GET/POST/PATCH /api/v1/users` (auth required; admin-managed, org-scoped)
  - `GET /api/v1/audit-logs` (auth required; admin-scoped)
  - `GET/POST /api/v1/farms` (auth required; org-scoped)
  - `GET/POST /api/v1/parcels` (auth required; org-scoped)
  - `GET/POST/PATCH /api/v1/crop-cycles` (auth required; org-scoped via parcel/farm)
- JWT auth (Bearer) + PBKDF2 password hashing
- Basic RBAC permission matrix + organization isolation on endpoints
- SQLAlchemy models + Pydantic schemas
- Centralized error handling (validation, DB, unhandled)
- CORS configured via environment

### Domain models (initial)
- `Organization` (UUID, timestamps)
- `User` (UUID, FK to organization)
- `Farm` (UUID, FK to organization)
- `Parcel` (UUID, FK to farm, **PostGIS geometry column prepared**, SRID 4326)
- `CropCycle` (UUID, FK to parcel)

### Database
- PostgreSQL + PostGIS via Docker Compose
- Alembic migration: `001_initial_foundation`
- PostGIS extensions enabled (`postgis`, `pgcrypto`)

## Local setup

### Prerequisites
- Docker Desktop (running)
- Python 3.11+ (tested with Python 3.14)
- Node.js LTS (tested with Node 24)

### 1) Configure environment

Copy the example env file (optional; defaults work for local Docker setup):

```powershell
Copy-Item .env.example .env
Copy-Item .env.example backend\.env
```

> Note: the default DB port is `5433` to avoid conflicts with an existing local PostgreSQL on `5432`. Change `POSTGRES_PORT` / `DATABASE_URL` if needed.

### 2) Start PostgreSQL + PostGIS

```powershell
docker compose up -d db
```

### 3) Backend setup & migrations

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install --upgrade pip
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\alembic upgrade head
```

### 4) Run backend API

```powershell
cd backend
.\.venv\Scripts\python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API: http://127.0.0.1:8000
- Docs (OpenAPI): http://127.0.0.1:8000/docs
- Health: http://127.0.0.1:8000/api/v1/health

### 5) Run frontend

```powershell
cd apps/web
npm install
npm run dev
```

- Web: http://localhost:3000

## Quick API smoke test (PowerShell)

```powershell
# health
Invoke-RestMethod http://127.0.0.1:8000/api/v1/health

# create organization (required before creating a farm)
$org = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/v1/organizations -ContentType "application/json" -Body '{"name":"Organização Demo","slug":"organizacao-demo"}'

# create farm
$farm = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/v1/farms -ContentType "application/json" -Body ("{\"organization_id\":\"$($org.id)\",\"name\":\"Fazenda Rio Verde\",\"province\":\"Huíla\",\"area_ha\":120.5}")

# list farms / parcels
Invoke-RestMethod http://127.0.0.1:8000/api/v1/farms
Invoke-RestMethod http://127.0.0.1:8000/api/v1/parcels
```

## Environment variables

See `.env.example`. Key variables:

- `DATABASE_URL` — SQLAlchemy connection string (PostgreSQL/psycopg)
- `POSTGRES_*` — Docker DB bootstrap
- `CORS_ORIGINS` — allowed frontend origins
- `NEXT_PUBLIC_API_URL` — frontend API base URL

## Tests

Backend automated tests (pytest) cover health, organization/farm/parcel create+list flows, validation, and parcel GeoJSON geometry round-trip.

```powershell
cd backend
.\.venv\Scripts\python -m pytest -q
```

## Notes & limitations (current)

- **Auth + basic RBAC + audit implemented** (register/login/me/logout/change-password, JWT Bearer, PBKDF2 password hashing, protected API routes, login UI, user management API/UI, role-based permission checks, org isolation, audit logs for key actions). **Still missing:** forgot-password reset flow, invitation/email verification, full permission matrix per all business modules, broader audit coverage.
- **Parcel geometry** is stored as PostGIS geometry (GeoJSON accepted/returned). UI includes a basic map click-to-draw polygon editor (no drag/edit vertices, no draw plugin).
- **Satellite/Climate**: real persistence and index calculation; NASA POWER real import works; Sentinel/HLS live ingestion not connected.
- **Vision**: real upload/inference/persistence pipeline, but model is experimental baseline (not validated agronomically).
- **Harvest/Post-harvest/Market/Intelligence**: integrated base slices (real API/DB/UI). Advanced workflows (payments, fleet, certified ML, automated satellite ingestion) remain pending.
- The overview map uses OpenStreetMap raster tiles (requires internet access).
- No production deployment hardening yet (secrets management, TLS, rate limiting, observability).
- `npm audit` reports dependency vulnerabilities in the frontend scaffold (review/update before production).

## Recommended next engineering task

**Phase 2 (hardening) + Phase 3 start:**
1. Add password reset flow and account profile management.
2. Add audit logging for sensitive actions (auth, user/role changes, farm/parcel writes).
3. Add Farm/Parcel detail pages and Parcel geometry capture/editing (MapLibre Draw + GeoJSON/PostGIS persistence).
4. Implement Crop and CropCycle CRUD (API + UI) linked to parcels.
5. Expand tests (audit, geometry edit flows, crop cycle).

## License

Internal project foundation (license to be defined).
