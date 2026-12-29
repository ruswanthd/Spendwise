from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.money import quantize_money, today_in_timezone
from app.db.session import get_db
from app.models.category import TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.analytics import (
    CategoryBreakdownItem,
    DashboardSummaryResponse,
    MonthlyPoint,
)
from app.schemas.transaction import TransactionResponse
from app.services.finance import (
    get_budgets_with_usage,
    get_category_breakdown,
    get_monthly_series,
    get_totals,
    month_bounds,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def dashboard_summary(
    month: Optional[int] = Query(default=None, ge=1, le=12),
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = today_in_timezone(current_user.timezone)
    target_month = month or today.month
    target_year = year or today.year

    total_income, total_expenses, tx_count = get_totals(db, current_user.id)
    total_balance = quantize_money(total_income - total_expenses)

    start_dt, end_dt = month_bounds(target_year, target_month)
    monthly_income, monthly_expenses, _ = get_totals(db, current_user.id, start_dt, end_dt)
    monthly_savings = quantize_money(monthly_income - monthly_expenses)

    overall_budget, category_budgets, _, _ = get_budgets_with_usage(
        db, current_user.id, target_year, target_month
    )

    return DashboardSummaryResponse(
        total_balance=total_balance,
        total_income=total_income,
        total_expenses=total_expenses,
        monthly_income=monthly_income,
        monthly_expenses=monthly_expenses,
        monthly_savings=monthly_savings,
        current_month=target_month,
        current_year=target_year,
        overall_budget=overall_budget,
        category_budgets=category_budgets,
        transaction_count=tx_count,
    )


@router.get("/recent-transactions", response_model=List[TransactionResponse])
def recent_transactions(
    limit: int = Query(default=6, ge=1, le=25),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.execute(
            select(Transaction)
            .options(joinedload(Transaction.category))
            .where(Transaction.user_id == current_user.id)
            .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return [TransactionResponse.model_validate(row) for row in rows]


@router.get("/monthly-overview", response_model=List[MonthlyPoint])
def monthly_overview(
    months: int = Query(default=6, ge=3, le=24),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = today_in_timezone(current_user.timezone)
    return get_monthly_series(db, current_user.id, today.year, today.month, num_months=months)


@router.get("/expense-breakdown", response_model=List[CategoryBreakdownItem])
def expense_breakdown(
    month: Optional[int] = Query(default=None, ge=1, le=12),
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = today_in_timezone(current_user.timezone)
    target_month = month or today.month
    target_year = year or today.year
    start_dt, end_dt = month_bounds(target_year, target_month)
    return get_category_breakdown(db, current_user.id, TransactionType.expense, start_dt, end_dt)
