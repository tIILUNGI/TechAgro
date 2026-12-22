"""add stock, listings, orders

Revision ID: 012_market
Revises: 011_storage_readings
Create Date: 2026-03-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "012_market"
down_revision: Union[str, None] = "011_storage_readings"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "stock_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("postharvest_lot_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("postharvest_lots.id", ondelete="SET NULL"), nullable=True),
        sa.Column("product_name", sa.String(length=120), nullable=False),
        sa.Column("quantity_available", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("unit", sa.String(length=20), nullable=False, server_default="kg"),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="available"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_stock_items_org", "stock_items", ["organization_id"])
    op.create_index("ix_stock_items_postharvest_lot_id", "stock_items", ["postharvest_lot_id"])

    op.create_table(
        "market_listings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("stock_item_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stock_items.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("price_per_unit", sa.Numeric(12, 2), nullable=False),
        sa.Column("currency", sa.String(length=10), nullable=False, server_default="AOA"),
        sa.Column("quantity_listed", sa.Numeric(12, 2), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_market_listings_org", "market_listings", ["organization_id"])
    op.create_index("ix_market_listings_stock_item_id", "market_listings", ["stock_item_id"])

    op.create_table(
        "orders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("listing_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("market_listings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("buyer_name", sa.String(length=200), nullable=False),
        sa.Column("quantity", sa.Numeric(12, 2), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="pending"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_orders_org", "orders", ["organization_id"])
    op.create_index("ix_orders_listing_id", "orders", ["listing_id"])


def downgrade() -> None:
    op.drop_index("ix_orders_listing_id", table_name="orders")
    op.drop_index("ix_orders_org", table_name="orders")
    op.drop_table("orders")
    op.drop_index("ix_market_listings_stock_item_id", table_name="market_listings")
    op.drop_index("ix_market_listings_org", table_name="market_listings")
    op.drop_table("market_listings")
    op.drop_index("ix_stock_items_postharvest_lot_id", table_name="stock_items")
    op.drop_index("ix_stock_items_org", table_name="stock_items")
    op.drop_table("stock_items")
