"""Финансовая модель Qalam (ЛЗ 3 — TCO/ROI, ЛЗ 8 — бюджет и юнит-экономика).

Все входные значения берутся из docs/wiki/Сквозные_данные.md. [И] — источник, [Д] — допущение.
Запуск: python scripts/fin_model.py <папка_вывода>
"""
from __future__ import annotations

import sys
from dataclasses import dataclass, field, replace
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

MONTHS = 36

# ---------- Входные данные ----------
DEV_SALARY = 400_000          # [Д] по hh.kz (см. сквозные данные)
PM_SALARY = 500_000           # [Д]
PAYROLL_LOAD = 0.15           # [Д] [ПРОВЕРИТЬ]
VPS_Y1 = 7_300                # [И] PS.kz Basic-2
VPS_Y23 = 14_450              # [И] PS.kz Basic-3
DOMAIN_YEAR = 9_590           # [И] PS.kz .KZ
BACKUP_MONTH = 2_000          # [Д]
MARKETING_MONTH = 150_000     # [Д] с запуска
MODERATION_MONTH = 62_500     # [Д] 0,25 ставки модератора × 250 000
LEGAL_ONCE = 300_000          # [Д] [ПРОВЕРИТЬ] оферта, политика ПДн
SUPPORT_FTE = 0.25            # [Д] доля разработчика на поддержку после запуска
DEV_MONTHS = 4                # [Д] разработка до запуска
DEV_TEAM_FTE = 2.0            # 2 разработчика
PM_FTE = 0.5
LAUNCH_MONTH = DEV_MONTHS + 1


@dataclass
class Demand:
    avg_check: tuple = (35_000, 35_000, 38_000)      # [Д]
    orders_eoy: tuple = (120, 300, 600)               # [Д] заказов/мес к концу года
    designers_eoy: tuple = (200, 600, 1_200)          # [Д]
    pro_share: tuple = (0.03, 0.05, 0.07)             # [Д]
    promo_share: tuple = (0.05, 0.10, 0.12)           # [Д]
    commission: float = 0.10
    pro_price: int = 3_000
    promo_price: int = 2_000


@dataclass
class Scenario:
    name: str
    cost_mult: float = 1.0
    effect_mult: float = 1.0
    open_source: bool = True
    demand: Demand = field(default_factory=Demand)


def _ramp(month: int, eoy: tuple) -> float:
    """Линейный рост внутри года от значения конца прошлого года к значению конца текущего."""
    y = (month - 1) // 12
    m_in_y = (month - 1) % 12 + 1
    start = 0 if y == 0 else eoy[y - 1]
    if y == 0:
        if month < LAUNCH_MONTH:
            return 0.0
        k = (month - LAUNCH_MONTH + 1) / (12 - LAUNCH_MONTH + 1)
        return eoy[0] * k
    return start + (eoy[y] - start) * m_in_y / 12


def monthly(s: Scenario) -> pd.DataFrame:
    rows = []
    d = s.demand
    for m in range(1, MONTHS + 1):
        y = (m - 1) // 12
        launched = m >= LAUNCH_MONTH
        dev = (DEV_TEAM_FTE * DEV_SALARY + PM_FTE * PM_SALARY) * (1 + PAYROLL_LOAD) if m <= DEV_MONTHS else 0
        support = SUPPORT_FTE * DEV_SALARY * (1 + PAYROLL_LOAD) if launched else 0
        infra = ((VPS_Y1 if y == 0 else VPS_Y23) + BACKUP_MONTH) if m >= DEV_MONTHS else 0
        infra += DOMAIN_YEAR if (m - 1) % 12 == 0 else 0
        licenses = 0
        if not s.open_source:
            # [Д] вариант на проприетарном стеке: управляемая БД/лицензии/платный мониторинг [ПРОВЕРИТЬ]
            licenses = 60_000 if launched else 0
            infra *= 2.2  # [Д] Windows/managed-сервисы дороже
        marketing = MARKETING_MONTH if launched else 0
        moderation = MODERATION_MONTH if launched else 0
        legal = LEGAL_ONCE if m == DEV_MONTHS else 0
        cost = (dev + support + infra + licenses + marketing + moderation + legal) * s.cost_mult

        orders = _ramp(m, d.orders_eoy) * s.effect_mult
        designers = _ramp(m, d.designers_eoy) * s.effect_mult
        gmv = orders * d.avg_check[y]
        rev = gmv * d.commission + designers * d.pro_share[y] * d.pro_price + orders * d.promo_share[y] * d.promo_price
        rows.append(dict(month=m, year=y + 1, dev=dev * s.cost_mult, support=support * s.cost_mult, infra=infra * s.cost_mult,
                         licenses=licenses * s.cost_mult, marketing=marketing * s.cost_mult, moderation=moderation * s.cost_mult,
                         legal=legal * s.cost_mult, cost=cost, orders=orders, designers=designers, gmv=gmv, revenue=rev))
    df = pd.DataFrame(rows)
    df["net"] = df.revenue - df.cost
    df["cum_net"] = df.net.cumsum()
    return df


