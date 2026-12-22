"""add harvest events

Revision ID: 009_harvest_events
Revises: 008_harvest_batches
Create Date: 2026-03-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "009_harvest_events"
down_revision: Union[str, None] = "008_harvest_batches"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "harvest_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("harvest_batch_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("harvest_batches.id", ondelete="CASCADE"), nullable=False),
        sa.Column("event_type", sa.String(length=50), nullable=False),
        sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("location", sa.String(length=255), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_harvest_events_harvest_batch_id", "harvest_events", ["harvest_batch_id"])


def downgrade() -> None:
    op.drop_index("ix_harvest_events_harvest_batch_id", table_name="harvest_events")
    op.drop_table("harvest_events")
