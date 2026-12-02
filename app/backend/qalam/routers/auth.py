import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import DesignerProfile, User
from ..schemas import LoginIn, RegisterIn, TokenOut, UserOut
from ..security import create_token, current_user, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut, status_code=201)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email уже зарегистрирован")
    user = User(email=email, password_hash=hash_password(data.password), name=data.name, role=data.role)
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
