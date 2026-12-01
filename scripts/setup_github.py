"""Настройка GitHub-репозитория Qalam: метки, вехи (инкременты), issues из бэклога.

Нужен токен с правами на репозиторий (fine-grained: Issues RW, Metadata R).
Токен НЕ хранится в репозитории: передайте через переменную окружения.

  $env:GITHUB_TOKEN = "<токен>"; $env:GITHUB_REPO = "owner/qalam"
  python scripts/setup_github.py --dry-run   # показать, что будет создано
  python scripts/setup_github.py             # создать

Доску GitHub Projects v2 (статусы, WIP, поля) настраивают вручную по docs/wiki/Соглашения.md —
REST API для Projects v2 нет, а GraphQL-настройка полей сложнее ручной.
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKLOG = ROOT / "labs" / "ЛЗ-04_Стейкхолдеры-и-требования" / "Бэклог.csv"

LABELS = {
    "type:story": "1f8a7e", "type:task": "5319e7", "type:bug": "d73a4a", "type:epic": "0e8a16", "type:risk": "fbca04",
    "prio:must": "b60205", "prio:should": "d93f0b", "prio:could": "c5def5",
    "area:frontend": "bfdadc", "area:backend": "bfd4f2", "area:fullstack": "d4c5f9", "area:devops": "fef2c0", "area:docs": "ededed",
    **{f"epic:E{i}": "c2e0c6" for i in range(1, 11)},
}
MILESTONES = {
    "И1 Walking skeleton": "Регистрация, профиль, каталог, публикация заказа, kk/ru. Веха: конец недели 6.",
    "И2 Сделка": "Отклик → выбор → демо-оплата → чат/файлы → сдача. Веха: конец недели 10.",
    "И3 Доверие и ИИ": "Отзывы, модерация, ИИ-функция, мониторинг. Веха: конец недели 14.",
}
INC = {"И1": "И1 Walking skeleton", "И2": "И2 Сделка", "И3": "И3 Доверие и ИИ"}


def gh(method: str, path: str, token: str, body: dict | None = None):
    req = urllib.request.Request(
        f"https://api.github.com{path}",
        method=method,
        data=json.dumps(body).encode() if body else None,
        headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json", "User-Agent": "qalam-setup"},
    )
    with urllib.request.urlopen(req) as r:  # noqa: S310 — фиксированный https-адрес GitHub API
        return json.loads(r.read() or "null")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    stories = list(csv.DictReader(BACKLOG.open(encoding="utf-8")))
    if a.dry_run:
        print(f"Метки: {len(LABELS)}, вехи: {len(MILESTONES)}, истории: {len(stories)}")
        for s in stories:
            print(f"  {s['id']}: {s['title']} [{s['sp']} SP, {s['increment']}]")
        return
    token, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPO")
    if not token or not repo:
        sys.exit("Задайте GITHUB_TOKEN и GITHUB_REPO")
    existing = {lb["name"] for lb in gh("GET", f"/repos/{repo}/labels?per_page=100", token)}
    for name, color in LABELS.items():
        if name not in existing:
            gh("POST", f"/repos/{repo}/labels", token, {"name": name, "color": color})
    ms = {m["title"]: m["number"] for m in gh("GET", f"/repos/{repo}/milestones?state=all", token)}
    for title, desc in MILESTONES.items():
        if title not in ms:
            ms[title] = gh("POST", f"/repos/{repo}/milestones", token, {"title": title, "description": desc})["number"]
    titles = {i["title"] for i in gh("GET", f"/repos/{repo}/issues?state=all&per_page=100", token)}
    for s in stories:
        title = f"{s['id']}: {s['title']}"
        if title in titles:
            continue
        ac = "\n".join(f"- {x.strip()}" for x in s["acceptance"].split("|"))
        body = f"{s['story']}\n\n### Критерии приёмки\n{ac}\n\n**SP:** {s['sp']} · **Приоритет:** {s['priority']}"
        labels = ["type:story", f"epic:{s['epic']}", f"prio:{s['priority'].lower()}", f"area:{s['area']}"]
        gh("POST", f"/repos/{repo}/issues", token, {"title": title, "body": body, "labels": labels, "milestone": ms[INC[s["increment"]]]})
        print("создано:", title)


if __name__ == "__main__":
    main()
