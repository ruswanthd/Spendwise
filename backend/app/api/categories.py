from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.budget import Budget
from app.models.category import Category, TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate

router = APIRouter(prefix="/categories", tags=["Categories"])


@router.get("", response_model=List[CategoryResponse])
def list_categories(
    category_type: Optional[TransactionType] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Category).where(
        or_(Category.user_id.is_(None), Category.user_id == current_user.id)
    )
    if category_type is not None:
        stmt = stmt.where(Category.category_type == category_type)
    stmt = stmt.order_by(Category.category_type, Category.user_id.is_not(None), Category.name)

    categories = db.execute(stmt).scalars().all()

    tx_counts = dict(
        db.execute(
            select(Transaction.category_id, func.count(Transaction.id))
            .where(Transaction.user_id == current_user.id)
            .group_by(Transaction.category_id)
        ).all()
    )

    return [
        CategoryResponse(
            id=cat.id,
            user_id=cat.user_id,
            name=cat.name,
            category_type=cat.category_type,
            icon=cat.icon,
            color=cat.color,
            is_default=cat.user_id is None,
            transaction_count=int(tx_counts.get(cat.id, 0)),
            created_at=cat.created_at,
        )
        for cat in categories
    ]


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    duplicate = db.execute(
        select(Category).where(
            or_(Category.user_id.is_(None), Category.user_id == current_user.id),
            func.lower(Category.name) == payload.name.lower(),
            Category.category_type == payload.category_type,
        )
    ).scalar_one_or_none()
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A {payload.category_type.value} category named '{payload.name}' already exists.",
        )

    cat = Category(
        user_id=current_user.id,
        name=payload.name,
        category_type=payload.category_type,
        icon=payload.icon,
        color=payload.color,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)

    return CategoryResponse(
        id=cat.id,
        user_id=cat.user_id,
        name=cat.name,
        category_type=cat.category_type,
        icon=cat.icon,
        color=cat.color,
        is_default=False,
        transaction_count=0,
        created_at=cat.created_at,
    )


@router.put("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    if cat.user_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="System default categories cannot be edited.",
        )
    if cat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    if payload.name is not None and payload.name.lower() != cat.name.lower():
        duplicate = db.execute(
            select(Category).where(
                or_(Category.user_id.is_(None), Category.user_id == current_user.id),
                func.lower(Category.name) == payload.name.lower(),
                Category.category_type == cat.category_type,
                Category.id != cat.id,
            )
        ).scalar_one_or_none()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A {cat.category_type.value} category named '{payload.name}' already exists.",
            )
        cat.name = payload.name

    if payload.icon is not None:
        cat.icon = payload.icon
    if payload.color is not None:
        cat.color = payload.color

    db.commit()
    db.refresh(cat)

    tx_count = db.execute(
        select(func.count(Transaction.id)).where(
            Transaction.user_id == current_user.id,
            Transaction.category_id == cat.id,
        )
    ).scalar_one()

    return CategoryResponse(
        id=cat.id,
        user_id=cat.user_id,
        name=cat.name,
        category_type=cat.category_type,
        icon=cat.icon,
        color=cat.color,
        is_default=False,
        transaction_count=int(tx_count or 0),
        created_at=cat.created_at,
    )


@router.delete("/{category_id}")
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    if cat.user_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="System default categories cannot be deleted.",
        )
    if cat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    in_use_tx = db.execute(
        select(func.count(Transaction.id)).where(Transaction.category_id == cat.id)
    ).scalar_one()
    if in_use_tx:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot delete '{cat.name}' because it is used by {in_use_tx} transaction(s).",
        )

    in_use_budget = db.execute(
        select(func.count(Budget.id)).where(Budget.category_id == cat.id)
    ).scalar_one()
    if in_use_budget:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot delete '{cat.name}' because it has {in_use_budget} active budget(s).",
        )

    db.delete(cat)
    db.commit()
    return {"message": f"Category '{cat.name}' deleted successfully."}
