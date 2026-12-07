import logging
import os
import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import cache
from .db import init_db
from .routers import admin, auth, designers, meta, orders, realtime, social

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("qalam")

app = FastAPI(title="Qalam API", version="0.2.0", description="Маркетплейс дизайнеров Казахстана (учебный проект)")

origins = os.getenv("QALAM_CORS", "http://localhost:5173,http://localhost:8080").split(",")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])

WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class AccessLogMiddleware:
    """Чистый ASGI-middleware (дешевле BaseHTTPMiddleware — найдено профилированием, ЛЗ 11).

    Пишет метод, путь, код ответа и время. Тело запроса и заголовок Authorization НЕ пишутся (ПДн, токены).
    Успешные изменяющие запросы сбрасывают TTL-кэш публичных списков.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        start = time.perf_counter()
        status = {"code": 500}

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                status["code"] = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            if scope["method"] in WRITE_METHODS and status["code"] < 400:
                cache.invalidate()
            ms = (time.perf_counter() - start) * 1000
            log.info("%s %s %s %.1fms", scope["method"], scope["path"], status["code"], ms)


app.add_middleware(AccessLogMiddleware)


@app.on_event("startup")
def startup() -> None:
    init_db()


for r in (auth.router, designers.router, designers.media, orders.router, social.router, realtime.router,
          admin.router, meta.router):
    app.include_router(r)
