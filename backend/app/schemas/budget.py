from datetime import datetime
from decimal import Decimal
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.money import quantize_money
from app.schemas.transaction import CategoryBrief


class BudgetCreate(BaseModel):
    category_id: Optional[int] = Field(default=None, gt=0)
    amount: Decimal = Field(..., gt=0)
    month: int = Field(..., ge=1, le=12)
    year: int = Field(..., ge=2000, le=2100)

    @field_validator("amount")
    @classmethod
    def check_amount(cls, value: Decimal) -> Decimal:
        if value <= 0:
            raise ValueError("Budget amount must be greater than zero.")
        if value > Decimal("999999999999.99"):
            raise ValueError("Budget amount exceeds maximum supported limit.")
        return quantize_money(value)


class BudgetUpdate(BaseModel):
    amount: Decimal = Field(..., gt=0)

    @field_validator("amount")
    @classmethod
    def check_amount(cls, value: Decimal) -> Decimal:
        if value <= 0:
            raise ValueError("Budget amount must be greater than zero.")
        if value > Decimal("999999999999.99"):
            raise ValueError("Budget amount exceeds maximum supported limit.")
        return quantize_money(value)


class BudgetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    category_id: Optional[int] = None
    category: Optional[CategoryBrief] = None
    is_overall: bool
    amount: Decimal
    spent: Decimal
    remaining: Decimal
    percentage: Decimal
    status: Literal["on_track", "warning", "exceeded"]
    month: int
    year: int
    created_at: datetime
    updated_at: datetime


class BudgetListResponse(BaseModel):
    month: int
    year: int
    overall_budget: Optional[BudgetResponse] = None
    category_budgets: List[BudgetResponse]
    total_allocated_categories: Decimal
    total_month_expenses: Decimal
