import logging
import os
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .db import init_db
from .routers import admin, auth, designers, meta, orders

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("qalam")

app = FastAPI(title="Qalam API", version="0.1.0", description="Маркетплейс дизайнеров Казахстана (учебный проект)")

origins = os.getenv("QALAM_CORS", "http://localhost:5173,http://localhost:8080").split(",")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def access_log(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    ms = (time.perf_counter() - start) * 1000
    # В журнал не пишем тело запроса и заголовок Authorization (ПДн и токены)
    log.info("%s %s %s %.1fms", request.method, request.url.path, response.status_code, ms)
    return response


@app.on_event("startup")
def startup() -> None:
    init_db()


for r in (auth.router, designers.router, orders.router, admin.router, meta.router):
    app.include_router(r)
