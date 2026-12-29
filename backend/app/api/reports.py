import calendar
import csv
from datetime import date
from decimal import Decimal
import io
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import and_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.money import neutralize_csv_cell, quantize_money, today_in_timezone
from app.db.session import get_db
from app.models.category import TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.analytics import MonthlyReportResponse, YearlyReportResponse
from app.services.finance import (
    compute_percentage,
    get_category_breakdown,
    get_monthly_series_for_range,
    get_totals,
    month_bounds,
)

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/monthly", response_model=MonthlyReportResponse)
def monthly_report(
    month: Optional[int] = Query(default=None, ge=1, le=12),
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = today_in_timezone(current_user.timezone)
    target_month = month or today.month
    target_year = year or today.year
    start_dt, end_dt = month_bounds(target_year, target_month)

    income, expenses, tx_count = get_totals(db, current_user.id, start_dt, end_dt)
    savings = quantize_money(income - expenses)
    savings_rate = compute_percentage(savings, income) if income > Decimal("0.00") else Decimal("0.00")
    expense_breakdown = get_category_breakdown(db, current_user.id, TransactionType.expense, start_dt, end_dt)
    income_breakdown = get_category_breakdown(db, current_user.id, TransactionType.income, start_dt, end_dt)

    return MonthlyReportResponse(
        month=target_month,
        year=target_year,
        month_label=f"{calendar.month_name[target_month]} {target_year}",
        total_income=income,
        total_expenses=expenses,
        total_savings=savings,
        savings_rate=savings_rate,
        category_breakdown=expense_breakdown,
        income_breakdown=income_breakdown,
        transaction_count=tx_count,
    )


@router.get("/yearly", response_model=YearlyReportResponse)
def yearly_report(
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = today_in_timezone(current_user.timezone)
    target_year = year or today.year
    start_dt = date(target_year, 1, 1)
    end_dt = date(target_year, 12, 31)

    income, expenses, tx_count = get_totals(db, current_user.id, start_dt, end_dt)
    savings = quantize_money(income - expenses)
    savings_rate = compute_percentage(savings, income) if income > Decimal("0.00") else Decimal("0.00")
    monthly_breakdown = get_monthly_series_for_range(db, current_user.id, start_dt, end_dt)
    expense_breakdown = get_category_breakdown(db, current_user.id, TransactionType.expense, start_dt, end_dt)

    return YearlyReportResponse(
        year=target_year,
        total_income=income,
        total_expenses=expenses,
        total_savings=savings,
        savings_rate=savings_rate,
        monthly_breakdown=monthly_breakdown,
        category_breakdown=expense_breakdown,
        transaction_count=tx_count,
    )


@router.get("/export-csv")
def export_csv(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    transaction_type: Optional[TransactionType] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Start date cannot be after end date.",
        )

    conditions = [Transaction.user_id == current_user.id]
    if start_date is not None:
        conditions.append(Transaction.transaction_date >= start_date)
    if end_date is not None:
        conditions.append(Transaction.transaction_date <= end_date)
    if transaction_type is not None:
        conditions.append(Transaction.transaction_type == transaction_type)

    rows = (
        db.execute(
            select(Transaction)
            .options(joinedload(Transaction.category))
            .where(and_(*conditions))
            .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        )
        .scalars()
        .all()
    )

    buffer = io.StringIO()
    writer = csv.writer(buffer, quoting=csv.QUOTE_MINIMAL)
    writer.writerow(["ID", "Date", "Title", "Type", "Category", f"Amount ({current_user.currency})", "Description"])

    for tx in rows:
        writer.writerow([
            tx.id,
            tx.transaction_date.isoformat(),
            neutralize_csv_cell(tx.title),
            tx.transaction_type.value.capitalize(),
            neutralize_csv_cell(tx.category.name if tx.category else ""),
            str(quantize_money(tx.amount)),
            neutralize_csv_cell(tx.description or ""),
        ])

    buffer.seek(0)
    filename = "spendwise_transactions"
    if start_date and end_date:
        filename += f"_{start_date.isoformat()}_to_{end_date.isoformat()}"
    filename += ".csv"

    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )
