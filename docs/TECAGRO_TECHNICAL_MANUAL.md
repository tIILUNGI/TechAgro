# TECAGRO — Technical Manual (Master Reference)

**Product:** TECAGRO  
**Category:** AgriTech / DeepTech  
**Initial market:** Angola  
**Platform:** Responsive web / PWA  
**Architecture:** Modular Monolith  
**Status:** Technical reference  
**Version:** 1.0

## 1. Fundamental principle
TECAGRO is one integrated ecosystem (not independent apps). All modules share a central data structure and agricultural history.

Main chain:
`FARM -> PARCEL -> CROP CYCLE -> FIELD MONITORING -> HARVEST -> BATCH -> QUALITY INSPECTION -> STORAGE -> INVENTORY -> MARKET`

Every step must preserve links to previous steps (traceability).

## 2. Architecture
Modular monolith. No premature microservices.

Logical structure:
- Frontend Next.js -> Backend FastAPI -> PostgreSQL + PostGIS
- Backend modules: auth, organizations, farms, geospatial, crops, climate, satellite, computer vision, harvest, postharvest, market, intelligence, reports
- External providers (future): satellite, climate, storage, IoT

## 3. Official technologies
- Frontend: Next.js, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Recharts, MapLibre
- Backend: Python, FastAPI, SQLAlchemy, Pydantic, Alembic
- DB: PostgreSQL + PostGIS
- AI: PyTorch, OpenCV, Scikit-learn, EfficientNet, MobileNet, YOLO (when justified)
- Geospatial: Rasterio, PostGIS, Sentinel-2, NASA HLS
- Climate: NASA POWER or documented provider

## 4. Data governance
- UUID primary keys for main entities
- Timestamps in UTC; `created_at`/`updated_at` (and `created_by`/`organization_id` where applicable)
- Organization data isolation
- Files stored outside DB; DB stores metadata/references
- Versioned migrations only

## 5. Geospatial intelligence
- Parcels have geographic geometry (PostGIS)
- Use PostGIS for polygons, area, spatial queries/intersections
- MapLibre for visualization
- Satellite observations store parcel, provider, acquisition/processing dates, resolution, cloud coverage, source/reference, quality metadata
- Indices: NDVI=(NIR-RED)/(NIR+RED), NDMI=(NIR-SWIR)/(NIR+SWIR), EVI=2.5*(NIR-RED)/(NIR+6*RED-7.5*BLUE+1)
- Indices are indicators, not definitive diagnoses. Respect spatial resolution (no fruit-level claims from 10m imagery).

## 6. Computer vision engine
Per task: task/model identifiers, model version, input validation, preprocessing, inference, confidence, outputs, processing time, evaluation metadata.
Tasks: crop health classification, visual maturity classification, post-harvest quality classification, defect detection (when supported).
Policy: no invented models/accuracy; document dataset/method/metrics/limitations; confidence thresholds; inconclusive -> "Resultado inconclusivo — recomenda-se inspeção humana."; visual maturity != internal maturity.

## 7. Intelligence engine
Inputs: satellite, climate, field observations, CV analyses, historical records, harvest/quality records.
Outputs: risk level, confidence, evidence, recommendations, explanation, timestamp, provenance.
Logic must be traceable. Separate observed facts, model predictions, heuristic indicators, human recommendations.

## 8. Business workflows
- Farm management: Organization -> Farm -> Parcel
- Cultivation: Parcel -> Crop -> CropCycle -> Planting -> FieldObservation
- Harvest: CropCycle -> Harvest -> HarvestBatch
- Post-harvest: HarvestBatch -> QualityRecord -> StorageRecord
- Market: InventoryItem -> ProductListing -> Order -> OrderItem
All workflows must have backend validation/persistence (not frontend-only).

## 9. API standards
Base URL: `/api/v1`. Modules: auth, users, organizations, farms, parcels, crops, crop-cycles, satellite, climate, vision, harvest, postharvest, inventory, marketplace, intelligence, notifications, reports, admin.
Use correct HTTP methods, pagination/filters, validation, consistent errors, OpenAPI docs. Image inference uses multipart/form-data.

## 10. Security
Password hashing, secure auth, RBAC, organization isolation, input/file validation, size/MIME limits, secure filenames, audit logs, rate limiting for sensitive ops, env vars/secret management, DB backups. No plaintext passwords. No private data exposure.

## 11. Frontend design system
Colors: Forest Green `#123B2A`, Agricultural Green `#2F7D4A`, Harvest Gold `#D4A84B`, Surface `#F4F6F1`, Text `#26332B`.
Professional enterprise AgriTech. Prioritize operational info, maps, alerts, history, contextual charts, clear actions. Avoid fake charts/numbers, decorative complexity, dead controls.

## 12. Performance and local computing
MVP must run locally (no mandatory GPU/cloud). Prefer lightweight models, sequential inference when needed, async for heavy operations.

## 13. Testing strategy
Test auth, permissions, CRUD, DB constraints, geospatial ops, image upload, AI inference, harvest/quality/inventory/orders workflows, reports, frontend interactions, and full end-to-end agricultural journey.

## 14. Development rules
Read manual before implementing a module. Respect architecture. Update docs. Create migrations/tests. Integrate frontend+backend. Record limitations. No simulated features presented as real. No unjustified deletions. Verify after each phase.

## 15. Definition of success
Measured by data integrity, architecture quality, module integration, workflow correctness, AI credibility, traceability, security, testability, UX, and evolvability.
