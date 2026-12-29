"""Initial SpendWise schema and default categories

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-29 09:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    transaction_type_enum = sa.Enum(
        "income", "expense", name="transaction_type_enum", native_enum=False
    )

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("currency", sa.String(length=10), server_default="INR", nullable=False),
        sa.Column("timezone", sa.String(length=64), server_default="Asia/Kolkata", nullable=False),
        sa.Column("monthly_savings_goal", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_id", "users", ["id"], unique=False)
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "categories",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("category_type", transaction_type_enum, nullable=False),
        sa.Column("icon", sa.String(length=50), server_default="tag", nullable=False),
        sa.Column("color", sa.String(length=20), server_default="#6366F1", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_categories_id", "categories", ["id"], unique=False)
    op.create_index("ix_categories_user_id", "categories", ["user_id"], unique=False)
    op.create_index("ix_categories_user_type", "categories", ["user_id", "category_type"], unique=False)

    op.create_table(
        "transactions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=150), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("transaction_type", transaction_type_enum, nullable=False),
        sa.Column("transaction_date", sa.Date(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint("amount > 0", name="ck_transactions_amount_positive"),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_transactions_id", "transactions", ["id"], unique=False)
    op.create_index("ix_transactions_user_id", "transactions", ["user_id"], unique=False)
    op.create_index("ix_transactions_category_id", "transactions", ["category_id"], unique=False)
    op.create_index("ix_transactions_user_date", "transactions", ["user_id", "transaction_date"], unique=False)
    op.create_index("ix_transactions_user_type", "transactions", ["user_id", "transaction_type"], unique=False)
    op.create_index("ix_transactions_user_category", "transactions", ["user_id", "category_id"], unique=False)

    op.create_table(
        "budgets",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=True),
        sa.Column("amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("month", sa.Integer(), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint("amount > 0", name="ck_budgets_amount_positive"),
        sa.CheckConstraint("month >= 1 AND month <= 12", name="ck_budgets_month_valid"),
        sa.CheckConstraint("year >= 2000 AND year <= 2100", name="ck_budgets_year_valid"),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "category_id", "month", "year", name="uq_budgets_user_category_period"),
    )
    op.create_index("ix_budgets_id", "budgets", ["id"], unique=False)
    op.create_index("ix_budgets_user_id", "budgets", ["user_id"], unique=False)
    op.create_index("ix_budgets_category_id", "budgets", ["category_id"], unique=False)
    op.create_index("ix_budgets_user_period", "budgets", ["user_id", "year", "month"], unique=False)
    op.create_index(
        "uq_budgets_user_overall_period",
        "budgets",
        ["user_id", "month", "year"],
        unique=True,
        postgresql_where=sa.text("category_id IS NULL"),
        sqlite_where=sa.text("category_id IS NULL"),
    )

    # Seed system default categories
    categories_table = sa.table(
        "categories",
        sa.column("user_id", sa.Integer),
        sa.column("name", sa.String),
        sa.column("category_type", sa.String),
        sa.column("icon", sa.String),
        sa.column("color", sa.String),
    )
    op.bulk_insert(
        categories_table,
        [
            {"user_id": None, "name": "Food", "category_type": "expense", "icon": "utensils", "color": "#F97316"},
            {"user_id": None, "name": "Transportation", "category_type": "expense", "icon": "car", "color": "#3B82F6"},
            {"user_id": None, "name": "Shopping", "category_type": "expense", "icon": "shopping-bag", "color": "#EC4899"},
            {"user_id": None, "name": "Entertainment", "category_type": "expense", "icon": "film", "color": "#8B5CF6"},
            {"user_id": None, "name": "Health", "category_type": "expense", "icon": "heart-pulse", "color": "#EF4444"},
            {"user_id": None, "name": "Education", "category_type": "expense", "icon": "graduation-cap", "color": "#06B6D4"},
            {"user_id": None, "name": "Bills", "category_type": "expense", "icon": "receipt", "color": "#F59E0B"},
            {"user_id": None, "name": "Rent", "category_type": "expense", "icon": "home", "color": "#6366F1"},
            {"user_id": None, "name": "Travel", "category_type": "expense", "icon": "plane", "color": "#14B8A6"},
            {"user_id": None, "name": "Other", "category_type": "expense", "icon": "more-horizontal", "color": "#64748B"},
            {"user_id": None, "name": "Salary", "category_type": "income", "icon": "briefcase", "color": "#10B981"},
            {"user_id": None, "name": "Freelancing", "category_type": "income", "icon": "laptop", "color": "#059669"},
            {"user_id": None, "name": "Business", "category_type": "income", "icon": "building-2", "color": "#0D9488"},
            {"user_id": None, "name": "Investments", "category_type": "income", "icon": "trending-up", "color": "#2563EB"},
            {"user_id": None, "name": "Gifts", "category_type": "income", "icon": "gift", "color": "#8B5CF6"},
            {"user_id": None, "name": "Other", "category_type": "income", "icon": "plus-circle", "color": "#64748B"},
        ],
    )


def downgrade() -> None:
    op.drop_index("uq_budgets_user_overall_period", table_name="budgets")
    op.drop_index("ix_budgets_user_period", table_name="budgets")
    op.drop_index("ix_budgets_category_id", table_name="budgets")
    op.drop_index("ix_budgets_user_id", table_name="budgets")
    op.drop_index("ix_budgets_id", table_name="budgets")
    op.drop_table("budgets")

    op.drop_index("ix_transactions_user_category", table_name="transactions")
    op.drop_index("ix_transactions_user_type", table_name="transactions")
    op.drop_index("ix_transactions_user_date", table_name="transactions")
    op.drop_index("ix_transactions_category_id", table_name="transactions")
    op.drop_index("ix_transactions_user_id", table_name="transactions")
    op.drop_index("ix_transactions_id", table_name="transactions")
    op.drop_table("transactions")

    op.drop_index("ix_categories_user_type", table_name="categories")
    op.drop_index("ix_categories_user_id", table_name="categories")
    op.drop_index("ix_categories_id", table_name="categories")
    op.drop_table("categories")

    op.drop_index("ix_users_email", table_name="users")
    op.drop_index("ix_users_id", table_name="users")
    op.drop_table("users")
