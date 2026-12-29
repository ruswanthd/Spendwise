from datetime import date
from decimal import Decimal
import math
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.money import quantize_money
from app.db.session import get_db
from app.models.category import Category, TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionListResponse,
    TransactionResponse,
    TransactionUpdate,
)

router = APIRouter(prefix="/transactions", tags=["Transactions"])


def _validate_category_for_user(
    db: Session,
    user_id: int,
    category_id: int,
    tx_type: TransactionType,
) -> Category:
    cat = db.execute(
        select(Category).where(
            Category.id == category_id,
            or_(Category.user_id.is_(None), Category.user_id == user_id),
        )
    ).scalar_one_or_none()
    if not cat:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected category does not exist or is not accessible.",
        )
    if cat.category_type != tx_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Category '{cat.name}' is an {cat.category_type.value} category "
                f"and cannot be used for an {tx_type.value} transaction."
            ),
        )
    return cat


@router.get("", response_model=TransactionListResponse)
def list_transactions(
    search: Optional[str] = Query(default=None, max_length=100),
    transaction_type: Optional[TransactionType] = Query(default=None),
    category_id: Optional[int] = Query(default=None, gt=0),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    sort: Literal["newest", "oldest"] = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Start date cannot be after end date.",
        )

    conditions = [Transaction.user_id == current_user.id]
    if transaction_type is not None:
        conditions.append(Transaction.transaction_type == transaction_type)
    if category_id is not None:
        conditions.append(Transaction.category_id == category_id)
    if start_date is not None:
        conditions.append(Transaction.transaction_date >= start_date)
    if end_date is not None:
        conditions.append(Transaction.transaction_date <= end_date)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        conditions.append(
            or_(
                Transaction.title.ilike(pattern),
                Transaction.description.ilike(pattern),
            )
        )

    totals_row = db.execute(
        select(
            func.count(Transaction.id).label("total"),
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
        ).where(and_(*conditions))
    ).one()

    total = int(totals_row.total or 0)
    total_pages = max(math.ceil(total / page_size), 1)
    offset = (page - 1) * page_size

    order_clauses = (
        (Transaction.transaction_date.desc(), Transaction.id.desc())
        if sort == "newest"
        else (Transaction.transaction_date.asc(), Transaction.id.asc())
    )

    items = (
        db.execute(
            select(Transaction)
            .options(joinedload(Transaction.category))
            .where(and_(*conditions))
            .order_by(*order_clauses)
            .offset(offset)
            .limit(page_size)
        )
        .scalars()
        .all()
    )

    return TransactionListResponse(
        items=[TransactionResponse.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        total_income=quantize_money(totals_row.income),
        total_expenses=quantize_money(totals_row.expenses),
    )


@router.post("", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _validate_category_for_user(db, current_user.id, payload.category_id, payload.transaction_type)

    tx = Transaction(
        user_id=current_user.id,
        category_id=payload.category_id,
        title=payload.title,
        description=payload.description,
        amount=quantize_money(payload.amount),
        transaction_type=payload.transaction_type,
        transaction_date=payload.transaction_date,
    )
    db.add(tx)
    db.commit()

    created = db.execute(
        select(Transaction)
        .options(joinedload(Transaction.category))
        .where(Transaction.id == tx.id)
    ).scalar_one()
    return TransactionResponse.model_validate(created)


@router.get("/{transaction_id}", response_model=TransactionResponse)
def get_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tx = db.execute(
        select(Transaction)
        .options(joinedload(Transaction.category))
        .where(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id,
        )
    ).scalar_one_or_none()
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")
    return TransactionResponse.model_validate(tx)


@router.put("/{transaction_id}", response_model=TransactionResponse)
def update_transaction(
    transaction_id: int,
    payload: TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tx = db.execute(
        select(Transaction).where(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id,
        )
    ).scalar_one_or_none()
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")

    new_type = payload.transaction_type or tx.transaction_type
    new_category_id = payload.category_id or tx.category_id
    if payload.category_id is not None or payload.transaction_type is not None:
        _validate_category_for_user(db, current_user.id, new_category_id, new_type)

    if payload.title is not None:
        tx.title = payload.title
    if "description" in payload.model_fields_set:
        tx.description = payload.description
    if payload.amount is not None:
        tx.amount = quantize_money(payload.amount)
    tx.transaction_type = new_type
    tx.category_id = new_category_id
    if payload.transaction_date is not None:
        tx.transaction_date = payload.transaction_date

    db.commit()

    updated = db.execute(
        select(Transaction)
        .options(joinedload(Transaction.category))
        .where(Transaction.id == tx.id)
    ).scalar_one()
    return TransactionResponse.model_validate(updated)


@router.delete("/{transaction_id}")
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tx = db.execute(
        select(Transaction).where(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id,
        )
    ).scalar_one_or_none()
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")

    db.delete(tx)
    db.commit()
    return {"message": "Transaction deleted successfully."}
