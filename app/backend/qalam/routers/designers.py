from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..cache import cached
from ..db import get_db
from ..models import DesignerProfile, PortfolioItem, Review, Service, User
from ..schemas import (
    DesignerCard,
    DesignerDetail,
    PortfolioIn,
    PortfolioOut,
    ProfileIn,
    ReviewOut,
    ServiceIn,
    ServiceOut,
)
from ..security import require_role

router = APIRouter(prefix="/api/designers", tags=["designers"])


def to_card(p: DesignerProfile) -> DesignerCard:
    return DesignerCard(
        id=p.user_id,
        name=p.user.name,
        city=p.city,
        categories=p.category_list,
        rating_avg=round(p.rating_avg, 2),
        rating_count=p.rating_count,
        min_price_kzt=p.min_price,
        cover_url=p.portfolio[0].image_url if p.portfolio else None,
    )


def _load(db: Session):
    return (
        select(DesignerProfile)
        .join(User)
        .where(User.is_blocked.is_(False))
        .options(
            selectinload(DesignerProfile.user),
            selectinload(DesignerProfile.portfolio),
            selectinload(DesignerProfile.services),
        )
    )


@router.get("", response_model=list[DesignerCard])
def list_designers(
    db: Session = Depends(get_db),
    q: str | None = Query(None, max_length=100),
    category: str | None = None,
    price_max: int | None = Query(None, gt=0),
    rating_min: float | None = Query(None, ge=0, le=5),
    sort: str = Query("rating", pattern="^(rating|price)$"),
):
    key = f"designers|{q}|{category}|{price_max}|{rating_min}|{sort}"
    return cached(key, lambda: _list_designers(db, q, category, price_max, rating_min, sort))


def _list_designers(db, q, category, price_max, rating_min, sort) -> list[DesignerCard]:
    profiles = db.scalars(_load(db)).all()
    out = []
    for p in profiles:
        if category and category not in p.category_list:
            continue
        if rating_min is not None and p.rating_avg < rating_min:
            continue
        if price_max is not None and (p.min_price is None or p.min_price > price_max):
            continue
        if q:
            hay = " ".join([p.user.name, p.bio, p.city, *[s.title for s in p.services]]).lower()
            if q.lower() not in hay:
                continue
        out.append(to_card(p))
    if sort == "price":
        out.sort(key=lambda c: (c.min_price_kzt is None, c.min_price_kzt or 0))
    else:
        out.sort(key=lambda c: (-c.rating_avg, -c.rating_count))
    return out


@router.get("/{designer_id}", response_model=DesignerDetail)
def get_designer(designer_id: int, db: Session = Depends(get_db)):
    p = db.scalar(_load(db).where(DesignerProfile.user_id == designer_id))
    if p is None:
        raise HTTPException(404, "Дизайнер не найден")
    reviews = db.scalars(
        select(Review).where(Review.designer_id == designer_id).order_by(Review.created_at.desc())
    ).all()
    card = to_card(p)
    return DesignerDetail(
        **card.model_dump(),
        bio=p.bio,
        portfolio=[PortfolioOut.model_validate(x) for x in p.portfolio],
        services=[ServiceOut.model_validate(x) for x in p.services],
        reviews=[
            ReviewOut(id=r.id, rating=r.rating, text=r.text, author_name=r.author.name, created_at=r.created_at)
            for r in reviews
        ],
    )


def _my_profile(db: Session, user: User) -> DesignerProfile:
    p = db.get(DesignerProfile, user.id)
    if p is None:
        p = DesignerProfile(user_id=user.id)
        db.add(p)
        db.flush()
    return p


@router.put("/me/profile", response_model=DesignerDetail)
def update_profile(data: ProfileIn, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    p = _my_profile(db, user)
    p.bio, p.city, p.categories = data.bio, data.city, ",".join(dict.fromkeys(data.categories))
    db.commit()
    return get_designer(user.id, db)


@router.post("/me/portfolio", response_model=PortfolioOut, status_code=201)
def add_portfolio(data: PortfolioIn, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    _my_profile(db, user)
    item = PortfolioItem(designer_id=user.id, **data.model_dump())
    db.add(item)
    db.commit()
    return item


@router.delete("/me/portfolio/{item_id}", status_code=204)
def delete_portfolio(item_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    item = db.get(PortfolioItem, item_id)
    if item is None or item.designer_id != user.id:
        raise HTTPException(404, "Работа не найдена")
    db.delete(item)
    db.commit()


@router.post("/me/services", response_model=ServiceOut, status_code=201)
def add_service(data: ServiceIn, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    _my_profile(db, user)
    s = Service(designer_id=user.id, **data.model_dump())
    db.add(s)
    db.commit()
    return s


@router.delete("/me/services/{service_id}", status_code=204)
def delete_service(service_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    s = db.get(Service, service_id)
    if s is None or s.designer_id != user.id:
        raise HTTPException(404, "Услуга не найдена")
    db.delete(s)
    db.commit()
