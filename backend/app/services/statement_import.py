import csv
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import io
import json
import re
from typing import Any, Dict, List, Optional, Sequence, Tuple
from zoneinfo import ZoneInfo

from openpyxl import load_workbook
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.money import quantize_money
from app.models.category import Category, TransactionType
from app.models.transaction import Transaction
from app.schemas.imports import (
    ImportPreviewResponse,
    ParsedImportRow,
    SkippedImportRow,
)

# Column aliases across Indian banks (HDFC, SBI, ICICI, Axis, Kotak, PNB) & Google Pay CSVs
DATE_HEADERS = {
    "date",
    "txn date",
    "txndate",
    "transaction date",
    "value date",
    "value dt",
    "posted date",
    "posting date",
    "time",
    "timestamp",
    "trans date",
}
TITLE_HEADERS = {
    "narration",
    "description",
    "particulars",
    "transaction remarks",
    "remarks",
    "details",
    "merchant",
    "title",
    "payee",
    "counterparty",
    "transaction details",
    "name",
}
DEBIT_HEADERS = {
    "debit",
    "withdrawal",
    "withdrawal amt",
    "withdrawal amt.",
    "withdrawal amount",
    "debit amount",
    "dr amount",
    "dr amt",
    "outflow",
    "spent",
}
CREDIT_HEADERS = {
    "credit",
    "deposit",
    "deposit amt",
    "deposit amt.",
    "deposit amount",
    "credit amount",
    "cr amount",
    "cr amt",
    "inflow",
    "received",
}
AMOUNT_HEADERS = {
    "amount",
    "txn amount",
    "transaction amount",
    "amount (inr)",
    "amount(inr)",
    "inr",
    "value",
}
TYPE_HEADERS = {
    "type",
    "transaction type",
    "dr/cr",
    "cr/dr",
    "drcr",
    "crdr",
    "debit/credit",
    "credit/debit",
    "indicator",
}
STATUS_HEADERS = {"status", "state", "transaction status"}

FAILED_STATUS_WORDS = {"failed", "cancelled", "canceled", "declined", "expired", "reversed"}

# Curated Indian merchant & keyword rules for smart auto-categorization
EXPENSE_RULES: List[Tuple[str, Sequence[str]]] = [
    (
        "Food",
        [
            "swiggy", "zomato", "blinkit", "zepto", "instamart", "bigbasket", "bbnow",
            "dominos", "domino's", "mcdonald", "kfc", "pizza hut", "burger king",
            "starbucks", "ccd", "cafe", "restaurant", "dining", "bakery", "haldiram",
            "bikanervala", "chai", "tea ", "coffee", "dmart", "d-mart", "reliance smart",
            "more supermarket", "grocery", "groceries", "food", "eatery", "canteen",
            "mess ", "biryani", "sweet", "fresh", "milk", "vegetable",
        ],
    ),
    (
        "Transportation",
        [
            "uber", "ola ", "olacabs", "rapido", "namma yatri", "blusmart", "metro",
            "dmrc", "bmrc", "irctc", "redbus", "abhibus", "fastag", "petrol", "diesel",
            "hpcl", "bpcl", "iocl", "indian oil", "bharat petroleum", "hindustan petroleum",
            "shell ", "fuel", "parking", "toll", "auto ", "cab ", "taxi", "bus ",
        ],
    ),
    (
        "Shopping",
        [
            "amazon", "flipkart", "myntra", "ajio", "meesho", "nykaa", "tata cliq",
            "reliance retail", "croma", "vijay sales", "decathlon", "zudio", "westside",
            "pantaloons", "lifestyle", "shoppers stop", "max fashion", "h&m", "zara",
            "ikea", "lenskart", "firstcry", "big bazaar", "mall ", "store", "mart ",
        ],
    ),
    (
        "Entertainment",
        [
            "netflix", "spotify", "prime video", "hotstar", "disney+", "jiocinema",
            "sonyliv", "zee5", "youtube", "bookmyshow", "pvr", "inox", "cinepolis",
            "movie", "concert", "event", "steam", "playstation", "xbox", "gaming",
            "apple music", "audible",
        ],
    ),
    (
        "Health",
        [
            "apollo", "pharmeasy", "1mg", "tata 1mg", "netmeds", "medplus", "pharmacy",
            "medical", "hospital", "clinic", "doctor", "diagnostic", "pathology",
            "lab ", "dental", "health", "cult.fit", "cultfit", "gym", "fitness",
            "practo", "medicine",
        ],
    ),
    (
        "Education",
        [
            "udemy", "coursera", "edx", "byju", "unacademy", "upgrad", "scaler",
            "college", "school", "university", "tuition", "coaching", "exam", "fee ",
            "fees", "books", "kindle", "education", "stationery", "course",
        ],
    ),
    (
        "Bills",
        [
            "electricity", "bescom", "tangedco", "mahadiscom", "tata power", "adani electricity",
            "water bill", "bwssb", "gas bill", "indane", "hp gas", "bharat gas", "piped gas",
            "jio", "airtel", "vodafone", "vi ", "bsnl", "broadband", "act fibernet",
            "hathway", "recharge", "postpaid", "prepaid", "dth", "tataplay", "dish tv",
            "credit card", "cc bill", "billdesk", "bbps", "insurance", "lic ", "emi",
            "loan", "utility", "bill",
        ],
    ),
    (
        "Rent",
        [
            "rent", "nobroker", "landlord", "housing", "maintenance", "society", "pg ",
            "hostel", "lease",
        ],
    ),
    (
        "Travel",
        [
            "indigo", "air india", "vistara", "akasa", "spicejet", "makemytrip", "mmt",
            "goibibo", "cleartrip", "yatra", "easemytrip", "oyo", "airbnb", "hotel",
            "resort", "flight", "airline", "booking.com", "agoda", "trip", "travel",
        ],
    ),
]

