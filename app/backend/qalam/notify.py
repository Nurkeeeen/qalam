"""Создание уведомлений. Вызывается из роутеров заказов в той же транзакции."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Notification, Order, User, now


def notify(db: Session, user_id: int | None, kind: str, order: Order, actor: User, status: str = "") -> None:
    if user_id is None or user_id == actor.id:
        return
    if kind == "message":
        # Не засыпаем колокольчик: одно непрочитанное «новые сообщения» на заказ, время обновляется
        existing = db.scalar(select(Notification).where(
            Notification.user_id == user_id, Notification.kind == "message",
            Notification.order_id == order.id, Notification.read.is_(False)))
        if existing:
            existing.created_at, existing.actor_name = now(), actor.name
            return
    db.add(Notification(user_id=user_id, kind=kind, order_id=order.id, order_title=order.title,
                        actor_name=actor.name, status=status))
