"""add harvest batches

Revision ID: 008_harvest_batches
Revises: 007_crop_cycle_crop_id
Create Date: 2026-03-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "008_harvest_batches"
down_revision: Union[str, None] = "007_crop_cycle_crop_id"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "harvest_batches",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("parcel_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False),
        sa.Column("crop_cycle_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("crop_cycles.id", ondelete="SET NULL"), nullable=True),
        sa.Column("batch_code", sa.String(length=80), nullable=False),
        sa.Column("harvest_date", sa.Date(), nullable=False),
        sa.Column("quantity", sa.Numeric(12, 2), nullable=True),
        sa.Column("unit", sa.String(length=20), nullable=False, server_default="kg"),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="planned"),
        sa.Column("destination", sa.String(length=255), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_harvest_batches_organization_id", "harvest_batches", ["organization_id"])
    op.create_index("ix_harvest_batches_parcel_id", "harvest_batches", ["parcel_id"])
    op.create_index("ix_harvest_batches_crop_cycle_id", "harvest_batches", ["crop_cycle_id"])


def downgrade() -> None:
    op.drop_index("ix_harvest_batches_crop_cycle_id", table_name="harvest_batches")
    op.drop_index("ix_harvest_batches_parcel_id", table_name="harvest_batches")
    op.drop_index("ix_harvest_batches_organization_id", table_name="harvest_batches")
    op.drop_table("harvest_batches")
