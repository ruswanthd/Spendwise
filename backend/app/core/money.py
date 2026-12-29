from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from app.core.config import get_settings

TWO_PLACES = Decimal("0.01")


def quantize_money(value: Decimal | int | str | None) -> Decimal:
    """Round any exact numeric value to 2 decimal places using ROUND_HALF_UP."""
    if value is None:
        return Decimal("0.00")
    if not isinstance(value, Decimal):
        value = Decimal(str(value))
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def today_in_timezone(tz_name: str | None = None) -> date:
    settings = get_settings()
    name = tz_name or settings.DEFAULT_TIMEZONE
    try:
        tz = ZoneInfo(name)
    except Exception:
        tz = ZoneInfo("Asia/Kolkata")
    return datetime.now(tz).date()


def neutralize_csv_cell(value: str | None) -> str:
    """Prevent spreadsheet formula injection in exported CSV files."""
    if value is None:
        return ""
    text = str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text
