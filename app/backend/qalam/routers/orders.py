import os
import re
import uuid
from datetime import date, timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..cache import cached
from ..db import get_db
from ..models import (
    Attachment,
    CustomerReview,
    DemoPayment,
    DesignerProfile,
    Message,
    Order,
    OrderResponse,
    Review,
    Service,
    ServicePackage,
    Typing,
    User,
    now,
)
from ..notify import notify
from ..schemas import (
    AttachmentOut,
    CustomerReviewIn,
    DemoPaymentIn,
    DemoPaymentOut,
    DirectOrderIn,
    MessageIn,
    MessageOut,
    OrderIn,
    OrderOut,
    ResponseIn,
    ResponseOut,
    ReviewIn,
    StatusIn,
)
from ..security import current_user, require_role

router = APIRouter(prefix="/api/orders", tags=["orders"])

UPLOAD_DIR = Path(os.getenv("QALAM_UPLOAD_DIR", str(Path(__file__).resolve().parents[2] / "uploads")))
MAX_UPLOAD = 5 * 1024 * 1024
ALLOWED_EXT = {".png", ".jpg", ".jpeg", ".pdf", ".svg", ".zip", ".ai", ".psd", ".fig", ".txt"}

# Разрешённые переходы статусов: (текущий, новый) -> кто может
TRANSITIONS = {
    ("in_progress", "review"): "designer",
    ("review", "completed"): "customer",
    ("review", "in_progress"): "customer",  # отправить на доработку
    ("open", "cancelled"): "customer",
}


def to_out(o: Order, db: Session, counts: dict[int, int] | None = None) -> OrderOut:
    if counts is not None:
        cnt = counts.get(o.id, 0)
    else:
        cnt = db.scalar(select(func.count()).select_from(OrderResponse).where(OrderResponse.order_id == o.id))
    return OrderOut(
        id=o.id,
        title=o.title,
        description=o.description,
        category=o.category,
        budget_kzt=o.budget_kzt,
        deadline=o.deadline,
        status=o.status,
        paid=o.paid,
        price_agreed_kzt=o.price_agreed_kzt,
        customer_id=o.customer_id,
        customer_name=o.customer.name,
        designer_id=o.designer_id,
        designer_name=o.designer.name if o.designer else None,
        responses_count=cnt or 0,
        created_at=o.created_at,
        package_tier=o.package_tier,
        revisions_allowed=o.revisions_allowed,
        revisions_used=o.revisions_used or 0,
    )


def get_order(db: Session, order_id: int) -> Order:
    o = db.get(Order, order_id)
    if o is None:
        raise HTTPException(404, "Заказ не найден")
    return o


def ensure_participant(o: Order, user: User) -> None:
    if user.role == "admin" or user.id in (o.customer_id, o.designer_id):
        return
    raise HTTPException(403, "Доступ только для участников заказа")


@router.get("", response_model=list[OrderOut])
def list_orders(
    db: Session = Depends(get_db),
    status: str = Query("open"),
    category: str | None = None,
    budget_min: int | None = Query(None, ge=0),
    q: str | None = Query(None, max_length=100),
    deadline_within: int | None = Query(None, ge=1, le=365),
    sort: str = Query("new", pattern="^(new|budget|deadline)$"),
):
    """Публичная биржа: по умолчанию только открытые заказы."""
    if status != "open":
        raise HTTPException(400, "Публично доступны только открытые заказы")
    key = f"orders|{category}|{budget_min}|{q}|{deadline_within}|{sort}"
    return cached(key, lambda: _list_open(db, category, budget_min, q, deadline_within, sort))


ORDER_SORT = {"new": Order.created_at.desc(), "budget": Order.budget_kzt.desc(), "deadline": Order.deadline.asc()}


def _list_open(db: Session, category: str | None, budget_min: int | None, q: str | None,
               deadline_within: int | None = None, sort: str = "new") -> list[OrderOut]:
    stmt = select(Order).where(Order.status == "open").order_by(ORDER_SORT[sort], Order.id.desc())
    if deadline_within is not None:
        stmt = stmt.where(Order.deadline <= date.today() + timedelta(days=deadline_within))
    if category:
        stmt = stmt.where(Order.category == category)
    if budget_min is not None:
        stmt = stmt.where(Order.budget_kzt >= budget_min)
    orders = db.scalars(stmt.options(selectinload(Order.customer), selectinload(Order.designer))).all()
    if q:
        orders = [o for o in orders if q.lower() in (o.title + " " + o.description).lower()]
    return to_out_many(orders, db)


