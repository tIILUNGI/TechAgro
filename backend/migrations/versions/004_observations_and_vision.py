"""add field/satellite/climate observations and vision analyses

Revision ID: 004_observations_and_vision
Revises: 003_audit_logs
Create Date: 2026-03-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "004_observations_and_vision"
down_revision: Union[str, None] = "003_audit_logs"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "field_observations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("parcel_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False),
        sa.Column("observed_at", sa.Date(), nullable=False),
        sa.Column("observation_type", sa.String(length=50), nullable=False, server_default="general"),
        sa.Column("severity", sa.String(length=20), nullable=False, server_default="info"),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("observed_by_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_field_observations_parcel_id", "field_observations", ["parcel_id"])

    op.create_table(
        "satellite_observations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("parcel_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=False, server_default="sample"),
        sa.Column("source_reference", sa.String(length=255), nullable=True),
        sa.Column("acquisition_date", sa.Date(), nullable=False),
        sa.Column("processing_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cloud_coverage", sa.Float(), nullable=True),
        sa.Column("spatial_resolution_m", sa.Float(), nullable=True),
        sa.Column("ndvi", sa.Float(), nullable=True),
        sa.Column("ndmi", sa.Float(), nullable=True),
        sa.Column("evi", sa.Float(), nullable=True),
        sa.Column("raw_bands", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("quality_metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_satellite_observations_parcel_id", "satellite_observations", ["parcel_id"])

    op.create_table(
        "climate_observations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("parcel_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=False, server_default="sample"),
        sa.Column("source_reference", sa.String(length=255), nullable=True),
        sa.Column("observation_date", sa.Date(), nullable=False),
        sa.Column("temp_min_c", sa.Float(), nullable=True),
        sa.Column("temp_max_c", sa.Float(), nullable=True),
        sa.Column("precipitation_mm", sa.Float(), nullable=True),
        sa.Column("humidity_pct", sa.Float(), nullable=True),
        sa.Column("wind_speed_ms", sa.Float(), nullable=True),
        sa.Column("raw_payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_climate_observations_parcel_id", "climate_observations", ["parcel_id"])

    op.create_table(
        "vision_analyses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("parcel_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True),
        sa.Column("crop_cycle_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("crop_cycles.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_by_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("task", sa.String(length=50), nullable=False),
        sa.Column("model_name", sa.String(length=100), nullable=False),
        sa.Column("model_version", sa.String(length=50), nullable=False),
        sa.Column("image_path", sa.String(length=500), nullable=False),
        sa.Column("image_mime", sa.String(length=100), nullable=False),
        sa.Column("image_size_bytes", sa.Integer(), nullable=False),
        sa.Column("result_label", sa.String(length=100), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("is_inconclusive", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("explanation", sa.Text(), nullable=True),
        sa.Column("limitations", sa.Text(), nullable=True),
        sa.Column("raw_output", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_vision_analyses_organization_id", "vision_analyses", ["organization_id"])
    op.create_index("ix_vision_analyses_parcel_id", "vision_analyses", ["parcel_id"])
    op.create_index("ix_vision_analyses_crop_cycle_id", "vision_analyses", ["crop_cycle_id"])


def downgrade() -> None:
    op.drop_index("ix_vision_analyses_crop_cycle_id", table_name="vision_analyses")
    op.drop_index("ix_vision_analyses_parcel_id", table_name="vision_analyses")
    op.drop_index("ix_vision_analyses_organization_id", table_name="vision_analyses")
    op.drop_table("vision_analyses")
    op.drop_index("ix_climate_observations_parcel_id", table_name="climate_observations")
    op.drop_table("climate_observations")
    op.drop_index("ix_satellite_observations_parcel_id", table_name="satellite_observations")
    op.drop_table("satellite_observations")
    op.drop_index("ix_field_observations_parcel_id", table_name="field_observations")
    op.drop_table("field_observations")
