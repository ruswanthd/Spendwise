from datetime import date
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel

from app.schemas.budget import BudgetResponse


class DashboardSummaryResponse(BaseModel):
    total_balance: Decimal
    total_income: Decimal
    total_expenses: Decimal
    monthly_income: Decimal
    monthly_expenses: Decimal
    monthly_savings: Decimal
    current_month: int
    current_year: int
    overall_budget: Optional[BudgetResponse] = None
    category_budgets: List[BudgetResponse] = []
    transaction_count: int


class MonthlyPoint(BaseModel):
    month: str
    month_num: int
    year: int
    income: Decimal
    expenses: Decimal
    savings: Decimal


class CategoryBreakdownItem(BaseModel):
    category_id: int
    name: str
    icon: str
    color: str
    amount: Decimal
    percentage: Decimal
    transaction_count: int


class AnalyticsOverviewResponse(BaseModel):
    start_date: date
    end_date: date
    total_income: Decimal
    total_expenses: Decimal
    net_savings: Decimal
    savings_rate: Decimal
    average_daily_expense: Decimal
    transaction_count: int
    highest_expense_category: Optional[CategoryBreakdownItem] = None


class MonthlyReportResponse(BaseModel):
    month: int
    year: int
    month_label: str
    total_income: Decimal
    total_expenses: Decimal
    total_savings: Decimal
    savings_rate: Decimal
    category_breakdown: List[CategoryBreakdownItem]
    income_breakdown: List[CategoryBreakdownItem]
    transaction_count: int


class YearlyReportResponse(BaseModel):
    year: int
    total_income: Decimal
    total_expenses: Decimal
    total_savings: Decimal
    savings_rate: Decimal
    monthly_breakdown: List[MonthlyPoint]
    category_breakdown: List[CategoryBreakdownItem]
    transaction_count: int
