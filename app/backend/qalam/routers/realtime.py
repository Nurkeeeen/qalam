"""Чат заказа в реальном времени (WebSocket).

Бэкенд работает в нескольких процессах uvicorn (--workers 4), поэтому общая шина в памяти не подходит:
сообщение, отправленное через процесс A, не увидит соединение в процессе B. Источник правды — БД:
каждое соединение раз в POLL_SEC секунды забирает новые сообщения, отметки «печатает…» и статус заказа.
Обоснование и альтернативы — docs/adr/ADR-004.

Протокол (JSON):
  клиент → {"type": "auth", "token": "<JWT>"}   первым сообщением (токен не попадает в URL и логи)
  клиент → {"type": "typing"}
  сервер → {"type": "ready"} | {"type": "message", ...MessageOut} | {"type": "typing", "names": [...]}
           | {"type": "order", "status": ..., "paid": ...}
"""
import asyncio
import json
from datetime import timedelta

import jwt
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from starlette.concurrency import run_in_threadpool

from ..db import SessionLocal
from ..models import Message, Order, Typing, User, now
from ..security import ALGO, SECRET

router = APIRouter(tags=["realtime"])

POLL_SEC = 1.0
TYPING_TTL = timedelta(seconds=3)
AUTH_TIMEOUT = 5.0


def _authorize(token: str, order_id: int) -> tuple[int, int] | None:
    """Возвращает (user_id, last_message_id) или None, если доступа нет."""
    try:
        uid = int(jwt.decode(token, SECRET, algorithms=[ALGO])["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    with SessionLocal() as db:
        user, order = db.get(User, uid), db.get(Order, order_id)
        if user is None or user.is_blocked or order is None:
            return None
        if user.role != "admin" and uid not in (order.customer_id, order.designer_id):
            return None
        last = db.scalar(select(Message.id).where(Message.order_id == order_id).order_by(Message.id.desc()).limit(1))
        return uid, last or 0


def _poll(order_id: int, user_id: int, last_id: int) -> tuple[list[dict], list[str], tuple[str, bool] | None]:
    with SessionLocal() as db:
        msgs = db.scalars(select(Message).where(Message.order_id == order_id, Message.id > last_id)
                          .options(selectinload(Message.author)).order_by(Message.id)).all()
        typing = db.scalars(select(Typing).where(Typing.order_id == order_id, Typing.user_id != user_id,
                                                 Typing.at >= now() - TYPING_TTL)).all()
        names = [n for (n,) in db.execute(select(User.name).where(User.id.in_([t.user_id for t in typing])))]
        order = db.get(Order, order_id)
        state = (order.status, order.paid) if order else None
        out = [{"type": "message", "id": m.id, "author_id": m.author_id, "author_name": m.author.name,
                "text": m.text, "created_at": m.created_at.isoformat()} for m in msgs]
        return out, names, state


def _mark_typing(order_id: int, user_id: int) -> None:
    with SessionLocal() as db:
        t = db.get(Typing, (order_id, user_id))
        if t is None:
            db.add(Typing(order_id=order_id, user_id=user_id))
        else:
            t.at = now()
        db.commit()


def _clear_typing(order_id: int, user_id: int) -> None:
    with SessionLocal() as db:
        t = db.get(Typing, (order_id, user_id))
        if t is not None:
            db.delete(t)
            db.commit()


@router.websocket("/api/ws/orders/{order_id}")
async def order_socket(ws: WebSocket, order_id: int):
    await ws.accept()
    try:
        first = json.loads(await asyncio.wait_for(ws.receive_text(), AUTH_TIMEOUT))
        auth = await run_in_threadpool(_authorize, str(first.get("token", "")), order_id) if first.get("type") == "auth" else None
    except (asyncio.TimeoutError, json.JSONDecodeError, AttributeError, WebSocketDisconnect):
        auth = None
    if auth is None:
        await ws.close(code=4401)  # 4401 — «нет доступа» (своё значение из диапазона 4000–4999)
        return
    user_id, last_id = auth
    await ws.send_json({"type": "ready"})

    async def reader():
        while True:
            try:
                data = json.loads(await ws.receive_text())
            except json.JSONDecodeError:
                continue
            except (WebSocketDisconnect, RuntimeError):
                return
            if isinstance(data, dict) and data.get("type") == "typing":
                await run_in_threadpool(_mark_typing, order_id, user_id)

    async def writer():
        try:
            await push()
        except (WebSocketDisconnect, RuntimeError):  # клиент ушёл между опросами
            return

    async def push():
        nonlocal last_id
        prev_names: list[str] = []
        prev_state = None
        while True:
            msgs, names, state = await run_in_threadpool(_poll, order_id, user_id, last_id)
            for m in msgs:
                await ws.send_json(m)
                last_id = m["id"]
            if names != prev_names:
                await ws.send_json({"type": "typing", "names": names})
                prev_names = names
            if state is not None and state != prev_state:
                if prev_state is not None:
                    await ws.send_json({"type": "order", "status": state[0], "paid": state[1]})
                prev_state = state
            await asyncio.sleep(POLL_SEC)

    tasks = [asyncio.create_task(reader()), asyncio.create_task(writer())]
    try:
        await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    finally:
        for t in tasks:
            t.cancel()
        await run_in_threadpool(_clear_typing, order_id, user_id)
