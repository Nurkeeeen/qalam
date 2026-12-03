import secrets
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Attachment, DesignerProfile, Message, Order, PortfolioItem, Review, Service, User, now
from ..routers.orders import UPLOAD_DIR
from ..schemas import DeleteAccountIn, LoginIn, RegisterIn, TokenOut, UserOut
from ..security import create_token, current_user, hash_password, verify_password

PRIVACY_VERSION = "2026-12-03"  # версия политики ПДн (страница /privacy во фронтенде)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut, status_code=201)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email уже зарегистрирован")
    user = User(email=email, password_hash=hash_password(data.password), name=data.name, role=data.role,
                consent_at=now(), consent_version=PRIVACY_VERSION)
    db.add(user)
    db.flush()
    if user.role == "designer":
        db.add(DesignerProfile(user_id=user.id))
    db.commit()
    return TokenOut(access_token=create_token(user), user=UserOut.model_validate(user))


MAX_FAILS, WINDOW_SEC = 5, 15 * 60
_fails: dict[str, deque] = defaultdict(deque)  # email → время неудачных попыток (RISK-1, STRIDE: Spoofing)


def _too_many(key: str) -> bool:
    q, now = _fails[key], time.monotonic()
    while q and now - q[0] > WINDOW_SEC:
        q.popleft()
    return len(q) >= MAX_FAILS


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    key = data.email.lower()
    if _too_many(key):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Слишком много попыток входа. Повторите через 15 минут")
    user = db.scalar(select(User).where(User.email == key))
    if user is None or not verify_password(data.password, user.password_hash):
        _fails[key].append(time.monotonic())
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Неверный email или пароль")
    _fails.pop(key, None)
    if user.is_blocked:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Аккаунт заблокирован")
    return TokenOut(access_token=create_token(user), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@router.delete("/me", status_code=204)
def delete_account(data: DeleteAccountIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    """RISK-6: удаление аккаунта по запросу субъекта ПДн.

    Персональные данные удаляются или обезличиваются сразу. Записи, нужные другим участникам сделок
    (заказы, оценки), остаются без привязки к личности: имя → «Удалённый пользователь», тексты → удалены.
    """
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Неверный пароль")
    if user.role == "admin":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Аккаунт администратора удаляется вручную")
    uid = user.id
    # профиль дизайнера: портфолио, услуги, описание
    db.query(PortfolioItem).filter(PortfolioItem.designer_id == uid).delete()
    db.query(Service).filter(Service.designer_id == uid).delete()
    prof = db.get(DesignerProfile, uid)
    if prof:
        prof.bio, prof.city, prof.categories = "", "", ""
    # тексты пользователя в чатах и отзывах
    db.execute(update(Message).where(Message.author_id == uid).values(text="[сообщение удалено пользователем]"))
    db.execute(update(Review).where(Review.author_id == uid).values(text=""))
    # файлы, загруженные пользователем
    for a in db.scalars(select(Attachment).where(Attachment.uploader_id == uid)).all():
        (UPLOAD_DIR / a.stored_name).unlink(missing_ok=True)
        db.delete(a)
    # открытые заказы заказчика снимаются с биржи
    db.execute(update(Order).where(Order.customer_id == uid, Order.status == "open").values(status="cancelled"))
    # обезличивание учётной записи (id сохраняется для целостности заказов)
    user.email = f"deleted-{uid}@deleted.invalid"
    user.name = "Удалённый пользователь"
    user.password_hash = hash_password(secrets.token_urlsafe(32))
    user.is_blocked = True
    user.deleted_at = now()
    db.commit()