INCOME_RULES: List[Tuple[str, Sequence[str]]] = [
    ("Salary", ["salary", "payroll", "stipend", "sal cr", "sal credit", "monthly pay", "wages"]),
    ("Freelancing", ["freelance", "upwork", "fiverr", "consulting", "invoice", "client payment"]),
    ("Investments", ["dividend", "interest", "zerodha", "groww", "upstox", "mutual fund", "redemption", "fd maturity", "rd maturity", "kuvera", "coin "]),
    ("Gifts", ["gift", "cashback", "reward", "bonus", "refund", "reimbursement"]),
    ("Business", ["business", "settlement", "razorpay", "stripe", "paytm merchant", "phonepe merchant"]),
]

GPAY_TITLE_EXPENSE_RE = re.compile(
    r"^(?:paid|sent)\s+(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)\s+(?:to|for)\s+(.+)$",
    re.IGNORECASE,
)
GPAY_TITLE_INCOME_RE = re.compile(
    r"^(?:received|got)\s+(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)\s+(?:from|for)\s+(.+)$",
    re.IGNORECASE,
)
GPAY_REFUND_RE = re.compile(
    r"^refund(?:ed)?(?:\s+of)?\s+(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s+from\s+(.+))?$",
    re.IGNORECASE,
)
GPAY_GENERIC_MONEY_RE = re.compile(r"(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)", re.IGNORECASE)


def _norm_header(value: Any) -> str:
    if value is None:
        return ""
    text = str(value).strip().lower()
    text = re.sub(r"\s+", " ", text)
    return text


