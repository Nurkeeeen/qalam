"""ИИ-ассистент PM (ЛЗ 13): еженедельный статус-отчёт Qalam из фактов проекта + локальная LLM (Ollama).

Принцип: скрипт САМ собирает факты (числа, списки) детерминированно, а модель только превращает их в связный
текст. Все числа в отчёте берутся из блока фактов, который печатается в конце отчёта, — их легко сверить.

Источники фактов:
  git     — локальная история коммитов и теги (по умолчанию)
  github  — issues и PR через GitHub API (нужны GITHUB_TOKEN, GITHUB_REPO)
  + RAID-лог (labs/ЛЗ-07_.../RAID_лог.csv) и бэклог (labs/ЛЗ-04_.../Бэклог.csv)

Запуск:
  python scripts/pm_assistant.py --since 2026-11-25 --out reports/status.md [--source git|github]
Запрещено передавать в модель: см. docs/wiki/ИИ_ассистент_PM.md (ПДн, секреты, коммерческая тайна заказчиков).
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import subprocess
import time
import urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

PROMPT = """Ты — помощник руководителя ИТ-проекта. Напиши еженедельный статус-отчёт проекта Qalam на русском языке.
Правила:
1. Используй ТОЛЬКО факты из блока ФАКТЫ. Не придумывай чисел, дат, имён, задач.
2. Если данных нет — пиши «нет данных», а не догадку.
3. Структура (заголовки Markdown):
   ## Итог недели (2–3 предложения)
   ## Сделано (маркированный список по коммитам/задачам)
   ## Риски (топ-3 открытых риска с владельцем и триггером)
   ## Светофор (зелёный/жёлтый/красный по срокам, качеству, рискам — с одним предложением обоснования каждого)
   ## Нужны решения спонсора (или «нет»)
4. Не более 300 слов.

ФАКТЫ (JSON):
"""


def git_facts(since: str) -> dict:
    log = subprocess.run(["git", "log", f"--since={since}", "--pretty=%h|%ad|%s", "--date=short"],
                         cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout.strip().splitlines()
    commits = [dict(zip(["sha", "date", "subject"], line.split("|", 2))) for line in log]
    tags = subprocess.run(["git", "tag", "--list", "v*"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    return {"источник": "git", "коммитов": len(commits), "коммиты": commits, "релизы_теги": tags}


def github_facts(since: str) -> dict:
    repo, token = os.environ["GITHUB_REPO"], os.environ["GITHUB_TOKEN"]

    def gh(path):
        req = urllib.request.Request(f"https://api.github.com{path}", headers={
            "Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json", "User-Agent": "qalam-pm"})
        with urllib.request.urlopen(req) as r:  # noqa: S310 — фиксированный адрес GitHub API
            return json.loads(r.read())

    issues = gh(f"/repos/{repo}/issues?state=all&since={since}T00:00:00Z&per_page=100")
    closed = [i["title"] for i in issues if i["state"] == "closed" and "pull_request" not in i]
    opened = [i["title"] for i in issues if i["state"] == "open" and "pull_request" not in i]
    now = datetime.now(timezone.utc)
    stale = [i["title"] for i in issues if i["state"] == "open" and "pull_request" not in i
             and (now - datetime.fromisoformat(i["updated_at"].replace("Z", "+00:00"))).days > 7]
    return {"источник": f"GitHub {repo}", "закрыто_задач": len(closed), "закрытые": closed,
            "открытые": opened[:20], "зависшие_более_7_дней": stale}


def raid_facts() -> list[dict]:
    path = next((ROOT / "labs").glob("ЛЗ-07_*/RAID_лог.csv"))
    rows = [r for r in csv.DictReader(path.open(encoding="utf-8")) if r["тип"] == "R" and r["статус"] == "открыт"]
    rows.sort(key=lambda r: -int(r["оценка"] or 0))
    return [{k: r[k] for k in ("id", "описание", "оценка", "владелец", "триггер_наблюдаемый")} for r in rows[:5]]


def backlog_facts() -> dict:
    path = next((ROOT / "labs").glob("ЛЗ-04_*/Бэклог.csv"))
    rows = list(csv.DictReader(path.open(encoding="utf-8")))
    return {"историй": len(rows), "SP_всего": sum(int(r["sp"]) for r in rows)}


def ask_llm(facts: dict) -> tuple[str, float]:
    body = json.dumps({"model": MODEL, "prompt": PROMPT + json.dumps(facts, ensure_ascii=False, indent=1),
                       # num_ctx: по умолчанию Ollama берёт окно 2048 токенов и молча обрезает НАЧАЛО промпта
                       # (вместе с инструкциями). Найдено 03.12.2026: факты за неделю дают > 2048 токенов.
                       "stream": False, "options": {"temperature": 0.2, "num_ctx": 8192}}).encode()
    req = urllib.request.Request(f"{OLLAMA_URL}/api/generate", data=body, headers={"Content-Type": "application/json"})  # noqa: S310
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=600) as r:  # noqa: S310 — локальная Ollama из конфигурации
        text = json.loads(r.read())["response"]
    return text, time.perf_counter() - t0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", required=True)
    ap.add_argument("--source", default="git", choices=["git", "github"])
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    facts = git_facts(a.since) if a.source == "git" else github_facts(a.since)
    facts.update({"период": f"{a.since} – {date.today()}", "топ_риски": raid_facts(), "бэклог": backlog_facts(),
                  "вехи": "И1 — неделя 6, И2 — неделя 10, И3 — неделя 14 (ЛЗ 5)"})
    text, secs = ask_llm(facts)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        f"# Статус-отчёт Qalam ({facts['период']})\n\n> Черновик сгенерирован локальной моделью {MODEL} за {secs:.0f} с. "
        f"Перед отправкой — проверка PM по блоку фактов ниже.\n\n{text}\n\n---\n<details><summary>Факты, переданные модели</summary>\n\n"
        f"```json\n{json.dumps(facts, ensure_ascii=False, indent=1)}\n```\n</details>\n", encoding="utf-8")
    print(f"Готово: {out} ({secs:.0f} с)")


if __name__ == "__main__":
    main()
