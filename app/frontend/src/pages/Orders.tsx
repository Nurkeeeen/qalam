import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Order } from "../api";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { CATEGORIES, CategoryChip, ErrorBox, StatusBadge } from "../components/ui";

export function OrderRow({ o }: { o: Order }) {
  const { t } = useI18n();
  return (
    <Link to={`/orders/${o.id}`} className="card block transition hover:border-brand-500">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{o.title}</h3>
        <span className="text-lg font-bold">{fmtKzt(o.budget_kzt)}</span>
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{o.description}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <StatusBadge status={o.status} />
        <CategoryChip cat={o.category} />
        <span>{t("common.deadline")}: {o.deadline}</span>
        <span>{t("common.responses")}: {o.responses_count}</span>
        <span>{o.customer_name}</span>
      </div>
    </Link>
  );
}

export default function Orders() {
  const { t } = useI18n();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [category, setCategory] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    if (budgetMin) qs.set("budget_min", budgetMin);
    api<Order[]>(`/api/orders?${qs}`).then(setOrders).catch((e) => setError(e.message));
  }, [category, budgetMin]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold">{t("nav.orders")}</h1>
        <Link to="/orders/new" className="btn-primary">{t("nav.newOrder")}</Link>
      </div>
      <div className="card grid gap-3 sm:grid-cols-2">
        <select className="input" aria-label={t("filter.category")} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">{t("filter.category")}: {t("filter.all")}</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}
        </select>
        <input className="input" type="number" min={0} step={5000} placeholder={t("filter.budgetMin")} value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} />
      </div>
      <ErrorBox error={error} />
      {orders === null ? <p>{t("common.loading")}</p> : orders.length === 0 ? <p className="text-slate-500">{t("common.noResults")}</p> : (
        <div className="space-y-3">{orders.map((o) => <OrderRow key={o.id} o={o} />)}</div>
      )}
    </div>
  );
}
