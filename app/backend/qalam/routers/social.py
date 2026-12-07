"""Избранное, уведомления и профиль заказчика."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import CustomerReview, DesignerProfile, Favorite, Notification, Order, User
from ..schemas import CustomerProfileOut, FavoriteIn, FavoriteOut, NotificationOut, NotificationsOut, ReviewOut
from ..security import current_user
from .orders import to_out_many

router = APIRouter(prefix="/api", tags=["social"])


# ---------- Избранное ----------

@router.get("/favorites", response_model=list[FavoriteOut])
def list_favorites(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return db.scalars(select(Favorite).where(Favorite.user_id == user.id).order_by(Favorite.created_at.desc())).all()


@router.post("/favorites", response_model=FavoriteOut, status_code=201)
def add_favorite(data: FavoriteIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    target = db.get(DesignerProfile, data.target_id) if data.kind == "designer" else db.get(Order, data.target_id)
    if target is None:
        raise HTTPException(404, "Не найдено")
    fav = db.scalar(select(Favorite).where(Favorite.user_id == user.id, Favorite.kind == data.kind, Favorite.target_id == data.target_id))
    if fav is None:  # повторное добавление — не ошибка
        fav = Favorite(user_id=user.id, kind=data.kind, target_id=data.target_id)
        db.add(fav)
        db.commit()
    return fav


@router.delete("/favorites/{kind}/{target_id}", status_code=204)
def remove_favorite(kind: str, target_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    db.execute(delete(Favorite).where(Favorite.user_id == user.id, Favorite.kind == kind, Favorite.target_id == target_id))
    db.commit()


# ---------- Уведомления ----------

@router.get("/notifications", response_model=NotificationsOut)
def list_notifications(db: Session = Depends(get_db), user: User = Depends(current_user)):
    items = db.scalars(select(Notification).where(Notification.user_id == user.id)
                       .order_by(Notification.created_at.desc(), Notification.id.desc()).limit(30)).all()
    unread = db.scalar(select(func.count()).select_from(Notification)
                       .where(Notification.user_id == user.id, Notification.read.is_(False))) or 0
    return NotificationsOut(unread=unread, items=[NotificationOut.model_validate(n) for n in items])


@router.post("/notifications/read", status_code=204)
def read_all(db: Session = Depends(get_db), user: User = Depends(current_user)):
    db.execute(update(Notification).where(Notification.user_id == user.id, Notification.read.is_(False)).values(read=True))
    db.commit()


# ---------- Профиль заказчика ----------

@router.get("/customers/{customer_id}", response_model=CustomerProfileOut)
def customer_profile(customer_id: int, db: Session = Depends(get_db)):
    u = db.get(User, customer_id)
    if u is None or u.role != "customer" or u.is_blocked:
        raise HTTPException(404, "Заказчик не найден")
    total = db.scalar(select(func.count()).select_from(Order).where(Order.customer_id == u.id)) or 0
    completed = db.scalar(select(func.count()).select_from(Order).where(Order.customer_id == u.id, Order.status == "completed")) or 0
    reviews = db.scalars(select(CustomerReview).where(CustomerReview.customer_id == u.id)
                         .options(selectinload(CustomerReview.author)).order_by(CustomerReview.created_at.desc())).all()
    avg = sum(r.rating for r in reviews) / len(reviews) if reviews else 0.0
    open_orders = db.scalars(select(Order).where(Order.customer_id == u.id, Order.status == "open")
                             .options(selectinload(Order.customer), selectinload(Order.designer))
                             .order_by(Order.created_at.desc())).all()
    return CustomerProfileOut(
        id=u.id, name=u.name, member_since=u.created_at, orders_total=total, orders_completed=completed,
        rating_avg=round(avg, 2), rating_count=len(reviews),
        reviews=[ReviewOut(id=r.id, rating=r.rating, text=r.text, author_name=r.author.name, created_at=r.created_at) for r in reviews],
        open_orders=to_out_many(list(open_orders), db),
    )
