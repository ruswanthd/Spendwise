from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.category import Category, TransactionType

DEFAULT_EXPENSE_CATEGORIES = [
    {"name": "Food", "icon": "utensils", "color": "#F97316"},
    {"name": "Transportation", "icon": "car", "color": "#3B82F6"},
    {"name": "Shopping", "icon": "shopping-bag", "color": "#EC4899"},
    {"name": "Entertainment", "icon": "film", "color": "#8B5CF6"},
    {"name": "Health", "icon": "heart-pulse", "color": "#EF4444"},
    {"name": "Education", "icon": "graduation-cap", "color": "#06B6D4"},
    {"name": "Bills", "icon": "receipt", "color": "#F59E0B"},
    {"name": "Rent", "icon": "home", "color": "#6366F1"},
    {"name": "Travel", "icon": "plane", "color": "#14B8A6"},
    {"name": "Other", "icon": "more-horizontal", "color": "#64748B"},
]

DEFAULT_INCOME_CATEGORIES = [
    {"name": "Salary", "icon": "briefcase", "color": "#10B981"},
    {"name": "Freelancing", "icon": "laptop", "color": "#059669"},
    {"name": "Business", "icon": "building-2", "color": "#0D9488"},
    {"name": "Investments", "icon": "trending-up", "color": "#2563EB"},
    {"name": "Gifts", "icon": "gift", "color": "#8B5CF6"},
    {"name": "Other", "icon": "plus-circle", "color": "#64748B"},
]


def seed_default_categories(db: Session) -> int:
    """Idempotently seed system default categories (user_id IS NULL)."""
    existing_rows = db.execute(
        select(Category.name, Category.category_type).where(Category.user_id.is_(None))
    ).all()
    existing = {(name.lower(), ctype) for name, ctype in existing_rows}

    created = 0
    for item in DEFAULT_EXPENSE_CATEGORIES:
        key = (item["name"].lower(), TransactionType.expense)
        if key not in existing:
            db.add(
                Category(
                    user_id=None,
                    name=item["name"],
                    category_type=TransactionType.expense,
                    icon=item["icon"],
                    color=item["color"],
                )
            )
            created += 1

    for item in DEFAULT_INCOME_CATEGORIES:
        key = (item["name"].lower(), TransactionType.income)
        if key not in existing:
            db.add(
                Category(
                    user_id=None,
                    name=item["name"],
                    category_type=TransactionType.income,
                    icon=item["icon"],
                    color=item["color"],
                )
            )
            created += 1

    if created:
        db.commit()
    return created
