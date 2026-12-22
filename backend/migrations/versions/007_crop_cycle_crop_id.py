"""add crop_id to crop_cycles

Revision ID: 007_crop_cycle_crop_id
Revises: 006_crops_and_field_activities
Create Date: 2026-03-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "007_crop_cycle_crop_id"
down_revision: Union[str, None] = "006_crops_and_field_activities"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("crop_cycles", sa.Column("crop_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key("fk_crop_cycles_crop_id", "crop_cycles", "crops", ["crop_id"], ["id"], ondelete="SET NULL")
    op.create_index("ix_crop_cycles_crop_id", "crop_cycles", ["crop_id"])


def downgrade() -> None:
    op.drop_index("ix_crop_cycles_crop_id", table_name="crop_cycles")
    op.drop_constraint("fk_crop_cycles_crop_id", "crop_cycles", type_="foreignkey")
    op.drop_column("crop_cycles", "crop_id")
