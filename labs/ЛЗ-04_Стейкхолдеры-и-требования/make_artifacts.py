"""ЛЗ-04: матрица «влияние — интерес» (PNG) и story map (Excalidraw + PNG) из Бэклог.csv.

Запуск: python make_artifacts.py
"""
import csv
import json
import random
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = Path(__file__).parent

# (имя, влияние 1–10, интерес 1–10) — оценка команды [ПРОВЕРИТЬ на обсуждении]
STAKEHOLDERS = [
    ("Спонсор (преподаватель)", 9.5, 7), ("Команда", 8, 9.5), ("Заказчики (кофейни, магазины)", 7, 8),
    ("Дизайнеры-фрилансеры", 6.5, 9), ("Модератор", 4, 6), ("Юрист (ПДн)", 7, 3.5),
    ("Платёжный партнёр (Kaspi/Halyk)", 8, 2.5), ("Инвестор / Astana Hub", 8.5, 4.5), ("Другая команда (UAT)", 3, 5),
    ("Хостинг-провайдер РК", 5, 2),
]

fig, ax = plt.subplots(figsize=(9, 7))
ax.axhline(5, color="grey", lw=0.8)
ax.axvline(5, color="grey", lw=0.8)
for txt, (x, y) in {"Держать в курсе": (2.5, 9.6), "Управлять плотно": (7.5, 9.6), "Наблюдать": (2.5, 0.4), "Удовлетворять": (7.5, 0.4)}.items():
    ax.text(x, y, txt, ha="center", fontsize=11, color="#1f8a7e", weight="bold")
for name, infl, inter in STAKEHOLDERS:
    ax.scatter(infl, inter, s=90, color="#1f8a7e")
    ax.annotate(name, (infl, inter), xytext=(6, 4), textcoords="offset points", fontsize=8.5)
ax.set_xlim(0, 10.5)
ax.set_ylim(0, 10.2)
ax.set_xlabel("Влияние")
ax.set_ylabel("Интерес")
ax.set_title("Qalam: матрица «влияние — интерес»")
fig.tight_layout()
fig.savefig(HERE / "Матрица_стейкхолдеров.png", dpi=150)
plt.close(fig)

# ---- Story map ----
stories = list(csv.DictReader((HERE / "Бэклог.csv").open(encoding="utf-8")))
ACTIVITIES = [
    ("Войти в систему", ["E1"]), ("Представить себя", ["E2"]), ("Найти дизайнера", ["E3"]),
    ("Разместить и выбрать", ["E4"]), ("Провести сделку", ["E5", "E6"]), ("Оценить работу", ["E7"]),
    ("Удобство и ИИ", ["E8", "E9"]),
]
RELEASES = ["И1", "И2", "И3"]
COLORS = {"И1": "#b2f2bb", "И2": "#a5d8ff", "И3": "#ffec99"}

W, H, GAP = 220, 70, 14
elements = []


def rect(x, y, w, h, color, text, size=14):
    rid = f"r{len(elements)}"
    tid = f"t{len(elements)}"
    elements.append({"id": rid, "type": "rectangle", "x": x, "y": y, "width": w, "height": h, "angle": 0,
                     "strokeColor": "#1e1e1e", "backgroundColor": color, "fillStyle": "solid", "strokeWidth": 1,
                     "strokeStyle": "solid", "roughness": 1, "opacity": 100, "groupIds": [], "roundness": {"type": 3},
                     "seed": random.randint(1, 10**9), "version": 1, "versionNonce": 0, "isDeleted": False,
                     "boundElements": [{"type": "text", "id": tid}], "updated": 1, "link": None, "locked": False})
    elements.append({"id": tid, "type": "text", "x": x + 6, "y": y + 6, "width": w - 12, "height": h - 12, "angle": 0,
                     "strokeColor": "#1e1e1e", "backgroundColor": "transparent", "fillStyle": "solid", "strokeWidth": 1,
                     "strokeStyle": "solid", "roughness": 1, "opacity": 100, "groupIds": [], "roundness": None,
                     "seed": random.randint(1, 10**9), "version": 1, "versionNonce": 0, "isDeleted": False,
                     "boundElements": None, "updated": 1, "link": None, "locked": False, "text": text, "fontSize": size,
                     "fontFamily": 1, "textAlign": "center", "verticalAlign": "middle", "containerId": rid,
                     "originalText": text, "lineHeight": 1.25, "baseline": 12})


grid = {}
for ci, (act, epics) in enumerate(ACTIVITIES):
    x = ci * (W + GAP)
    rect(x, 0, W, H, "#ffc9c9", act, 16)
    for ri, rel in enumerate(RELEASES):
        cell = [s for s in stories if s["epic"] in epics and s["increment"] == rel]
        grid[(ci, ri)] = cell
        for k, s in enumerate(cell):
            rect(x, 110 + ri * 260 + k * (H + 8), W, H, COLORS[rel], f"{s['id']} {s['title']} ({s['sp']})", 12)
for ri, rel in enumerate(RELEASES):
    y = 100 + ri * 260
    elements.append({"id": f"line{ri}", "type": "line", "x": -20, "y": y, "width": len(ACTIVITIES) * (W + GAP), "height": 0,
                     "angle": 0, "strokeColor": "#e03131", "backgroundColor": "transparent", "fillStyle": "solid",
                     "strokeWidth": 2, "strokeStyle": "dashed", "roughness": 1, "opacity": 100, "groupIds": [],
                     "roundness": None, "seed": 1, "version": 1, "versionNonce": 0, "isDeleted": False, "boundElements": None,
                     "updated": 1, "link": None, "locked": False, "points": [[0, 0], [len(ACTIVITIES) * (W + GAP), 0]],
                     "lastCommittedPoint": None, "startBinding": None, "endBinding": None, "startArrowhead": None, "endArrowhead": None})
(HERE / "Story_map.excalidraw").write_text(json.dumps(
    {"type": "excalidraw", "version": 2, "source": "qalam", "elements": elements, "appState": {"viewBackgroundColor": "#ffffff"}, "files": {}},
    ensure_ascii=False, indent=1), encoding="utf-8")

fig, ax = plt.subplots(figsize=(16, 9))
ax.set_xlim(0, len(ACTIVITIES))
ax.set_ylim(-4.1, 1)
ax.axis("off")
for ci, (act, _) in enumerate(ACTIVITIES):
    ax.add_patch(plt.Rectangle((ci + 0.03, 0.15), 0.94, 0.7, color="#ffc9c9"))
    ax.text(ci + 0.5, 0.5, act, ha="center", va="center", fontsize=10, weight="bold", wrap=True)
for ri, rel in enumerate(RELEASES):
    top = -ri * 1.35 - 0.05
    ax.axhline(top, color="#e03131", ls="--", lw=1)
    ax.text(-0.02, top - 0.08, rel, ha="right", va="top", fontsize=11, weight="bold", color="#e03131")
    for ci in range(len(ACTIVITIES)):
        for k, s in enumerate(grid[(ci, ri)]):
            y = top - 0.08 - k * 0.3
            ax.add_patch(plt.Rectangle((ci + 0.05, y - 0.25), 0.9, 0.25, color=COLORS[rel]))
            ax.text(ci + 0.5, y - 0.125, f"{s['id']} {s['title'][:28]} ({s['sp']})", ha="center", va="center", fontsize=7)
ax.set_title("Qalam: story map (активности → истории по инкрементам; MVP = И1+И2)", fontsize=13)
fig.tight_layout()
fig.savefig(HERE / "Story_map.png", dpi=130)
print("ok:", len(elements), "элементов Excalidraw")