def summary(df: pd.DataFrame, rate: float = 0.18) -> dict:
    tco = df.cost.sum()
    rev = df.revenue.sum()
    payback = next((int(r.month) for r in df.itertuples() if r.cum_net >= 0), None)
    monthly_rate = (1 + rate) ** (1 / 12) - 1
    npv = float(np.sum(df.net / (1 + monthly_rate) ** df.month))
    return {
        "TCO_3y": round(tco),
        "Выручка_3y": round(rev),
        "Прибыль_3y": round(rev - tco),
        "ROI_%": round((rev - tco) / tco * 100, 1),
        "Окупаемость_мес": payback if payback else "> 36",
        "NPV_18%": round(npv),
    }


SCENARIOS = [
    Scenario("База (open source)"),
    Scenario("Затраты +30%", cost_mult=1.3),
    Scenario("Эффект 50%", effect_mult=0.5),
    Scenario("Затраты +30% и эффект 50%", cost_mult=1.3, effect_mult=0.5),
    Scenario("Проприетарный стек", open_source=False),
]


def run(out: Path) -> pd.DataFrame:
    out.mkdir(parents=True, exist_ok=True)
    base = monthly(SCENARIOS[0])
    base.round(0).to_csv(out / "Модель_помесячно.csv", index=False, encoding="utf-8-sig")

    summ = pd.DataFrame([{"Сценарий": s.name, **summary(monthly(s))} for s in SCENARIOS])
    summ.to_csv(out / "Сценарии.csv", index=False, encoding="utf-8-sig")

    by_year = base.groupby("year")[["dev", "support", "infra", "licenses", "marketing", "moderation", "legal", "cost", "revenue", "net"]].sum().round(0)
    by_year.to_csv(out / "TCO_по_годам.csv", encoding="utf-8-sig")

    fig, ax = plt.subplots(figsize=(10, 5))
    for s in SCENARIOS:
        df = monthly(s)
        ax.plot(df.month, df.cum_net / 1e6, label=s.name, lw=2 if s is SCENARIOS[0] else 1.2)
    ax.axhline(0, color="black", lw=0.8)
    ax.axvline(LAUNCH_MONTH, color="grey", ls="--", lw=0.8)
    ax.text(LAUNCH_MONTH + 0.3, ax.get_ylim()[1] * 0.9, "запуск", color="grey")
    ax.set_xlabel("Месяц")
    ax.set_ylabel("Накопленный денежный поток, млн ₸")
    ax.set_title("Qalam: накопленный денежный поток по сценариям (36 мес.)")
    ax.legend(fontsize=8)
    ax.grid(alpha=0.3)
    fig.tight_layout()
    fig.savefig(out / "Денежный_поток.png", dpi=150)
    plt.close(fig)
    return summ


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    print(run(out).to_string(index=False))
    print(pd.read_csv(out / "TCO_по_годам.csv").to_string(index=False))