def _norm_text(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()


def _clean_money_str(raw: Any) -> Optional[Decimal]:
    if raw is None:
        return None
    if isinstance(raw, Decimal):
        return quantize_money(raw)
    if isinstance(raw, (int, float)):
        if raw == 0:
            return Decimal("0.00")
        return quantize_money(str(raw))

    text = str(raw).strip()
    if not text or text in {"-", "--", "N/A", "n/a", "nil", "NIL"}:
        return None

    # Remove currency symbols & commas & spaces
    text = re.sub(r"(?:₹|rs\.?|inr|\$|€|£|\s|,)", "", text, flags=re.IGNORECASE)
    # Remove trailing (Cr)/(Dr) tags if present
    text = re.sub(r"\(?(cr|dr)\)?$", "", text, flags=re.IGNORECASE)
    # Handle accounting parentheses e.g. (450.00)
    if text.startswith("(") and text.endswith(")"):
        text = "-" + text[1:-1]

    if not text:
        return None
    try:
        return quantize_money(Decimal(text))
    except (InvalidOperation, ValueError):
        return None


def _parse_date_value(raw: Any, tz_name: str = "Asia/Kolkata") -> Optional[date]:
    if raw is None:
        return None
    if isinstance(raw, datetime):
        return raw.date()
    if isinstance(raw, date):
        return raw

    text = str(raw).strip()
    if not text:
        return None

    # ISO timestamp (e.g., Google Takeout 2026-12-20T14:22:10.000Z)
    if "T" in text:
        try:
            dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
            if dt.tzinfo is not None:
                try:
                    dt = dt.astimezone(ZoneInfo(tz_name))
                except Exception:
                    dt = dt.astimezone(ZoneInfo("Asia/Kolkata"))
            return dt.date()
        except ValueError:
            pass

    # Strip time component if present (e.g., "15/12/2026 10:30:00" or "2026-12-15 10:30")
    date_part = text.split(" ")[0].strip()

    for fmt in (
        "%Y-%m-%d",
        "%d/%m/%Y",
        "%d-%m-%Y",
        "%d/%m/%y",
        "%d-%m-%y",
        "%d-%b-%Y",
        "%d-%b-%y",
        "%d.%m.%Y",
        "%Y/%m/%d",
    ):
        try:
            return datetime.strptime(date_part, fmt).date()
        except ValueError:
            continue

    # Try full text with month name (e.g., "15 Dec 2026", "Dec 15, 2026")
    for fmt in ("%d %b %Y", "%d %B %Y", "%b %d, %Y", "%B %d, %Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue

    return None


def _clean_narration_title(raw_title: str) -> str:
    """Turn messy Indian bank UPI/NEFT/IMPS narrations into a clean, readable title."""
    text = re.sub(r"\s+", " ", raw_title or "").strip()
    if not text:
        return "Bank Transaction"

    # Common UPI format: UPI/DR/123456/SWIGGY/... or UPI-SWIGGY-swiggy@icici-UTIB...-Ref
    if text.upper().startswith("UPI-") or text.upper().startswith("UPI/"):
        sep = "/" if "/" in text[:6] else "-"
        parts = [p.strip() for p in text.split(sep) if p.strip()]
        # Skip boilerplate tokens
        skip_tokens = {"UPI", "DR", "CR", "P2M", "P2P", "MOB", "IMPS", "NEFT", "RTGS", "PAYMENT"}
        candidates = []
        for p in parts:
            up = p.upper()
            if up in skip_tokens:
                continue
            if "@" in p:  # UPI handle
                continue
            if re.fullmatch(r"\d{6,}", p):  # long ref number
                continue
            if re.fullmatch(r"[A-Z]{4}0[A-Z0-9]{6}", up):  # IFSC code
                continue
            if up.startswith("OK") and len(p) <= 8:
                continue
            candidates.append(p)
        if candidates:
            cleaned = candidates[0]
            if cleaned.isupper():
                cleaned = cleaned.title()
            return cleaned[:120]

    # Clean trailing "using Bank Account XXXX" from Google Pay descriptions
    text = re.sub(r"\s+using\s+bank\s+account.*$", "", text, flags=re.IGNORECASE).strip()

    # Title-case all-caps short bank narrations
    if len(text) <= 80 and text.isupper():
        return text.title()

    return text[:120]


def _pick_category(
    title: str,
    description: Optional[str],
    tx_type: TransactionType,
    categories: List[Category],
) -> Category:
    typed = [c for c in categories if c.category_type == tx_type]
    if not typed:
        return categories[0]

    by_name = {c.name.lower(): c for c in typed}
    haystack = f" {title} {description or ''} ".lower()

    rules = EXPENSE_RULES if tx_type == TransactionType.expense else INCOME_RULES
    for cat_name, keywords in rules:
        if cat_name.lower() not in by_name:
            continue
        if any(kw in haystack for kw in keywords):
            return by_name[cat_name.lower()]

    # Also match custom category names directly
    for cat in typed:
        if not cat.is_default and cat.name.lower() in haystack:
            return cat

    return by_name.get("other") or typed[0]


def _find_col(headers: Sequence[str], aliases: set[str]) -> Optional[int]:
    # Exact match first
    for idx, h in enumerate(headers):
        if h in aliases:
            return idx
    # Contains match fallback
    for idx, h in enumerate(headers):
        for alias in aliases:
            if len(alias) >= 4 and alias in h:
                return idx
    return None


def _detect_header_row(rows: List[List[Any]]) -> Optional[Tuple[int, Dict[str, Optional[int]]]]:
    for i, row in enumerate(rows[:25]):
        normed = [_norm_header(c) for c in row]
        if sum(1 for c in normed if c) < 2:
            continue
        date_col = _find_col(normed, DATE_HEADERS)
        debit_col = _find_col(normed, DEBIT_HEADERS)
        credit_col = _find_col(normed, CREDIT_HEADERS)
        amount_col = _find_col(normed, AMOUNT_HEADERS)
        title_col = _find_col(normed, TITLE_HEADERS)
        type_col = _find_col(normed, TYPE_HEADERS)
        status_col = _find_col(normed, STATUS_HEADERS)

        has_money = (debit_col is not None or credit_col is not None or amount_col is not None)
        if date_col is not None and has_money:
            return i, {
                "date": date_col,
                "title": title_col,
                "debit": debit_col,
                "credit": credit_col,
                "amount": amount_col,
                "type": type_col,
                "status": status_col,
            }
    return None


def _parse_tabular_rows(
    raw_rows: List[List[Any]],
    format_label: str,
    tz_name: str,
) -> Tuple[str, List[Dict[str, Any]], List[SkippedImportRow]]:
    detected = _detect_header_row(raw_rows)
    if detected is None:
        raise ValueError(
            "Could not detect transaction columns. Please ensure your file contains Date and Amount (or Debit/Credit) headers."
        )

    header_idx, cols = detected
    headers_raw = [_norm_header(c) for c in raw_rows[header_idx]]
    header_joined = " ".join(headers_raw)
    if "hdfc" in " ".join(_norm_header(c) for r in raw_rows[:header_idx] for c in r):
        format_label = "HDFC Bank Statement"
    elif "withdrawal" in header_joined and "deposit" in header_joined:
        format_label = f"Indian Bank Statement ({format_label})"
    elif "transaction remarks" in header_joined:
        format_label = f"ICICI Bank Statement ({format_label})"
    elif "google pay" in " ".join(_norm_header(c) for r in raw_rows[:header_idx] for c in r):
        format_label = f"Google Pay Export ({format_label})"

    parsed: List[Dict[str, Any]] = []
    skipped: List[SkippedImportRow] = []

    for r_idx, row in enumerate(raw_rows[header_idx + 1 :], start=header_idx + 2):
        if not row or not any(str(c or "").strip() for c in row):
            continue

        def cell(idx: Optional[int]) -> Any:
            if idx is None or idx >= len(row):
                return None
            return row[idx]

        # Skip failed/declined status rows
        if cols["status"] is not None:
            status_val = str(cell(cols["status"]) or "").strip().lower()
            if any(word in status_val for word in FAILED_STATUS_WORDS):
                skipped.append(
                    SkippedImportRow(
                        row_ref=f"Row {r_idx}",
                        raw_label=str(cell(cols["title"]) or "Transaction")[:60],
                        reason=f"Skipped because status is '{status_val}'",
                    )
                )
                continue

        tx_date = _parse_date_value(cell(cols["date"]), tz_name=tz_name)
        if tx_date is None:
            skipped.append(
                SkippedImportRow(
                    row_ref=f"Row {r_idx}",
                    raw_label=str(cell(cols["date"]) or cell(cols["title"]) or "Blank")[:60],
                    reason="Invalid or missing date",
                )
            )
            continue

        raw_title = str(cell(cols["title"]) or "").strip()
        tx_type: Optional[TransactionType] = None
        amount: Optional[Decimal] = None

        debit_val = _clean_money_str(cell(cols["debit"])) if cols["debit"] is not None else None
        credit_val = _clean_money_str(cell(cols["credit"])) if cols["credit"] is not None else None

        if cols["debit"] is not None or cols["credit"] is not None:
            if debit_val and debit_val > Decimal("0.00"):
                amount = debit_val
                tx_type = TransactionType.expense
            elif credit_val and credit_val > Decimal("0.00"):
                amount = credit_val
                tx_type = TransactionType.income
        elif cols["amount"] is not None:
            raw_amt_cell = cell(cols["amount"])
            raw_amt_str = str(raw_amt_cell or "").strip()
            parsed_amt = _clean_money_str(raw_amt_cell)
            if parsed_amt is not None and parsed_amt != Decimal("0.00"):
                type_hint = str(cell(cols["type"]) or "").strip().lower() if cols["type"] is not None else ""
                if type_hint in {"cr", "credit", "income", "deposit", "received", "refund"}:
                    tx_type = TransactionType.income
                elif type_hint in {"dr", "debit", "expense", "withdrawal", "paid", "sent"}:
                    tx_type = TransactionType.expense
                elif re.search(r"\bcr\b|\(cr\)", raw_amt_str, flags=re.IGNORECASE):
                    tx_type = TransactionType.income
                elif re.search(r"\bdr\b|\(dr\)", raw_amt_str, flags=re.IGNORECASE):
                    tx_type = TransactionType.expense
                elif parsed_amt < Decimal("0.00"):
                    tx_type = TransactionType.expense
                elif raw_amt_str.startswith("+"):
                    tx_type = TransactionType.income
                else:
                    # Default positive bank amount without Dr/Cr hint to expense unless income keyword found
                    tx_type = (
                        TransactionType.income
                        if re.search(r"\b(salary|received|refund|cashback|interest|dividend)\b", raw_title, re.I)
                        else TransactionType.expense
                    )
                amount = quantize_money(abs(parsed_amt))

        if amount is None or amount <= Decimal("0.00") or tx_type is None:
            skipped.append(
                SkippedImportRow(
                    row_ref=f"Row {r_idx}",
                    raw_label=(raw_title or "Empty amount")[:60],
                    reason="Zero, missing, or unrecognized transaction amount",
                )
            )
            continue

        title = _clean_narration_title(raw_title or ("Imported Income" if tx_type == TransactionType.income else "Imported Expense"))
        description = raw_title if raw_title and raw_title != title else None

        parsed.append(
            {
                "row_id": f"r-{r_idx}",
                "transaction_date": tx_date,
                "title": title,
                "description": description[:1000] if description else None,
                "amount": amount,
                "transaction_type": tx_type,
            }
        )

    return format_label, parsed, skipped


def _parse_csv_bytes(content: bytes, tz_name: str) -> Tuple[str, List[Dict[str, Any]], List[SkippedImportRow]]:
    text = None
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            text = content.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise ValueError("Unable to decode CSV file text encoding.")

    sample = text[:4096]
    delimiter = ","
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
        delimiter = dialect.delimiter
    except csv.Error:
        pass

    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    raw_rows = [row for row in reader]
    if not raw_rows:
        raise ValueError("The uploaded CSV file is empty.")

    return _parse_tabular_rows(raw_rows, "CSV", tz_name)


def _parse_xlsx_bytes(content: bytes, tz_name: str) -> Tuple[str, List[Dict[str, Any]], List[SkippedImportRow]]:
    try:
        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    except Exception as exc:
        raise ValueError(f"Could not read Excel workbook: {exc}")

    sheet = wb.active
    raw_rows = [list(row) for row in sheet.iter_rows(values_only=True)]
    wb.close()
    if not raw_rows:
        raise ValueError("The uploaded Excel file is empty.")

    return _parse_tabular_rows(raw_rows, "Excel", tz_name)


def _parse_google_pay_takeout_json(
    data: List[Dict[str, Any]],
    tz_name: str,
) -> Tuple[str, List[Dict[str, Any]], List[SkippedImportRow]]:
    parsed: List[Dict[str, Any]] = []
    skipped: List[SkippedImportRow] = []

    for idx, entry in enumerate(data, start=1):
        if not isinstance(entry, dict):
            continue
        raw_title = str(entry.get("title") or "").strip()
        raw_time = entry.get("time")
        tx_date = _parse_date_value(raw_time, tz_name=tz_name)

        subtitles = entry.get("subtitles") or []
        status_text = " ".join(
            str(s.get("name", "")) for s in subtitles if isinstance(s, dict)
        ).strip()
        if any(word in status_text.lower() for word in FAILED_STATUS_WORDS):
            skipped.append(
                SkippedImportRow(
                    row_ref=f"Entry {idx}",
                    raw_label=raw_title[:60],
                    reason=f"Skipped Google Pay entry ({status_text[:40]})",
                )
            )
            continue

        tx_type: Optional[TransactionType] = None
        amount: Optional[Decimal] = None
        payee = raw_title

        m_exp = GPAY_TITLE_EXPENSE_RE.match(raw_title)
        m_inc = GPAY_TITLE_INCOME_RE.match(raw_title)
        m_ref = GPAY_REFUND_RE.match(raw_title)

        if m_exp:
            tx_type = TransactionType.expense
            amount = _clean_money_str(m_exp.group(1))
            payee = m_exp.group(2).strip()
        elif m_inc:
            tx_type = TransactionType.income
            amount = _clean_money_str(m_inc.group(1))
            payee = m_inc.group(2).strip()
        elif m_ref:
            tx_type = TransactionType.income
            amount = _clean_money_str(m_ref.group(1))
            payee = f"Refund - {m_ref.group(2).strip()}" if m_ref.group(2) else "Refund"
        else:
            m_any = GPAY_GENERIC_MONEY_RE.search(raw_title)
            if m_any:
                amount = _clean_money_str(m_any.group(1))
                tx_type = (
                    TransactionType.income
                    if re.search(r"received|refund|cashback|reward|won", raw_title, re.I)
                    else TransactionType.expense
                )

        if tx_date is None or amount is None or amount <= Decimal("0.00") or tx_type is None:
            skipped.append(
                SkippedImportRow(
                    row_ref=f"Entry {idx}",
                    raw_label=(raw_title or "Non-payment activity")[:60],
                    reason="Not a completed payment with a readable date and amount",
                )
            )
            continue

        clean_title = _clean_narration_title(payee)
        desc_parts = [raw_title]
        if entry.get("description"):
            desc_parts.append(str(entry["description"]))
        if status_text:
            desc_parts.append(status_text)
        description = " · ".join(p for p in desc_parts if p)[:1000]

        parsed.append(
            {
                "row_id": f"gp-{idx}",
                "transaction_date": tx_date,
                "title": clean_title,
                "description": description,
                "amount": amount,
                "transaction_type": tx_type,
            }
        )

    return "Google Pay Takeout JSON", parsed, skipped


def _parse_json_bytes(content: bytes, tz_name: str) -> Tuple[str, List[Dict[str, Any]], List[SkippedImportRow]]:
    try:
        payload = json.loads(content.decode("utf-8-sig"))
    except Exception as exc:
        raise ValueError(f"Invalid JSON file: {exc}")

    if isinstance(payload, dict):
        # Support wrapped arrays like {"transactions": [...]}
        for key in ("transactions", "activity", "items", "data"):
            if isinstance(payload.get(key), list):
                payload = payload[key]
                break

    if not isinstance(payload, list) or not payload:
        raise ValueError("JSON file must contain a non-empty list of transactions.")

    sample = payload[0] if isinstance(payload[0], dict) else {}
    if "header" in sample and "title" in sample and "time" in sample:
        return _parse_google_pay_takeout_json(payload, tz_name)

    # Generic JSON array -> convert to tabular rows for uniform handling
    keys = list(dict.fromkeys(k for obj in payload if isinstance(obj, dict) for k in obj.keys()))
    raw_rows = [keys]
    for obj in payload:
        if isinstance(obj, dict):
            raw_rows.append([obj.get(k) for k in keys])
    return _parse_tabular_rows(raw_rows, "JSON", tz_name)


def parse_and_preview_statement(
    db: Session,
    user_id: int,
    filename: str,
    content: bytes,
    tz_name: str = "Asia/Kolkata",
) -> ImportPreviewResponse:
    ext = (filename.rsplit(".", 1)[-1] if "." in filename else "").lower()
    if ext == "csv":
        fmt, parsed, skipped = _parse_csv_bytes(content, tz_name)
    elif ext in {"xlsx", "xlsm"}:
        fmt, parsed, skipped = _parse_xlsx_bytes(content, tz_name)
    elif ext == "json":
        fmt, parsed, skipped = _parse_json_bytes(content, tz_name)
    else:
        raise ValueError("Unsupported file type. Please upload a .csv, .xlsx, or .json file.")

    # Load user's accessible categories (system default + custom)
    categories = (
        db.execute(
            select(Category).where(or_(Category.user_id.is_(None), Category.user_id == user_id))
        )
        .scalars()
        .all()
    )

    # Load existing transactions in date window for duplicate detection
    existing_keys = set()
    existing_by_date_amt: Dict[Tuple[date, Decimal, TransactionType], List[str]] = {}
    if parsed:
        min_dt = min(r["transaction_date"] for r in parsed)
        max_dt = max(r["transaction_date"] for r in parsed)
        existing_rows = db.execute(
            select(
                Transaction.transaction_date,
                Transaction.amount,
                Transaction.transaction_type,
                Transaction.title,
                Transaction.description,
            ).where(
                Transaction.user_id == user_id,
                Transaction.transaction_date >= min_dt,
                Transaction.transaction_date <= max_dt,
            )
        ).all()

        for tx_dt, tx_amt, tx_type, tx_title, tx_desc in existing_rows:
            amt_q = quantize_money(tx_amt)
            key = (tx_dt, amt_q, tx_type)
            norm_t = _norm_text(tx_title)
            existing_keys.add((tx_dt, amt_q, tx_type, norm_t))
            existing_by_date_amt.setdefault(key, []).append(f"{tx_title} {tx_desc or ''}".lower())

    seen_in_file = set()
    preview_rows: List[ParsedImportRow] = []
    duplicate_count = 0

    for row in parsed:
        cat = _pick_category(row["title"], row["description"], row["transaction_type"], categories)
        tx_dt = row["transaction_date"]
        amt_q = quantize_money(row["amount"])
        tx_type = row["transaction_type"]
        norm_t = _norm_text(row["title"])
        exact_key = (tx_dt, amt_q, tx_type, norm_t)
        loose_key = (tx_dt, amt_q, tx_type)

        is_dup = False
        dup_reason: Optional[str] = None

        if exact_key in existing_keys:
            is_dup = True
            dup_reason = "Already exists in your transactions"
        elif loose_key in existing_by_date_amt:
            if any(norm_t and norm_t in blob for blob in existing_by_date_amt[loose_key]):
                is_dup = True
                dup_reason = "Matches an existing transaction on the same date & amount"
        elif exact_key in seen_in_file:
            is_dup = True
            dup_reason = "Duplicate row inside this file"

        seen_in_file.add(exact_key)
        if is_dup:
            duplicate_count += 1

        preview_rows.append(
            ParsedImportRow(
                row_id=row["row_id"],
                transaction_date=tx_dt,
                title=row["title"],
                description=row["description"],
                amount=amt_q,
                transaction_type=tx_type,
                suggested_category_id=cat.id,
                suggested_category_name=cat.name,
                is_duplicate=is_dup,
                duplicate_reason=dup_reason,
                selected=not is_dup,
            )
        )

    return ImportPreviewResponse(
        filename=filename,
        detected_format=fmt,
        total_rows=len(parsed) + len(skipped),
        valid_rows=len(preview_rows),
        duplicate_rows=duplicate_count,
        skipped_rows=len(skipped),
        rows=preview_rows,
        skipped_details=skipped[:50],
    )
