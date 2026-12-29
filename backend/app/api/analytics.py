from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.money import today_in_timezone
from app.db.session import get_db
from app.models.category import TransactionType
from app.models.user import User
from app.schemas.analytics import (
    AnalyticsOverviewResponse,
    CategoryBreakdownItem,
    MonthlyPoint,
)
from app.services.finance import (
    get_analytics_overview,
    get_category_breakdown,
    get_monthly_series_for_range,
    resolve_date_range,
)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _safe_resolve(
    preset: Optional[str],
    start_date: Optional[date],
    end_date: Optional[date],
    tz_name: str,
) -> tuple[date, date]:
    today = today_in_timezone(tz_name)
    try:
        return resolve_date_range(preset, start_date, end_date, today)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def analytics_overview(
    preset: Optional[str] = Query(default="this_month"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    s, e = _safe_resolve(preset, start_date, end_date, current_user.timezone)
    return get_analytics_overview(db, current_user.id, s, e)


@router.get("/monthly-trends", response_model=List[MonthlyPoint])
def analytics_monthly_trends(
    preset: Optional[str] = Query(default="last_6_months"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    s, e = _safe_resolve(preset, start_date, end_date, current_user.timezone)
    return get_monthly_series_for_range(db, current_user.id, s, e)


@router.get("/category-breakdown", response_model=List[CategoryBreakdownItem])
def analytics_category_breakdown(
    preset: Optional[str] = Query(default="this_month"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    transaction_type: TransactionType = Query(default=TransactionType.expense),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    s, e = _safe_resolve(preset, start_date, end_date, current_user.timezone)
    return get_category_breakdown(db, current_user.id, transaction_type, s, e)
