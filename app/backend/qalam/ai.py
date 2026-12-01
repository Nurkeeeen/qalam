"""ИИ-функция (ЛЗ 12): автокатегоризация заказа и подбор дизайнеров.

Два режима:
  * baseline — правила по ключевым словам (без ИИ, обязательный ориентир по курсу);
  * ollama   — локальная модель через Ollama HTTP API (если задан OLLAMA_URL).
Решение, включать ли ИИ, фиксируется в ADR (docs/adr). Данные пользователей наружу не передаются:
Ollama работает локально.
"""
from __future__ import annotations

import json
import os
import re
import urllib.request

from .models import CATEGORIES

OLLAMA_URL = os.getenv("OLLAMA_URL", "")  # например http://localhost:11434
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

KEYWORDS: dict[str, list[str]] = {
    "logo": ["логотип", "лого", "logo", "логотипі", "знак", "эмблем"],
    "branding": ["брендинг", "фирменный стиль", "айдентик", "бренд", "brandbook", "брендбук", "фирменн", "стиль"],
    "social": ["сторис", "stories", "instagram", "инстаграм", "пост", "соцсет", "reels", "рилс", "баннер для", "smm", "highlights"],
    "menu": ["меню", "мәзір", "прайс кофейни", "барн", "винн", "карта напитков"],
    "packaging": ["упаковк", "этикетк", "коробк", "қаптама", "пакет", "наклейк", "стикер на банк"],
    "web": ["сайт", "лендинг", "landing", "веб", "ui", "ux", "интерфейс", "приложени", "tilda", "figma"],
    "illustration": ["иллюстрац", "рисунок", "персонаж", "маскот", "сурет", "открытк", "раскраск", "комикс"],
}


def categorize_baseline(text: str) -> str:
    t = text.lower()
    scores = {c: sum(t.count(k) for k in kws) for c, kws in KEYWORDS.items()}
    best = max(scores, key=lambda c: scores[c])
    return best if scores[best] > 0 else "branding"  # дефолт: самая частая категория (допущение)


PROMPT = (
    "Ты классификатор заказов на дизайн для малого бизнеса в Казахстане. "
    "Текст может быть на русском или казахском. Выбери ОДНУ категорию из списка: "
    + ", ".join(CATEGORIES)
    + ". Пояснения: branding — фирменный стиль/айдентика целиком; logo — только логотип; "
    "social — посты, сторис, баннеры для соцсетей; menu — меню и прайсы заведений; "
    "packaging — упаковка, этикетки, наклейки; web — сайты, лендинги, интерфейсы; "
    "illustration — иллюстрации, персонажи, открытки. "
    'Ответь строго JSON: {"category": "<код>"}.\n\nЗаказ: '
)


def categorize_ollama(text: str, timeout: float = 60.0) -> str:
    body = json.dumps(
        {"model": OLLAMA_MODEL, "prompt": PROMPT + text, "stream": False, "format": "json", "options": {"temperature": 0}}
    ).encode()
    if not OLLAMA_URL.startswith(("http://", "https://")):
        raise OSError("OLLAMA_URL должен начинаться с http(s)://")
    url = f"{OLLAMA_URL.rstrip('/')}/api/generate"
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})  # noqa: S310
    with urllib.request.urlopen(req, timeout=timeout) as r:  # noqa: S310 — локальный адрес из конфигурации
        raw = json.loads(r.read())["response"]
    try:
        cat = json.loads(raw).get("category", "")
    except json.JSONDecodeError:
        m = re.search("|".join(CATEGORIES), raw)
        cat = m.group(0) if m else ""
    return cat if cat in CATEGORIES else categorize_baseline(text)


def categorize(text: str) -> tuple[str, str]:
    if OLLAMA_URL:
        try:
            return categorize_ollama(text), "ollama:" + OLLAMA_MODEL
        except OSError:
            pass  # деградация: Ollama недоступна → baseline
    return categorize_baseline(text), "baseline"
