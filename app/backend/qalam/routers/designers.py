import os
import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..cache import cached
from ..db import get_db
from ..models import DesignerProfile, PortfolioItem, Review, Service, ServicePackage, User
from ..schemas import (
    DesignerCard,
    DesignerDetail,
    PackageIn,
    PortfolioIn,
    PortfolioOut,
    ProfileIn,
    ReviewOut,
    ServiceIn,
    ServiceOut,
)
from ..security import require_role
from ..stats import Stats, completed_stats, level_for, response_hours

router = APIRouter(prefix="/api/designers", tags=["designers"])
media = APIRouter(prefix="/api/media", tags=["media"])

UPLOAD_DIR = Path(os.getenv("QALAM_UPLOAD_DIR", str(Path(__file__).resolve().parents[2] / "uploads")))
PORTFOLIO_DIR = UPLOAD_DIR / "portfolio"
MAX_IMAGE = 5 * 1024 * 1024
SAFE_NAME = re.compile(r"^[0-9a-f]{32}\.(png|jpg|webp)$")


def _image_ext(content: bytes) -> str | None:
    """Тип по сигнатуре файла, а не по расширению или Content-Type (их легко подделать)."""
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if content.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return ".webp"
    return None


def to_card(p: DesignerProfile, st: Stats | None = None) -> DesignerCard:
    st = st or Stats()
    return DesignerCard(
        level=level_for(p, st),
        completed_orders=st.completed,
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
            selectinload(DesignerProfile.services).selectinload(Service.packages),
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
    city: str | None = Query(None, max_length=80),
):
    key = f"designers|{q}|{category}|{price_max}|{rating_min}|{sort}|{city}"
    return cached(key, lambda: _list_designers(db, q, category, price_max, rating_min, sort, city))


def _list_designers(db, q, category, price_max, rating_min, sort, city=None) -> list[DesignerCard]:
    profiles = db.scalars(_load(db)).all()
    stats = completed_stats(db, [p.user_id for p in profiles])
    out = []
    for p in profiles:
        if category and category not in p.category_list:
            continue
        if city and p.city.strip().casefold() != city.strip().casefold():
            continue
        if rating_min is not None and p.rating_avg < rating_min:
            continue
        if price_max is not None and (p.min_price is None or p.min_price > price_max):
            continue
        if q:
            hay = " ".join([p.user.name, p.bio, p.city, *[s.title for s in p.services]]).lower()
            if q.lower() not in hay:
                continue
        out.append(to_card(p, stats.get(p.user_id)))
    if sort == "price":
        out.sort(key=lambda c: (c.min_price_kzt is None, c.min_price_kzt or 0))
    else:
        out.sort(key=lambda c: (-c.rating_avg, -c.rating_count))
    return out


@router.get("/cities", response_model=list[str])
def cities(db: Session = Depends(get_db)):
    def produce() -> list[str]:
        return sorted({p.city.strip() for p in db.scalars(_load(db)).all() if p.city.strip()})

    return cached("designers|cities", produce)


@router.get("/{designer_id}", response_model=DesignerDetail)
def get_designer(designer_id: int, db: Session = Depends(get_db)):
    p = db.scalar(_load(db).where(DesignerProfile.user_id == designer_id))
    if p is None:
        raise HTTPException(404, "Дизайнер не найден")
    reviews = db.scalars(
        select(Review).where(Review.designer_id == designer_id).order_by(Review.created_at.desc())
    ).all()
    st = completed_stats(db, [p.user_id]).get(p.user_id, Stats())
    card = to_card(p, st)
    breakdown = {n: 0 for n in range(5, 0, -1)}
    for r in reviews:
        breakdown[r.rating] += 1
    return DesignerDetail(
        **card.model_dump(),
        member_since=p.user.created_at,
        rating_breakdown=breakdown,
        on_time_pct=st.on_time_pct,
        response_hours=response_hours(db, p.user_id),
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


@router.post("/me/portfolio/upload", response_model=PortfolioOut, status_code=201)
async def upload_portfolio(
    file: UploadFile = File(...),
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(""),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("designer")),
):
    try:  # те же правила, что у JSON-варианта (категория, длины полей)
        data = PortfolioIn(title=title, category=category, description=description, image_url="-")
    except ValueError as e:
        raise HTTPException(422, "Проверьте название, категорию и описание") from e
    content = await file.read(MAX_IMAGE + 1)
    if len(content) > MAX_IMAGE:
        raise HTTPException(413, "Изображение больше 5 МБ")
    ext = _image_ext(content)
    if ext is None:
        raise HTTPException(415, "Допустимы только изображения PNG, JPG или WEBP")
    PORTFOLIO_DIR.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    (PORTFOLIO_DIR / name).write_bytes(content)
    _my_profile(db, user)
    item = PortfolioItem(designer_id=user.id, title=data.title, category=data.category,
                         description=data.description, image_url=f"/api/media/portfolio/{name}")
    db.add(item)
    db.commit()
    return item


@media.get("/portfolio/{name}")
def portfolio_image(name: str):
    if not SAFE_NAME.match(name) or not (PORTFOLIO_DIR / name).is_file():
        raise HTTPException(404, "Изображение не найдено")
    return FileResponse(PORTFOLIO_DIR / name, headers={"Cache-Control": "public, max-age=86400"})


@router.delete("/me/portfolio/{item_id}", status_code=204)
def delete_portfolio(item_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    item = db.get(PortfolioItem, item_id)
    if item is None or item.designer_id != user.id:
        raise HTTPException(404, "Работа не найдена")
    uploaded = item.image_url.removeprefix("/api/media/portfolio/")
    db.delete(item)
    db.commit()
    # Загруженный файл удаляем вместе с работой, чтобы не копить «сирот» в хранилище
    if uploaded != item.image_url and SAFE_NAME.match(uploaded):
        (PORTFOLIO_DIR / uploaded).unlink(missing_ok=True)


@router.post("/me/services", response_model=ServiceOut, status_code=201)
def add_service(data: ServiceIn, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    _my_profile(db, user)
    s = Service(designer_id=user.id, **data.model_dump())
    db.add(s)
    db.commit()
    return s


@router.put("/me/services/{service_id}/packages", response_model=ServiceOut)
def set_packages(service_id: int, data: list[PackageIn], db: Session = Depends(get_db),
                 user: User = Depends(require_role("designer"))):
    """Заменяет пакеты услуги (0–3: базовый, стандарт, премиум). Цена «от» услуги = цена самого дешёвого пакета."""
    s = db.get(Service, service_id)
    if s is None or s.designer_id != user.id:
        raise HTTPException(404, "Услуга не найдена")
    tiers = [x.tier for x in data]
    if len(tiers) != len(set(tiers)):
        raise HTTPException(422, "Каждый уровень пакета — не больше одного раза")
    order = {"basic": 0, "standard": 1, "premium": 2}
    ordered = sorted(data, key=lambda x: order[x.tier])
    if any(a.price_kzt > b.price_kzt for a, b in zip(ordered, ordered[1:], strict=False)):
        raise HTTPException(422, "Пакет уровнем выше не может стоить дешевле")
    s.packages.clear()
    db.flush()
    for x in ordered:
        s.packages.append(ServicePackage(**x.model_dump()))
    if ordered:
        s.price_kzt = ordered[0].price_kzt
    db.commit()
    db.refresh(s)
    return s


@router.delete("/me/services/{service_id}", status_code=204)
def delete_service(service_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    s = db.get(Service, service_id)
    if s is None or s.designer_id != user.id:
        raise HTTPException(404, "Услуга не найдена")
    db.delete(s)
    db.commit()
