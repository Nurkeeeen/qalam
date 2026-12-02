"""ЛЗ-08: бюджет на 12 месяцев, юнит-экономика, точка безубыточности, 3 варианта хостинга на 3 года.

Использует ту же модель, что ЛЗ 3 (scripts/fin_model.py) — цифры согласованы.
Запуск: python budget.py
"""
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parents[1] / "scripts"))
import fin_model as fm  # noqa: E402

CUSTOMERS_PER_ORDER = 1 / 1.5  # [Д] активный заказчик делает 1,5 заказа в месяц

# ---------- 1. Бюджет на 12 месяцев ----------
m = fm.monthly(fm.SCENARIOS[0]).head(12).copy()
m["customers"] = m.orders * CUSTOMERS_PER_ORDER
m["users"] = m.designers + m.customers
m["cost_per_user"] = (m.cost / m.users).where(m.users > 0)
cols = ["month", "dev", "support", "infra", "marketing", "moderation", "legal", "cost", "orders", "users", "revenue", "net", "cost_per_user"]
budget = m[cols].round(0)
budget.to_csv(HERE / "Бюджет_12_мес.csv", index=False, encoding="utf-8-sig")

# ---------- 2. Юнит-экономика и безубыточность (режим эксплуатации, год 1 после запуска) ----------
d = fm.Demand()
opex = (fm.SUPPORT_FTE * fm.DEV_SALARY * (1 + fm.PAYROLL_LOAD) + fm.VPS_Y1 + fm.BACKUP_MONTH
        + fm.MARKETING_MONTH + fm.MODERATION_MONTH)  # постоянные расходы в месяц после запуска
rev_per_order = d.avg_check[0] * d.commission + d.promo_share[0] * d.promo_price
designers_per_order = d.designers_eoy[0] / d.orders_eoy[0]
rev_per_order_total = rev_per_order + designers_per_order * d.pro_share[0] * d.pro_price
be_orders = opex / rev_per_order_total
be_users = be_orders * (designers_per_order + CUSTOMERS_PER_ORDER)
unit = {
    "Постоянные расходы в месяц после запуска, ₸": round(opex),
    "Выручка на 1 заказ (комиссия + продвижение + доля Pro), ₸": round(rev_per_order_total),
    "Точка безубыточности, заказов/мес": round(be_orders),
    "Точка безубыточности, активных пользователей": round(be_users),
    "Стоимость на пользователя в мес. 12 (полные затраты), ₸": round(float(m.cost_per_user.iloc[-1])),
    "Инфраструктура на пользователя в мес. 12, ₸": round(float(m.infra.iloc[-1] / m.users.iloc[-1]), 1),
}
pd.Series(unit).to_csv(HERE / "Юнит_экономика.csv", header=["значение"], encoding="utf-8-sig")

# ---------- 3. Хостинг на 3 года ----------
ADMIN_VM = 20_000      # [Д] 0,05 ставки на администрирование ВМ/VPS
ADMIN_OWN = 40_000     # [Д] 0,1 ставки на своё железо
hosting = []
for y in (1, 2, 3):
    big = y > 1
    hosting.append({
        "год": y,
        # [И] Yandex Cloud KZ: 2×100% vCPU + 2 ГБ = 15 884 ₸/мес (только вычисления); год 2–3 — вдвое больше ресурсов;
        # диск + публичный IP = 3 000 ₸/мес [Д] [ПРОВЕРИТЬ по калькулятору]
        "Публичное облако (Yandex Cloud KZ)": 12 * ((15_884 * (2 if big else 1)) + 3_000 + ADMIN_VM),
        # [Д] [ПРОВЕРИТЬ] мини-сервер 600 000 ₸ в год 1 + колокация 25 000 ₸/мес
        "Своя инфраструктура (сервер + колокация)": (600_000 if y == 1 else 0) + 12 * (25_000 + ADMIN_OWN),
        # [И] PS.kz Basic-2 → Basic-3; бэкап 2 000 ₸/мес [Д]
        "Открытый стек на VPS (PS.kz)": 12 * ((fm.VPS_Y23 if big else fm.VPS_Y1) + fm.BACKUP_MONTH + ADMIN_VM),
    })
host = pd.DataFrame(hosting).set_index("год")
host.loc["Итого 3 года"] = host.sum()
host.to_csv(HERE / "Хостинг_3_года.csv", encoding="utf-8-sig")

fig, ax = plt.subplots(figsize=(9, 4.5))
host.drop("Итого 3 года").T.plot(kind="barh", stacked=True, ax=ax, color=["#d5ebe8", "#1f8a7e", "#135f57"])
ax.set_xlabel("₸ за 3 года (по годам)")
ax.set_title("Стоимость размещения за 3 года")
for i, total in enumerate(host.loc["Итого 3 года"]):
    ax.text(total, i, f" {total/1e6:.2f} млн ₸", va="center")
ax.set_xlim(0, host.loc["Итого 3 года"].max() * 1.25)
fig.tight_layout()
fig.savefig(HERE / "Хостинг_3_года.png", dpi=150)

fig, ax = plt.subplots(figsize=(10, 4.5))
ax.bar(m.month, m.cost / 1e3, color="#f2b544", label="Затраты")
ax.plot(m.month, m.revenue / 1e3, color="#1f8a7e", lw=2.5, marker="o", label="Выручка")
ax.axhline(opex / 1e3, ls="--", color="grey", label="Постоянные расходы после запуска")
ax.set_xlabel("Месяц")
ax.set_ylabel("тыс. ₸")
ax.set_title("Бюджет на 12 месяцев: затраты и выручка")
ax.legend()
ax.grid(alpha=0.3)
fig.tight_layout()
fig.savefig(HERE / "Бюджет_12_мес.png", dpi=150)

if __name__ == "__main__":
    pd.set_option("display.width", 200)
    print(budget.to_string(index=False))
    print(pd.Series(unit).to_string())
    print(host.to_string())
    print("Проверка суммы бюджета:", round(budget.cost.sum()), "=", round(sum(budget[c].sum() for c in ["dev", "support", "infra", "marketing", "moderation", "legal"])))