def to_out_many(orders: list[Order], db: Session) -> list[OrderOut]:
    """Без N+1: число откликов для всех заказов — одним GROUP BY (найдено нагрузочным тестом, ЛЗ 11)."""
    ids = [o.id for o in orders]
    counts = dict(
        db.execute(
            select(OrderResponse.order_id, func.count()).where(OrderResponse.order_id.in_(ids)).group_by(OrderResponse.order_id)
        ).all()
    ) if ids else {}
    return [to_out(o, db, counts) for o in orders]


@router.get("/mine", response_model=list[OrderOut])
def my_orders(db: Session = Depends(get_db), user: User = Depends(current_user)):
    if user.role == "customer":
        stmt = select(Order).where(Order.customer_id == user.id)
    elif user.role == "designer":
        responded = select(OrderResponse.order_id).where(OrderResponse.designer_id == user.id)
        stmt = select(Order).where((Order.designer_id == user.id) | (Order.id.in_(responded)))
    else:
        stmt = select(Order)
    stmt = stmt.options(selectinload(Order.customer), selectinload(Order.designer)).order_by(Order.created_at.desc())
    return to_out_many(list(db.scalars(stmt).all()), db)


@router.post("", response_model=OrderOut, status_code=201)
def create_order(data: OrderIn, db: Session = Depends(get_db), user: User = Depends(require_role("customer"))):
    o = Order(customer_id=user.id, **data.model_dump())
    db.add(o)
    db.commit()
    return to_out(o, db)


@router.post("/direct", response_model=OrderOut, status_code=201)
def order_package(data: DirectOrderIn, db: Session = Depends(get_db), user: User = Depends(require_role("customer"))):
    """Заказ пакета напрямую у дизайнера: без биржи и откликов, сразу к (демо-)оплате."""
    pkg = db.get(ServicePackage, data.package_id)
    svc = db.get(Service, pkg.service_id) if pkg else None
    designer = db.get(User, svc.designer_id) if svc else None
    if pkg is None or svc is None or designer is None or designer.is_blocked:
        raise HTTPException(404, "Пакет не найден")
    o = Order(customer_id=user.id, designer_id=designer.id, title=svc.title, description=data.description,
              category=svc.category, budget_kzt=pkg.price_kzt, price_agreed_kzt=pkg.price_kzt,
              deadline=date.today() + timedelta(days=pkg.delivery_days), status="awaiting_payment",
              package_tier=pkg.tier, revisions_allowed=pkg.revisions, revisions_used=0)
    db.add(o)
    db.flush()
    notify(db, designer.id, "direct", o, user)
    db.commit()
    db.refresh(o)
    return to_out(o, db)


@router.get("/{order_id}", response_model=OrderOut)
def read_order(order_id: int, db: Session = Depends(get_db)):
    o = get_order(db, order_id)
    return to_out(o, db)


