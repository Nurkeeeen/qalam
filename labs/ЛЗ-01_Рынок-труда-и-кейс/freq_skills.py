"""ЛЗ-01: частотная таблица навыков по 10 вакансиям.

Вход:  Матрица_навыков.csv (1 = навык упомянут в вакансии, в обязательных или желательных требованиях).
Выход: Частотная_таблица.csv, Частотная_таблица.png, таблица в stdout (Markdown).
Запуск: python freq_skills.py
"""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

HERE = Path(__file__).parent
m = pd.read_csv(HERE / "Матрица_навыков.csv")
vac_cols = [c for c in m.columns if c.startswith("V")]
n = len(vac_cols)

m["упоминаний"] = m[vac_cols].sum(axis=1)
m["доля_%"] = (m["упоминаний"] / n * 100).round(0).astype(int)
freq = m[["код", "навык", "упоминаний", "доля_%"]].sort_values(
    ["упоминаний", "код"], ascending=[False, True]
)
freq.to_csv(HERE / "Частотная_таблица.csv", index=False, encoding="utf-8-sig")

print(f"Вакансий: {n}\n")
print("| # | Навык | Упоминаний | Доля |")
print("|---|---|---|---|")
for i, r in enumerate(freq.itertuples(), 1):
    print(f"| {i} | {r.навык} | {r.упоминаний} из {n} | {r._4}% |")

fig, ax = plt.subplots(figsize=(10, 9))
plot = freq.iloc[::-1]
ax.barh(plot["навык"], plot["упоминаний"], color="#3b6ea5")
ax.set_xlabel(f"Число вакансий (из {n})")
ax.set_xlim(0, n)
ax.set_title("Частота навыков в вакансиях PM / Delivery / PO / BA\n(Казахстан, hh.kz + LinkedIn, просмотр 01.12.2026)")
for y, v in enumerate(plot["упоминаний"]):
    ax.text(v + 0.1, y, str(v), va="center", fontsize=9)
ax.grid(axis="x", alpha=0.3)
fig.tight_layout()
fig.savefig(HERE / "Частотная_таблица.png", dpi=150)
print("\nСохранено: Частотная_таблица.csv, Частотная_таблица.png")
