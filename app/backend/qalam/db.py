import os
from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

_DEFAULT_DB = Path(__file__).resolve().parent.parent / "qalam.db"
DB_URL = os.getenv("QALAM_DB_URL", f"sqlite:///{_DEFAULT_DB.as_posix()}")

engine = create_engine(
    DB_URL,
    connect_args={"check_same_thread": False} if DB_URL.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Простые миграции «добавить колонку» для существующих БД (SQLite в Docker-volume). Alembic для MVP избыточен.
MIGRATIONS = [
    ("users", "consent_at", "DATETIME"),           # RISK-3: время согласия на обработку ПДн
    ("users", "consent_version", "VARCHAR(20)"),   # версия политики, с которой согласился пользователь
    ("users", "deleted_at", "DATETIME"),           # RISK-6: удаление аккаунта (обезличивание)
    ("portfolio_items", "description", "TEXT DEFAULT ''"),  # описание кейса в портфолио
    ("orders", "package_tier", "VARCHAR(20)"),              # заказ пакета напрямую (итерация 5)
    ("orders", "revisions_allowed", "INTEGER"),             # лимит правок по пакету; NULL — без лимита
    ("orders", "revisions_used", "INTEGER DEFAULT 0"),
    ("orders", "completed_at", "DATETIME"),                 # для метрики «сдаёт вовремя»
]


def init_db() -> None:
    from sqlalchemy import inspect, text

    from . import models  # noqa: F401  (регистрирует таблицы)

    Base.metadata.create_all(engine)
    insp = inspect(engine)
    from sqlalchemy.exc import OperationalError

    for table, column, ddl in MIGRATIONS:
        if column in {c["name"] for c in insp.get_columns(table)}:
            continue
        try:
            with engine.begin() as conn:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))  # noqa: S608 — константы выше
        except OperationalError as e:  # колонку уже добавил параллельный процесс — это нормально
            if "duplicate column" not in str(e):
                raise