@router.get("/{order_id}/responses", response_model=list[ResponseOut])
def list_responses(order_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    o = get_order(db, order_id)
    stmt = select(OrderResponse).where(OrderResponse.order_id == o.id)
    if user.id != o.customer_id and user.role != "admin":
        stmt = stmt.where(OrderResponse.designer_id == user.id)  # дизайнер видит только свой отклик
    out = []
    for r in db.scalars(stmt.order_by(OrderResponse.created_at)).all():
        prof = db.get(DesignerProfile, r.designer_id)
        out.append(
            ResponseOut(
                id=r.id,
                designer_id=r.designer_id,
                designer_name=r.designer.name,
                designer_rating=round(prof.rating_avg, 2) if prof else 0.0,
                message=r.message,
                price_kzt=r.price_kzt,
                created_at=r.created_at,
            )
        )
    return out


@router.post("/{order_id}/responses", response_model=ResponseOut, status_code=201)
def respond(order_id: int, data: ResponseIn, db: Session = Depends(get_db), user: User = Depends(require_role("designer"))):
    o = get_order(db, order_id)
    if o.status != "open":
        raise HTTPException(409, "Заказ уже не принимает отклики")
    exists = db.scalar(
        select(OrderResponse).where(OrderResponse.order_id == o.id, OrderResponse.designer_id == user.id)
    )
    if exists:
        raise HTTPException(409, "Вы уже откликнулись на этот заказ")
    r = OrderResponse(order_id=o.id, designer_id=user.id, **data.model_dump())
    db.add(r)
    notify(db, o.customer_id, "response", o, user)
    db.commit()
    prof = db.get(DesignerProfile, user.id)
    return ResponseOut(
        id=r.id,
        designer_id=user.id,
        designer_name=user.name,
        designer_rating=prof.rating_avg if prof else 0.0,
        message=r.message,
        price_kzt=r.price_kzt,
        created_at=r.created_at,
    )


@router.post("/{order_id}/responses/{response_id}/accept", response_model=OrderOut)
def accept_response(
    order_id: int, response_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("customer"))
):
    o = get_order(db, order_id)
    if o.customer_id != user.id:
        raise HTTPException(403, "Это не ваш заказ")
    if o.status != "open":
        raise HTTPException(409, "Исполнитель уже выбран")
    r = db.get(OrderResponse, response_id)
    if r is None or r.order_id != o.id:
        raise HTTPException(404, "Отклик не найден")
    o.designer_id, o.price_agreed_kzt, o.status = r.designer_id, r.price_kzt, "awaiting_payment"
    notify(db, o.designer_id, "accepted", o, user)
    db.commit()
    return to_out(o, db)


@router.post("/{order_id}/demo-payment", response_model=DemoPaymentOut)
def demo_payment(
    order_id: int, data: DemoPaymentIn, db: Session = Depends(get_db), user: User = Depends(require_role("customer"))
):
    """ИМИТАЦИЯ оплаты. Принимает только способ оплаты; реквизиты карты не принимаются и не сохраняются."""
    o = get_order(db, order_id)
    if o.customer_id != user.id:
        raise HTTPException(403, "Это не ваш заказ")
    if o.status != "awaiting_payment":
        raise HTTPException(409, "Заказ не ожидает оплаты")
    amount = o.price_agreed_kzt or o.budget_kzt
    db.add(DemoPayment(order_id=o.id, method=data.method, amount_kzt=amount))
    o.paid, o.status = True, "in_progress"
    notify(db, o.designer_id, "paid", o, user)
    db.commit()
    return DemoPaymentOut(order_id=o.id, method=data.method, amount_kzt=amount, status=o.status)


