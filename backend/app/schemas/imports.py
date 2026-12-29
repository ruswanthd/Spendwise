from datetime import date
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from app.core.money import quantize_money
from app.models.category import TransactionType


class ParsedImportRow(BaseModel):
    row_id: str
    transaction_date: date
    title: str
    description: Optional[str] = None
    amount: Decimal
    transaction_type: TransactionType
    suggested_category_id: int
    suggested_category_name: str
    is_duplicate: bool = False
    duplicate_reason: Optional[str] = None
    selected: bool = True


class SkippedImportRow(BaseModel):
    row_ref: str
    raw_label: str
    reason: str


class ImportPreviewResponse(BaseModel):
    filename: str
    detected_format: str
    total_rows: int
    valid_rows: int
    duplicate_rows: int
    skipped_rows: int
    rows: List[ParsedImportRow]
    skipped_details: List[SkippedImportRow] = []


class ImportCommitItem(BaseModel):
    title: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = Field(default=None, max_length=1000)
    amount: Decimal = Field(..., gt=0)
    transaction_type: TransactionType
    category_id: int = Field(..., gt=0)
    transaction_date: date

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Transaction title cannot be empty.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("amount")
    @classmethod
    def check_amount(cls, value: Decimal) -> Decimal:
        if value <= 0:
            raise ValueError("Amount must be greater than zero.")
        if value > Decimal("999999999999.99"):
            raise ValueError("Amount exceeds maximum supported limit.")
        return quantize_money(value)


class ImportCommitRequest(BaseModel):
    transactions: List[ImportCommitItem] = Field(..., min_length=1, max_length=2000)


class ImportCommitResponse(BaseModel):
    imported_count: int
    total_income: Decimal
    total_expenses: Decimal
    message: str
