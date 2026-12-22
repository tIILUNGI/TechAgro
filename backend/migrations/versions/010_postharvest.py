"""add postharvest lots and quality assessments

Revision ID: 010_postharvest
Revises: 009_harvest_events
Create Date: 2026-03-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "010_postharvest"
down_revision: Union[str, None] = "009_harvest_events"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "postharvest_lots",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("harvest_batch_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("harvest_batches.id", ondelete="CASCADE"), nullable=False),
        sa.Column("lot_code", sa.String(length=80), nullable=False),
        sa.Column("storage_location", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="stored"),
        sa.Column("quantity", sa.Numeric(12, 2), nullable=True),
        sa.Column("unit", sa.String(length=20), nullable=False, server_default="kg"),
        sa.Column("received_date", sa.Date(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_postharvest_lots_org", "postharvest_lots", ["organization_id"])
    op.create_index("ix_postharvest_lots_harvest_batch_id", "postharvest_lots", ["harvest_batch_id"])

    op.create_table(
        "quality_assessments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("postharvest_lot_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("postharvest_lots.id", ondelete="CASCADE"), nullable=False),
        sa.Column("assessed_date", sa.Date(), nullable=False),
        sa.Column("grade", sa.String(length=30), nullable=True),
        sa.Column("moisture_pct", sa.Numeric(5, 2), nullable=True),
        sa.Column("defects_pct", sa.Numeric(5, 2), nullable=True),
        sa.Column("temperature_c", sa.Numeric(5, 2), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="pending"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_quality_assessments_postharvest_lot_id", "quality_assessments", ["postharvest_lot_id"])


def downgrade() -> None:
    op.drop_index("ix_quality_assessments_postharvest_lot_id", table_name="quality_assessments")
    op.drop_table("quality_assessments")
    op.drop_index("ix_postharvest_lots_harvest_batch_id", table_name="postharvest_lots")
    op.drop_index("ix_postharvest_lots_org", table_name="postharvest_lots")
    op.drop_table("postharvest_lots")
