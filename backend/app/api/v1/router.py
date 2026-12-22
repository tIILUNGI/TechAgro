from fastapi import APIRouter
from app.api.v1.endpoints import (
    health, farms, parcels, organizations, auth, users, audit_logs, crop_cycles,
    field_observations, satellite_observations, climate_observations, vision,
    crops, field_activities, harvest, postharvest, market, intelligence, notifications, reports,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, tags=["auth"])
api_router.include_router(organizations.router, tags=["organizations"])
api_router.include_router(users.router, tags=["users"])
api_router.include_router(audit_logs.router, tags=["audit"])
api_router.include_router(farms.router, tags=["farms"])
api_router.include_router(parcels.router, tags=["parcels"])
api_router.include_router(crop_cycles.router, tags=["crop-cycles"])
api_router.include_router(field_observations.router, tags=["field-observations"])
api_router.include_router(satellite_observations.router, tags=["satellite"])
api_router.include_router(climate_observations.router, tags=["climate"])
api_router.include_router(vision.router, tags=["vision"])
api_router.include_router(crops.router, tags=["crops"])
api_router.include_router(field_activities.router, tags=["field-activities"])
api_router.include_router(harvest.router, tags=["harvest"])
api_router.include_router(postharvest.router, tags=["postharvest"])
api_router.include_router(market.router, tags=["market"])
api_router.include_router(intelligence.router, tags=["intelligence"])
api_router.include_router(notifications.router, tags=["notifications"])
api_router.include_router(reports.router, tags=["reports"])
