"""Метрики потока (ЛЗ 9): throughput, cycle time (среднее и p85), CFD — из выгрузки GitHub Projects.

Как получить данные: GitHub Projects → меню «…» → Export view → CSV. Нужны колонки
  Title, Status, Sprint, Started, Finished   (Started/Finished — кастомные поля-даты из docs/wiki/Соглашения.md)
Запуск:
  python scripts/flow_metrics.py <export.csv> <папка_вывода>
Ничего не выдумывает: если данных нет, пишет об этом.
"""
from __future__ import annotations

import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd


def main(src: Path, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(src)
    for c in ("Started", "Finished"):
        df[c] = pd.to_datetime(df.get(c), errors="coerce")
    done = df[df.Finished.notna() & df.Started.notna()].copy()
    if done.empty:
        print("Нет завершённых задач с датами Started/Finished — метрики посчитать нельзя.")
        return
    done["cycle_days"] = (done.Finished - done.Started).dt.days + 1  # включительно
    by_sprint = done.groupby("Sprint").agg(
        throughput=("Title", "count"),
        cycle_avg=("cycle_days", "mean"),
        cycle_p85=("cycle_days", lambda s: float(np.percentile(s, 85))),
    ).round(1)
    by_sprint.to_csv(out / "Метрики_по_спринтам.csv", encoding="utf-8-sig")
    print(by_sprint.to_string())

    # CFD: для каждого дня — сколько задач в Backlog/To do, In Progress, Done (по датам Started/Finished)
    start = min(df.Started.min(), df.Finished.min())
    end = max(df.Finished.max(), df.Started.max())
    days = pd.date_range(start, end, freq="D")
    total = len(df)
    in_prog = [((df.Started <= d) & ~(df.Finished <= d)).sum() for d in days]
    done_cnt = [(df.Finished <= d).sum() for d in days]
    todo = [total - a - b for a, b in zip(in_prog, done_cnt)]
    fig, ax = plt.subplots(figsize=(10, 4.5))
    ax.stackplot(days, done_cnt, in_prog, todo, labels=["Done", "In Progress", "To do"], colors=["#1f8a7e", "#f2b544", "#d5ebe8"])
    ax.set_title("Кумулятивная диаграмма потока (CFD)")
    ax.legend(loc="upper left")
    fig.autofmt_xdate()
    fig.tight_layout()
    fig.savefig(out / "CFD.png", dpi=140)

    fig, ax = plt.subplots(figsize=(8, 4))
    ax.hist(done.cycle_days, bins=range(1, int(done.cycle_days.max()) + 2), color="#1f8a7e", edgecolor="white")
    p85 = np.percentile(done.cycle_days, 85)
    ax.axvline(p85, color="#e03131", ls="--")
    ax.text(p85, ax.get_ylim()[1] * 0.9, f" p85 = {p85:.1f} дн.", color="#e03131")
    ax.set_xlabel("Cycle time, дней")
    ax.set_ylabel("Задач")
    ax.set_title("Распределение cycle time")
    fig.tight_layout()
    fig.savefig(out / "Cycle_time.png", dpi=140)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]))
