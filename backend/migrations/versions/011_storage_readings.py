"""add storage readings

Revision ID: 011_storage_readings
Revises: 010_postharvest
Create Date: 2026-03-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "011_storage_readings"
down_revision: Union[str, None] = "010_postharvest"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "storage_readings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("postharvest_lot_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("postharvest_lots.id", ondelete="CASCADE"), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("temperature_c", sa.Numeric(5, 2), nullable=True),
        sa.Column("humidity_pct", sa.Numeric(5, 2), nullable=True),
        sa.Column("location", sa.String(length=255), nullable=True),
        sa.Column("notes", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_storage_readings_postharvest_lot_id", "storage_readings", ["postharvest_lot_id"])


def downgrade() -> None:
    op.drop_index("ix_storage_readings_postharvest_lot_id", table_name="storage_readings")
    op.drop_table("storage_readings")
