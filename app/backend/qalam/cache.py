"""Короткий TTL-кэш публичных списков (каталог, биржа) — мера по NFR-1 (ЛЗ 11).

Профилирование показало, что ~75 % времени запроса каталога — построение ORM-объектов SQLAlchemy.
Публичные списки одинаковы для всех и меняются редко, поэтому кэшируем готовый ответ на TTL секунд.
Любая запись в БД (POST/PUT/DELETE) сбрасывает кэш своего процесса; другие воркеры увидят изменения
не позже чем через TTL — допустимая задержка для каталога (зафиксировано в отчёте ЛЗ 11).
"""
import os
import threading
import time
from collections.abc import Callable
from typing import Any

TTL = float(os.getenv("QALAM_CACHE_TTL", "5"))
_store: dict[str, tuple[float, Any]] = {}
_lock = threading.Lock()


def cached(key: str, producer: Callable[[], Any]) -> Any:
    if TTL <= 0:
        return producer()
    now = time.monotonic()
    with _lock:
        hit = _store.get(key)
        if hit and now - hit[0] < TTL:
            return hit[1]
    value = producer()
    with _lock:
        _store[key] = (now, value)
    return value


def invalidate() -> None:
    with _lock:
        _store.clear()
