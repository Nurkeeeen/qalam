"""Метрики DORA для Qalam (ЛЗ 10) — только по реальным данным.

Режимы:
  python scripts/dora.py git  <папка_вывода>   — по локальной истории git (теги v* = развёртывания)
  python scripts/dora.py github <папка_вывода> — по GitHub API (нужен GITHUB_REPO; GITHUB_TOKEN — для приватного репозитория)

Определения (как в отчётах DORA, адаптированы под учебный проект):
  * Deployment frequency — число успешных развёртываний в неделю.
      git: теги v*; github: успешные запуски workflow «CI» в ветке main (job docker = артефакт релиза).
  * Lead time for changes — время от коммита до развёртывания.
      git: от даты коммита до ближайшего тега после него; github: от первого коммита PR до merge в main.
  * Change failure rate — доля развёртываний, после которых потребовалось исправление.
      git: коммиты с префиксом «fix»/«hotfix» сразу после тега; github: неуспешные запуски CI на main / все.
  * Time to restore — время восстановления. github: issues с меткой «incident» (closed_at − created_at).
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]


def git_mode() -> dict:
    log = subprocess.run(["git", "log", "--pretty=%H|%cI|%s"], cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout
    commits = pd.DataFrame([line.split("|", 2) for line in log.strip().splitlines()], columns=["sha", "date", "msg"])
    commits["date"] = pd.to_datetime(commits["date"], utc=True)
    tags_raw = subprocess.run(["git", "for-each-ref", "refs/tags/v*", "--format=%(refname:short)|%(creatordate:iso-strict)"],
                              cwd=ROOT, capture_output=True, text=True).stdout.strip().splitlines()
    tags = pd.DataFrame([t.split("|") for t in tags_raw], columns=["tag", "date"]) if tags_raw else pd.DataFrame(columns=["tag", "date"])
    tags["date"] = pd.to_datetime(tags["date"], utc=True)
    span_weeks = max((commits.date.max() - commits.date.min()).days / 7, 1 / 7)
    res = {
        "источник": "локальная история git",
        "период": f"{commits.date.min():%d.%m.%Y} – {commits.date.max():%d.%m.%Y}",
        "коммитов": len(commits),
        "развёртываний (теги v*)": len(tags),
        "Deployment frequency, в неделю": round(len(tags) / span_weeks, 2),
    }
    if len(tags):
        lts = []
        for c in commits.itertuples():
            after = tags[tags.date >= c.date]
            if len(after):
                lts.append((after.date.min() - c.date).total_seconds() / 3600)
        res["Lead time for changes, медиана, ч"] = round(float(pd.Series(lts).median()), 1) if lts else None
        fixes = commits[commits.msg.str.lower().str.match(r"(hot)?fix")]
        res["Change failure rate, %"] = round(100 * min(len(fixes), len(tags)) / len(tags), 1)
    else:
        res["Lead time for changes, медиана, ч"] = "нет развёртываний"
        res["Change failure rate, %"] = "нет развёртываний"
    res["Time to restore"] = "нужны issues с меткой incident (режим github)"
    weekly = commits.set_index("date").resample("D").size()
    return {"summary": res, "series": weekly}


def gh(path: str):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "qalam-dora"}
    if os.environ.get("GITHUB_TOKEN"):  # для публичного репозитория токен не обязателен (лимит 60 запросов/ч)
        headers["Authorization"] = f"Bearer {os.environ['GITHUB_TOKEN']}"
    req = urllib.request.Request(f"https://api.github.com{path}", headers=headers)
    with urllib.request.urlopen(req) as r:  # noqa: S310 — фиксированный адрес GitHub API
        return json.loads(r.read())


def github_mode() -> dict:
    repo = os.environ["GITHUB_REPO"]
    runs = gh(f"/repos/{repo}/actions/runs?branch=main&event=push&per_page=100")["workflow_runs"]
    runs = pd.DataFrame([{"date": r["created_at"], "ok": r["conclusion"] == "success"} for r in runs if r["name"] == "CI"])
    runs["date"] = pd.to_datetime(runs["date"], utc=True)
    prs = [p for p in gh(f"/repos/{repo}/pulls?state=closed&per_page=100") if p.get("merged_at")]
    lts = []
    for p in prs:
        commits = gh(f"/repos/{repo}/pulls/{p['number']}/commits")
        first = min(datetime.fromisoformat(c["commit"]["author"]["date"].replace("Z", "+00:00")) for c in commits)
        lts.append((datetime.fromisoformat(p["merged_at"].replace("Z", "+00:00")) - first).total_seconds() / 3600)
    inc = gh(f"/repos/{repo}/issues?labels=incident&state=closed&per_page=100")
    ttr = [(datetime.fromisoformat(i["closed_at"][:-1]) - datetime.fromisoformat(i["created_at"][:-1])).total_seconds() / 3600 for i in inc]
    span_weeks = max((runs.date.max() - runs.date.min()).days / 7, 1) if len(runs) else 1
    res = {
        "источник": f"GitHub API {repo}",
        "Deployment frequency, в неделю": round(runs.ok.sum() / span_weeks, 2) if len(runs) else 0,
        "Lead time for changes, медиана, ч": round(float(pd.Series(lts).median()), 1) if lts else None,
        "Change failure rate, %": round(100 * (~runs.ok).sum() / len(runs), 1) if len(runs) else None,
        "Time to restore, медиана, ч": round(float(pd.Series(ttr).median()), 1) if ttr else "инцидентов нет",
    }
    series = runs.set_index("date").resample("W").size() if len(runs) else pd.Series(dtype=int)
    return {"summary": res, "series": series}


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "git"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(".")
    out.mkdir(parents=True, exist_ok=True)
    data = git_mode() if mode == "git" else github_mode()
    pd.Series(data["summary"]).to_csv(out / f"DORA_{mode}.csv", header=["значение"], encoding="utf-8-sig")
    fig, ax = plt.subplots(figsize=(9, 3.5))
    data["series"].plot(kind="bar", ax=ax, color="#1f8a7e")
    ax.set_title("Коммиты по дням (git)" if mode == "git" else "Запуски CI на main по неделям")
    ax.set_xticklabels([d.strftime("%d.%m") for d in data["series"].index], rotation=0)
    fig.tight_layout()
    fig.savefig(out / f"DORA_{mode}.png", dpi=130)
    for k, v in data["summary"].items():
        print(f"{k}: {v}")


if __name__ == "__main__":
    main()
