import calendar
from datetime import date, timedelta
from decimal import Decimal
from typing import Dict, List, Optional, Tuple

from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.money import quantize_money
from app.models.budget import Budget
from app.models.category import Category, TransactionType
from app.models.transaction import Transaction
from app.schemas.analytics import (
    AnalyticsOverviewResponse,
    CategoryBreakdownItem,
    MonthlyPoint,
)
from app.schemas.budget import BudgetResponse
from app.schemas.transaction import CategoryBrief


def month_bounds(year: int, month: int) -> Tuple[date, date]:
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, 1), date(year, month, last_day)


def compute_percentage(part: Decimal, whole: Decimal) -> Decimal:
    if whole <= Decimal("0.00"):
        return Decimal("0.00")
    return quantize_money((part / whole) * Decimal("100"))


def get_totals(
    db: Session,
    user_id: int,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> Tuple[Decimal, Decimal, int]:
    """Return exact (total_income, total_expenses, tx_count) using SQL aggregates + Decimal."""
    conditions = [Transaction.user_id == user_id]
    if start_date is not None:
        conditions.append(Transaction.transaction_date >= start_date)
    if end_date is not None:
        conditions.append(Transaction.transaction_date <= end_date)

    stmt = select(
        func.coalesce(
            func.sum(
                case(
                    (Transaction.transaction_type == TransactionType.income, Transaction.amount),
                    else_=Decimal("0.00"),
                )
            ),
            Decimal("0.00"),
        ).label("income"),
        func.coalesce(
            func.sum(
                case(
                    (Transaction.transaction_type == TransactionType.expense, Transaction.amount),
                    else_=Decimal("0.00"),
                )
            ),
            Decimal("0.00"),
        ).label("expenses"),
        func.count(Transaction.id).label("tx_count"),
    ).where(and_(*conditions))

    row = db.execute(stmt).one()
    return quantize_money(row.income), quantize_money(row.expenses), int(row.tx_count or 0)


def get_category_breakdown(
    db: Session,
    user_id: int,
    tx_type: TransactionType,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> List[CategoryBreakdownItem]:
    conditions = [
        Transaction.user_id == user_id,
        Transaction.transaction_type == tx_type,
    ]
    if start_date is not None:
        conditions.append(Transaction.transaction_date >= start_date)
    if end_date is not None:
        conditions.append(Transaction.transaction_date <= end_date)

    stmt = (
        select(
            Category.id,
            Category.name,
            Category.icon,
            Category.color,
            func.coalesce(func.sum(Transaction.amount), Decimal("0.00")).label("total"),
            func.count(Transaction.id).label("tx_count"),
        )
        .join(Transaction, Transaction.category_id == Category.id)
        .where(and_(*conditions))
        .group_by(Category.id, Category.name, Category.icon, Category.color)
        .order_by(func.sum(Transaction.amount).desc())
    )
    rows = db.execute(stmt).all()
    grand_total = sum((quantize_money(r.total) for r in rows), Decimal("0.00"))

    return [
        CategoryBreakdownItem(
            category_id=r.id,
            name=r.name,
            icon=r.icon,
            color=r.color,
            amount=quantize_money(r.total),
            percentage=compute_percentage(quantize_money(r.total), grand_total),
            transaction_count=int(r.tx_count),
        )
        for r in rows
    ]


def get_monthly_series(
    db: Session,
    user_id: int,
    end_year: int,
    end_month: int,
    num_months: int = 6,
) -> List[MonthlyPoint]:
    """Return an ordered monthly series ending at (end_year, end_month)."""
    periods: List[Tuple[int, int]] = []
    y, m = end_year, end_month
    for _ in range(num_months):
        periods.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    periods.reverse()

    first_y, first_m = periods[0]
    start_dt, _ = month_bounds(first_y, first_m)
    _, end_dt = month_bounds(end_year, end_month)

    rows = db.execute(
        select(
            Transaction.transaction_date,
            Transaction.transaction_type,
            Transaction.amount,
        ).where(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= start_dt,
            Transaction.transaction_date <= end_dt,
        )
    ).all()

    buckets: Dict[Tuple[int, int], Dict[str, Decimal]] = {
        p: {"income": Decimal("0.00"), "expenses": Decimal("0.00")} for p in periods
    }
    for tx_date, tx_type, amount in rows:
        key = (tx_date.year, tx_date.month)
        if key in buckets:
            if tx_type == TransactionType.income:
                buckets[key]["income"] += quantize_money(amount)
            else:
                buckets[key]["expenses"] += quantize_money(amount)

    result: List[MonthlyPoint] = []
    for yr, mo in periods:
        inc = quantize_money(buckets[(yr, mo)]["income"])
        exp = quantize_money(buckets[(yr, mo)]["expenses"])
        sav = quantize_money(inc - exp)
        label = f"{calendar.month_abbr[mo]} {yr}"
        result.append(
            MonthlyPoint(
                month=label,
                month_num=mo,
                year=yr,
                income=inc,
                expenses=exp,
                savings=sav,
            )
        )
    return result


def get_monthly_series_for_range(
    db: Session,
    user_id: int,
    start_date: date,
    end_date: date,
) -> List[MonthlyPoint]:
    periods: List[Tuple[int, int]] = []
    y, m = start_date.year, start_date.month
    while (y, m) <= (end_date.year, end_date.month):
        periods.append((y, m))
        m += 1
        if m > 12:
            m = 1
            y += 1
        if len(periods) >= 60:
            break

    rows = db.execute(
        select(
            Transaction.transaction_date,
            Transaction.transaction_type,
            Transaction.amount,
        ).where(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date <= end_date,
        )
    ).all()

    buckets: Dict[Tuple[int, int], Dict[str, Decimal]] = {
        p: {"income": Decimal("0.00"), "expenses": Decimal("0.00")} for p in periods
    }
    for tx_date, tx_type, amount in rows:
        key = (tx_date.year, tx_date.month)
        if key in buckets:
            if tx_type == TransactionType.income:
                buckets[key]["income"] += quantize_money(amount)
            else:
                buckets[key]["expenses"] += quantize_money(amount)

    return [
        MonthlyPoint(
            month=f"{calendar.month_abbr[mo]} {str(yr)[-2:]}",
            month_num=mo,
            year=yr,
            income=quantize_money(buckets[(yr, mo)]["income"]),
            expenses=quantize_money(buckets[(yr, mo)]["expenses"]),
            savings=quantize_money(
                buckets[(yr, mo)]["income"] - buckets[(yr, mo)]["expenses"]
            ),
        )
        for yr, mo in periods
    ]


def build_budget_response(budget: Budget, spent: Decimal) -> BudgetResponse:
    limit = quantize_money(budget.amount)
    spent_q = quantize_money(spent)
    remaining = quantize_money(limit - spent_q)
    percentage = compute_percentage(spent_q, limit)

    if spent_q > limit:
        status_label = "exceeded"
    elif percentage >= Decimal("80.00"):
        status_label = "warning"
    else:
        status_label = "on_track"

    cat_brief = None
    if budget.category is not None:
        cat_brief = CategoryBrief.model_validate(budget.category)

    return BudgetResponse(
        id=budget.id,
        user_id=budget.user_id,
        category_id=budget.category_id,
        category=cat_brief,
        is_overall=budget.category_id is None,
        amount=limit,
        spent=spent_q,
        remaining=remaining,
        percentage=percentage,
        status=status_label,
        month=budget.month,
        year=budget.year,
        created_at=budget.created_at,
        updated_at=budget.updated_at,
    )


def get_budgets_with_usage(
    db: Session,
    user_id: int,
    year: int,
    month: int,
) -> Tuple[Optional[BudgetResponse], List[BudgetResponse], Decimal, Decimal]:
    start_dt, end_dt = month_bounds(year, month)

    budgets = (
        db.execute(
            select(Budget)
            .options(joinedload(Budget.category))
            .where(
                Budget.user_id == user_id,
                Budget.year == year,
                Budget.month == month,
            )
            .order_by(Budget.category_id.is_not(None), Budget.id)
        )
        .scalars()
        .all()
    )

    _, total_month_expenses, _ = get_totals(db, user_id, start_dt, end_dt)

    # Category spend map for this month
    cat_spend_rows = db.execute(
        select(
            Transaction.category_id,
            func.coalesce(func.sum(Transaction.amount), Decimal("0.00")).label("spent"),
        )
        .where(
            Transaction.user_id == user_id,
            Transaction.transaction_type == TransactionType.expense,
            Transaction.transaction_date >= start_dt,
            Transaction.transaction_date <= end_dt,
        )
        .group_by(Transaction.category_id)
    ).all()
    cat_spend_map = {cat_id: quantize_money(spent) for cat_id, spent in cat_spend_rows}

    overall_budget: Optional[BudgetResponse] = None
    category_budgets: List[BudgetResponse] = []
    total_allocated = Decimal("0.00")

    for budget in budgets:
        if budget.category_id is None:
            overall_budget = build_budget_response(budget, total_month_expenses)
        else:
            spent = cat_spend_map.get(budget.category_id, Decimal("0.00"))
            category_budgets.append(build_budget_response(budget, spent))
            total_allocated += quantize_money(budget.amount)

    return overall_budget, category_budgets, quantize_money(total_allocated), total_month_expenses


def get_analytics_overview(
    db: Session,
    user_id: int,
    start_date: date,
    end_date: date,
) -> AnalyticsOverviewResponse:
    income, expenses, tx_count = get_totals(db, user_id, start_date, end_date)
    net_savings = quantize_money(income - expenses)
    savings_rate = compute_percentage(net_savings, income) if income > Decimal("0.00") else Decimal("0.00")
    days = max((end_date - start_date).days + 1, 1)
    avg_daily = quantize_money(expenses / Decimal(str(days)))
    breakdown = get_category_breakdown(db, user_id, TransactionType.expense, start_date, end_date)
    highest = breakdown[0] if breakdown else None

    return AnalyticsOverviewResponse(
        start_date=start_date,
        end_date=end_date,
        total_income=income,
        total_expenses=expenses,
        net_savings=net_savings,
        savings_rate=savings_rate,
        average_daily_expense=avg_daily,
        transaction_count=tx_count,
        highest_expense_category=highest,
    )


def resolve_date_range(
    preset: Optional[str],
    start_date: Optional[date],
    end_date: Optional[date],
    today: date,
) -> Tuple[date, date]:
    if start_date and end_date:
        if start_date > end_date:
            raise ValueError("start_date cannot be after end_date.")
        return start_date, end_date

    key = (preset or "this_month").lower()
    if key == "this_month":
        return month_bounds(today.year, today.month)
    if key == "last_month":
        y, m = (today.year - 1, 12) if today.month == 1 else (today.year, today.month - 1)
        return month_bounds(y, m)
    if key == "last_3_months":
        y, m = today.year, today.month
        for _ in range(2):
            m -= 1
            if m == 0:
                m = 12
                y -= 1
        start_dt, _ = month_bounds(y, m)
        return start_dt, today
    if key == "last_6_months":
        y, m = today.year, today.month
        for _ in range(5):
            m -= 1
            if m == 0:
                m = 12
                y -= 1
        start_dt, _ = month_bounds(y, m)
        return start_dt, today
    if key == "this_year":
        return date(today.year, 1, 1), today
    if key == "last_30_days":
        return today - timedelta(days=29), today
    return month_bounds(today.year, today.month)
