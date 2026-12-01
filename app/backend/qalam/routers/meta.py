from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import ai
from ..db import get_db
from ..models import CATEGORIES, DesignerProfile, Order, User
from ..schemas import CategorizeIn, CategorizeOut, MatchOut

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/categories")
def categories():
    return CATEGORIES


@router.post("/ai/categorize", response_model=CategorizeOut)
def categorize(data: CategorizeIn):
    cat, method = ai.categorize(data.text)
    return CategorizeOut(category=cat, method=method)


@router.get("/ai/match/{order_id}", response_model=list[MatchOut])
def match(order_id: int, limit: int = 5, db: Session = Depends(get_db)):
    """Подбор дизайнеров под заказ: совпадение категории + рейтинг + цена в бюджете.
    Прозрачная формула (человек в контуре — заказчик сам выбирает из списка)."""
    o = db.get(Order, order_id)
    if o is None:
        raise HTTPException(404, "Заказ не найден")
    profiles = db.scalars(
        select(DesignerProfile)
        .join(User)
        .where(User.is_blocked.is_(False))
        .options(selectinload(DesignerProfile.user), selectinload(DesignerProfile.services))
    ).all()
    out = []
    for p in profiles:
        cat_match = o.category in p.category_list
        prices = [s.price_kzt for s in p.services if s.category == o.category] or [s.price_kzt for s in p.services]
        in_budget = bool(prices) and min(prices) <= o.budget_kzt
        score = (0.5 if cat_match else 0) + 0.3 * (p.rating_avg / 5) + (0.2 if in_budget else 0)
        reasons = []
        if cat_match:
            reasons.append("категория совпадает")
        if in_budget:
            reasons.append("цена в бюджете")
        if p.rating_count:
            reasons.append(f"рейтинг {p.rating_avg:.1f} ({p.rating_count})")
        out.append(MatchOut(designer_id=p.user_id, name=p.user.name, score=round(score, 3), reason=", ".join(reasons) or "—"))
    out.sort(key=lambda m: -m.score)
    return out[:limit]
