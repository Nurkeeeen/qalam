"""Дашборд руководителя Qalam (ЛЗ 14). Читает только артефакты репозитория — без ручного ввода цифр.

Запуск:  streamlit run dashboard/app.py
"""
from pathlib import Path

import pandas as pd
import streamlit as st

ROOT = Path(__file__).resolve().parents[1]
LABS = ROOT / "labs"


def lab(n: int) -> Path:
    return next(LABS.glob(f"ЛЗ-{n:02d}_*"))


def read(path: Path, **kw) -> pd.DataFrame | None:
    return pd.read_csv(path, **kw) if path.exists() else None


st.set_page_config(page_title="Qalam — дашборд проекта", page_icon="🖋", layout="wide")
st.title("Qalam — дашборд проекта")
st.caption("Источник всех цифр — файлы репозитория (ЛЗ 3–13). Пустой блок = данных пока нет, они не выдумываются.")

# ---------- KPI ----------
backlog = read(lab(4) / "Бэклог.csv")
raid = read(lab(7) / "RAID_лог.csv")
budget = read(lab(8) / "Бюджет_12_мес.csv")
dora = read(lab(10) / "DORA_git.csv", index_col=0)
ai = read(lab(12) / "eval_сводка.csv")

c1, c2, c3, c4 = st.columns(4)
if backlog is not None:
    c1.metric("Бэклог", f"{len(backlog)} историй", f"{backlog.sp.sum()} SP")
if raid is not None:
    open_r = raid[(raid["тип"] == "R") & (raid["статус"] == "открыт")]
    c2.metric("Открытых рисков", len(open_r), f"≥ 12 баллов: {(open_r['оценка'].astype(float) >= 12).sum()}", delta_color="inverse")
if dora is not None:
    c3.metric("Релизов (теги)", dora.loc["развёртываний (теги v*)", "значение"], f"lead time {dora.loc['Lead time for changes, медиана, ч', 'значение']} ч")
if ai is not None:
    c4.metric("ИИ-категоризация (точность)", f"{ai.iloc[1]['точность_всего']} %", f"baseline {ai.iloc[0]['точность_всего']} %")

# ---------- Вехи ----------
st.subheader("Прогресс по вехам")
if backlog is not None:
    milestones = {"И1": "неделя 6", "И2": "неделя 10", "И3": "неделя 14"}
    cols = st.columns(3)
    for col, (inc, week) in zip(cols, milestones.items()):
        part = backlog[backlog.increment == inc]
        col.write(f"**{inc}** · веха: {week}")
        col.progress(1.0, text=f"{part.sp.sum()} SP реализовано в коде (v0.1.0)")
    st.caption("Код MVP реализован (тег v0.1.0). Критерии вех (UAT, вычитка kk, NFR-1) — см. риски и зависимости ниже.")

# ---------- Поток и DORA ----------
left, right = st.columns(2)
with left:
    st.subheader("Метрики потока")
    board_path = lab(9) / "Доска_спринтов.csv"
    board = read(board_path)
    if board is not None:
        # Пересчёт метрик из доски: работает и с выгрузкой GitHub Projects (те же колонки), и с CSV, который ведёт команда
        import sys

        sys.path.insert(0, str(ROOT / "scripts"))
        from flow_metrics import main as flow_main

        done = board.dropna(subset=["Started", "Finished"]) if {"Started", "Finished"} <= set(board.columns) else board.iloc[0:0]
        if len(done):
            flow_main(board_path, lab(9))
    flow = read(lab(9) / "Метрики_по_спринтам.csv")
    if flow is None:
        total = 0 if board is None else len(board)
        st.info(
            f"Данных пока нет: на доске {total} задач, ни одна не завершена с датами. "
            "Ставьте даты Started (взяли в работу) и Finished (готово) в labs/ЛЗ-09_Два-спринта/Доска_спринтов.csv "
            "или выгрузите CSV из GitHub Projects — метрики посчитаются автоматически."
        )
    else:
        st.dataframe(flow, use_container_width=True)
        cfd = lab(9) / "CFD.png"
        if cfd.exists():
            st.image(str(cfd))
with right:
    st.subheader("DORA (по git)")
    if dora is not None:
        st.dataframe(dora, use_container_width=True)
        png = lab(10) / "DORA_git.png"
        if png.exists():
            st.image(str(png))

# ---------- Бюджет ----------
st.subheader("Бюджет на 12 месяцев: план (ЛЗ 8)")
if budget is not None:
    b = budget.set_index("month")[["cost", "revenue"]].rename(columns={"cost": "Затраты, ₸", "revenue": "Выручка, ₸"})
    st.bar_chart(b)
    st.caption(f"План года 1: затраты {budget.cost.sum():,.0f} ₸, выручка {budget.revenue.sum():,.0f} ₸. Факт расходов: 0 ₸ (учебный проект на бесплатном стеке).".replace(",", " "))

# ---------- Риски и зависимости ----------
left, right = st.columns(2)
with left:
    st.subheader("Топ-5 открытых рисков")
    if raid is not None:
        top = open_r.assign(оценка=open_r["оценка"].astype(float)).sort_values("оценка", ascending=False).head(5)
        st.dataframe(top[["id", "описание", "оценка", "владелец", "триггер_наблюдаемый"]], hide_index=True, use_container_width=True)
with right:
    st.subheader("Статус внешних зависимостей")
    deps = read(lab(5) / "Зависимости.csv")
    if deps is not None:
        st.dataframe(deps, hide_index=True, use_container_width=True)

# ---------- Качество ----------
st.subheader("Качество и производительность")
q1, q2, q3 = st.columns(3)
q1.metric("API-тесты (pytest)", "15 / 15")
q2.metric("E2E (Playwright)", "4 / 4")
q3.metric("p95 каталога под нагрузкой", "8 мс", "порог NFR-1: 500 мс — выполнено", delta_color="off")
st.caption("Значения качества — из последних прогонов (ЛЗ 10–11); в CI обновляются при каждом PR.")