@router.post("/{order_id}/status", response_model=OrderOut)
def change_status(order_id: int, data: StatusIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    o = get_order(db, order_id)
    who = TRANSITIONS.get((o.status, data.status))
    if who is None:
        raise HTTPException(409, f"Переход {o.status} → {data.status} недопустим")
    owner_id = o.customer_id if who == "customer" else o.designer_id
    if user.id != owner_id:
        raise HTTPException(403, "Это действие недоступно вашей роли")
    if (o.status, data.status) == ("review", "in_progress") and o.revisions_allowed is not None:
        if o.revisions_used >= o.revisions_allowed:
            raise HTTPException(409, f"Лимит правок по пакету исчерпан ({o.revisions_allowed}). Обсудите доплату в чате")
        o.revisions_used += 1
    if data.status == "completed":
        o.completed_at = now()
    o.status = data.status
    other = o.designer_id if user.id == o.customer_id else o.customer_id
    notify(db, other, "status", o, user, status=data.status)
    db.commit()
    return to_out(o, db)


@router.get("/{order_id}/messages", response_model=list[MessageOut])
def list_messages(order_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    o = get_order(db, order_id)
    ensure_participant(o, user)
    msgs = db.scalars(select(Message).where(Message.order_id == o.id).order_by(Message.created_at, Message.id)).all()
    return [MessageOut(id=m.id, author_id=m.author_id, author_name=m.author.name, text=m.text, created_at=m.created_at) for m in msgs]


@router.post("/{order_id}/messages", response_model=MessageOut, status_code=201)
def post_message(order_id: int, data: MessageIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    o = get_order(db, order_id)
    ensure_participant(o, user)
    if o.designer_id is None:
        raise HTTPException(409, "Чат открывается после выбора исполнителя")
    m = Message(order_id=o.id, author_id=user.id, text=data.text)
    db.add(m)
    typing = db.get(Typing, (o.id, user.id))  # сообщение отправлено — «печатает…» больше не показываем
    if typing is not None:
        db.delete(typing)
    other = o.designer_id if user.id == o.customer_id else o.customer_id
    notify(db, other, "message", o, user)
    db.commit()
    return MessageOut(id=m.id, author_id=user.id, author_name=user.name, text=m.text, created_at=m.created_at)


@router.get("/{order_id}/files", response_model=list[AttachmentOut])
def list_files(order_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    o = get_order(db, order_id)
    ensure_participant(o, user)
    return db.scalars(select(Attachment).where(Attachment.order_id == o.id)).all()


@router.post("/{order_id}/files", response_model=AttachmentOut, status_code=201)
async def upload_file(
    order_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(current_user)
):
    o = get_order(db, order_id)
    ensure_participant(o, user)
    if o.designer_id is None:
        raise HTTPException(409, "Файлы доступны после выбора исполнителя")
    name = Path(file.filename or "file").name
    ext = Path(name).suffix.lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(415, f"Тип файла {ext} не разрешён")
    content = await file.read(MAX_UPLOAD + 1)
    if len(content) > MAX_UPLOAD:
        raise HTTPException(413, "Файл больше 5 МБ")
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    stored = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / stored).write_bytes(content)
    safe_name = re.sub(r"[^\w.\- ()]", "_", name)[:200]
    a = Attachment(order_id=o.id, uploader_id=user.id, filename=safe_name, stored_name=stored, size=len(content))
    db.add(a)
    db.commit()
    return a


@router.get("/{order_id}/files/{file_id}")
def download_file(order_id: int, file_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    o = get_order(db, order_id)
    ensure_participant(o, user)
    a = db.get(Attachment, file_id)
    if a is None or a.order_id != o.id:
        raise HTTPException(404, "Файл не найден")
    return FileResponse(UPLOAD_DIR / a.stored_name, filename=a.filename)


@router.post("/{order_id}/review", status_code=201)
def leave_review(order_id: int, data: ReviewIn, db: Session = Depends(get_db), user: User = Depends(require_role("customer"))):
    o = get_order(db, order_id)
    if o.customer_id != user.id:
        raise HTTPException(403, "Это не ваш заказ")
    if o.status != "completed" or o.designer_id is None:
        raise HTTPException(409, "Отзыв можно оставить после завершения заказа")
    if db.scalar(select(Review).where(Review.order_id == o.id)):
        raise HTTPException(409, "Отзыв уже оставлен")
    db.add(Review(order_id=o.id, author_id=user.id, designer_id=o.designer_id, rating=data.rating, text=data.text))
    db.flush()
    avg, cnt = db.execute(
        select(func.avg(Review.rating), func.count(Review.id)).where(Review.designer_id == o.designer_id)
    ).one()
    prof = db.get(DesignerProfile, o.designer_id)
    if prof:
        prof.rating_avg, prof.rating_count = float(avg), int(cnt)
    notify(db, o.designer_id, "review", o, user)
    db.commit()
    return {"ok": True, "rating_avg": round(float(avg), 2), "rating_count": int(cnt)}


@router.post("/{order_id}/customer-review", status_code=201)
def review_customer(order_id: int, data: CustomerReviewIn, db: Session = Depends(get_db),
                    user: User = Depends(require_role("designer"))):
    """Дизайнер оценивает заказчика после завершения — видно в профиле заказчика."""
    o = get_order(db, order_id)
    if o.designer_id != user.id:
        raise HTTPException(403, "Оценить заказчика может только исполнитель заказа")
    if o.status != "completed":
        raise HTTPException(409, "Оценка доступна после завершения заказа")
    if db.scalar(select(CustomerReview).where(CustomerReview.order_id == o.id)):
        raise HTTPException(409, "Оценка уже оставлена")
    db.add(CustomerReview(order_id=o.id, author_id=user.id, customer_id=o.customer_id, rating=data.rating, text=data.text))
    notify(db, o.customer_id, "review", o, user)
    db.commit()
    return {"ok": True}
