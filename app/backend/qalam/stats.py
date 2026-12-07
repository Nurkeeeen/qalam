"""Статистика и уровни дизайнеров — считаются только из реальных данных платформы.

Пороги уровней — допущение команды (по мотивам уровней продавцов на маркетплейсах фриланса),
их стоит пересмотреть, когда накопятся данные:
  new     — нет завершённых заказов;
  level1  — ≥ 1 завершённый заказ и рейтинг ≥ 4,0 (или ещё нет отзывов);
  level2  — ≥ 5 завершённых заказов и рейтинг ≥ 4,5;
  top     — ≥ 15 завершённых заказов, рейтинг ≥ 4,8 и ≥ 90 % заказов сданы вовремя.
"""
from collections import defaultdict
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import DesignerProfile, Message, Order


@dataclass
class Stats:
    completed: int = 0
    on_time: int = 0
    timed: int = 0  # завершённые заказы, у которых известна дата сдачи

    @property
    def on_time_pct(self) -> int | None:
        return round(100 * self.on_time / self.timed) if self.timed else None


def completed_stats(db: Session, designer_ids: list[int]) -> dict[int, Stats]:
    out: dict[int, Stats] = defaultdict(Stats)
    if not designer_ids:
        return out
    rows = db.execute(select(Order.designer_id, Order.deadline, Order.completed_at)
                      .where(Order.status == "completed", Order.designer_id.in_(designer_ids)))
    for did, deadline, completed_at in rows:
        s = out[did]
        s.completed += 1
        if completed_at is not None:
            s.timed += 1
            s.on_time += completed_at.date() <= deadline
    return out


def level_for(p: DesignerProfile, s: Stats) -> str:
    rating_ok = lambda m: p.rating_count == 0 or p.rating_avg >= m  # noqa: E731
    if s.completed >= 15 and p.rating_avg >= 4.8 and (s.on_time_pct or 0) >= 90:
        return "top"
    if s.completed >= 5 and p.rating_avg >= 4.5:
        return "level2"
    if s.completed >= 1 and rating_ok(4.0):
        return "level1"
    return "new"


def response_hours(db: Session, designer_id: int, limit_orders: int = 30) -> float | None:
    """Среднее время от сообщения заказчика до следующего ответа дизайнера (по последним заказам)."""
    order_ids = db.scalars(select(Order.id).where(Order.designer_id == designer_id)
                           .order_by(Order.created_at.desc()).limit(limit_orders)).all()
    if not order_ids:
        return None
    msgs = db.execute(select(Message.order_id, Message.author_id, Message.created_at)
                      .where(Message.order_id.in_(order_ids)).order_by(Message.order_id, Message.created_at)).all()
    deltas: list[float] = []
    waiting: dict[int, object] = {}  # заказ → время первого неотвеченного сообщения заказчика
    for oid, author, at in msgs:
        if author == designer_id:
            if oid in waiting:
                deltas.append((at - waiting.pop(oid)).total_seconds() / 3600)
        else:
            waiting.setdefault(oid, at)
    return round(sum(deltas) / len(deltas), 1) if deltas else None
