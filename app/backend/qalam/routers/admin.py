from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import DemoPayment, Order, User
from ..schemas import UserOut
from ..security import require_role

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/users", response_model=list[UserOut])
def users(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    return db.scalars(select(User).order_by(User.id)).all()


@router.post("/users/{user_id}/block", response_model=UserOut)
def block(user_id: int, blocked: bool = True, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    u = db.get(User, user_id)
    if u is None:
        raise HTTPException(404, "Пользователь не найден")
    if u.id == admin.id:
        raise HTTPException(400, "Нельзя заблокировать себя")
    u.is_blocked = blocked
    db.commit()
    return u


@router.get("/stats")
def stats(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    by_status = dict(db.execute(select(Order.status, func.count()).group_by(Order.status)).all())
    gmv = db.scalar(select(func.coalesce(func.sum(DemoPayment.amount_kzt), 0)))
    return {
        "users": db.scalar(select(func.count()).select_from(User)),
        "orders_by_status": by_status,
        "demo_gmv_kzt": gmv,
        "demo_commission_kzt": round(gmv * 0.10),
    }
