from decimal import Decimal

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.money import quantize_money
from app.db.session import get_db
from app.models.category import Category, TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.imports import (
    ImportCommitRequest,
    ImportCommitResponse,
    ImportPreviewResponse,
)
from app.services.statement_import import parse_and_preview_statement

router = APIRouter(prefix="/imports", tags=["Imports"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


@router.post("/preview", response_model=ImportPreviewResponse)
async def preview_statement_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filename = (file.filename or "").strip()
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please choose a CSV, Excel (.xlsx), or Google Pay JSON file.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty.",
        )
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size exceeds the 10 MB limit.",
        )

    try:
        return parse_and_preview_statement(
            db=db,
            user_id=current_user.id,
            filename=filename,
            content=content,
            tz_name=current_user.timezone,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.post("/commit", response_model=ImportCommitResponse, status_code=status.HTTP_201_CREATED)
def commit_statement_import(
    payload: ImportCommitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible_cats = {
        cat.id: cat
        for cat in db.execute(
            select(Category).where(
                or_(Category.user_id.is_(None), Category.user_id == current_user.id)
            )
        )
        .scalars()
        .all()
    }

    total_income = Decimal("0.00")
    total_expenses = Decimal("0.00")
    records = []

    for idx, item in enumerate(payload.transactions, start=1):
        cat = accessible_cats.get(item.category_id)
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Row {idx}: Selected category does not exist or is not accessible.",
            )
        if cat.category_type != item.transaction_type:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Row {idx} ('{item.title}'): Category '{cat.name}' is an "
                    f"{cat.category_type.value} category, not {item.transaction_type.value}."
                ),
            )

        amt = quantize_money(item.amount)
        if item.transaction_type == TransactionType.income:
            total_income += amt
        else:
            total_expenses += amt

        records.append(
            Transaction(
                user_id=current_user.id,
                category_id=item.category_id,
                title=item.title,
                description=item.description,
                amount=amt,
                transaction_type=item.transaction_type,
                transaction_date=item.transaction_date,
            )
        )

    db.add_all(records)
    db.commit()

    return ImportCommitResponse(
        imported_count=len(records),
        total_income=quantize_money(total_income),
        total_expenses=quantize_money(total_expenses),
        message=f"Successfully imported {len(records)} transaction(s) into SpendWise!",
    )
