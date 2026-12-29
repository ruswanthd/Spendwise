from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.money import quantize_money, today_in_timezone
from app.db.session import get_db
from app.models.budget import Budget
from app.models.category import Category, TransactionType
from app.models.user import User
from app.schemas.budget import (
    BudgetCreate,
    BudgetListResponse,
    BudgetResponse,
    BudgetUpdate,
)
from app.services.finance import (
    build_budget_response,
    get_budgets_with_usage,
    get_totals,
    month_bounds,
)

router = APIRouter(prefix="/budgets", tags=["Budgets"])


@router.get("", response_model=BudgetListResponse)
def list_budgets(
    month: Optional[int] = Query(default=None, ge=1, le=12),
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = today_in_timezone(current_user.timezone)
    target_month = month or today.month
    target_year = year or today.year

    overall, cat_budgets, total_allocated, total_expenses = get_budgets_with_usage(
        db, current_user.id, target_year, target_month
    )
    return BudgetListResponse(
        month=target_month,
        year=target_year,
        overall_budget=overall,
        category_budgets=cat_budgets,
        total_allocated_categories=total_allocated,
        total_month_expenses=total_expenses,
    )


@router.post("", response_model=BudgetResponse, status_code=status.HTTP_201_CREATED)
def create_budget(
    payload: BudgetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.category_id is not None:
        cat = db.execute(
            select(Category).where(
                Category.id == payload.category_id,
                or_(Category.user_id.is_(None), Category.user_id == current_user.id),
            )
        ).scalar_one_or_none()
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected category does not exist.",
            )
        if cat.category_type != TransactionType.expense:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Budgets can only be set for expense categories.",
            )

        existing = db.execute(
            select(Budget).where(
                Budget.user_id == current_user.id,
                Budget.category_id == payload.category_id,
                Budget.month == payload.month,
                Budget.year == payload.year,
            )
        ).scalar_one_or_none()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A budget already exists for this category in the selected month.",
            )
    else:
        existing = db.execute(
            select(Budget).where(
                Budget.user_id == current_user.id,
                Budget.category_id.is_(None),
                Budget.month == payload.month,
                Budget.year == payload.year,
            )
        ).scalar_one_or_none()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An overall monthly budget already exists for the selected month.",
            )

    budget = Budget(
        user_id=current_user.id,
        category_id=payload.category_id,
        amount=quantize_money(payload.amount),
        month=payload.month,
        year=payload.year,
    )
    db.add(budget)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A budget already exists for this scope and period.",
        )

    created = db.execute(
        select(Budget).options(joinedload(Budget.category)).where(Budget.id == budget.id)
    ).scalar_one()

    start_dt, end_dt = month_bounds(created.year, created.month)
    if created.category_id is None:
        _, spent, _ = get_totals(db, current_user.id, start_dt, end_dt)
    else:
        from sqlalchemy import func
        from app.models.transaction import Transaction

        raw_spent = db.execute(
            select(func.coalesce(func.sum(Transaction.amount), Decimal("0.00"))).where(
                Transaction.user_id == current_user.id,
                Transaction.transaction_type == TransactionType.expense,
                Transaction.category_id == created.category_id,
                Transaction.transaction_date >= start_dt,
                Transaction.transaction_date <= end_dt,
            )
        ).scalar_one()
        spent = quantize_money(raw_spent)

    return build_budget_response(created, spent)


@router.put("/{budget_id}", response_model=BudgetResponse)
def update_budget(
    budget_id: int,
    payload: BudgetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    budget = db.execute(
        select(Budget)
        .options(joinedload(Budget.category))
        .where(
            Budget.id == budget_id,
            Budget.user_id == current_user.id,
        )
    ).scalar_one_or_none()
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found.")

    budget.amount = quantize_money(payload.amount)
    db.commit()
    db.refresh(budget)

    start_dt, end_dt = month_bounds(budget.year, budget.month)
    if budget.category_id is None:
        _, spent, _ = get_totals(db, current_user.id, start_dt, end_dt)
    else:
        from sqlalchemy import func
        from app.models.transaction import Transaction

        raw_spent = db.execute(
            select(func.coalesce(func.sum(Transaction.amount), Decimal("0.00"))).where(
                Transaction.user_id == current_user.id,
                Transaction.transaction_type == TransactionType.expense,
                Transaction.category_id == budget.category_id,
                Transaction.transaction_date >= start_dt,
                Transaction.transaction_date <= end_dt,
            )
        ).scalar_one()
        spent = quantize_money(raw_spent)

    return build_budget_response(budget, spent)


@router.delete("/{budget_id}")
def delete_budget(
    budget_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    budget = db.execute(
        select(Budget).where(
            Budget.id == budget_id,
            Budget.user_id == current_user.id,
        )
    ).scalar_one_or_none()
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found.")

    db.delete(budget)
    db.commit()
    return {"message": "Budget deleted successfully."}
