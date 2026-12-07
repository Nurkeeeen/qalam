import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Order } from "../api";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { IconBriefcase, IconChat, IconClock, IconPlus } from "../components/icons";
import { CATEGORIES, CategoryChip, EmptyState, ErrorBox, PageHeader, SkeletonRows, StatusBadge } from "../components/ui";

/** Дней до срока: подсказка «горит / есть время» помогает дизайнеру быстро выбрать заказ. */
function daysLeft(deadline: string) {
  return Math.ceil((new Date(deadline).getTime() - Date.now()) / 864e5);
}

export function OrderRow({ o }: { o: Order }) {
  const { t } = useI18n();
  const d = daysLeft(o.deadline);
  return (
    <Link to={`/orders/${o.id}`} className="card card-hover group block">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} /><CategoryChip cat={o.category} /></div>
          <h3 className="text-lg font-bold leading-snug group-hover:text-brand-700">{o.title}</h3>
          <p className="line-clamp-2 text-sm text-ink-soft">{o.description}</p>
        </div>
        <div className="text-right">
          <div className="font-display text-xl font-extrabold">{fmtKzt(o.budget_kzt)}</div>
          <div className="text-xs text-ink-mute">{t("common.budget")}</div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-xs text-ink-mute">
        <span className={`inline-flex items-center gap-1 ${d <= 3 && o.status === "open" ? "font-semibold text-rose-600" : ""}`}><IconClock className="h-4 w-4" />{t("common.deadline")}: {o.deadline}</span>
        <span className="inline-flex items-center gap-1"><IconChat className="h-4 w-4" />{t("common.responses")}: {o.responses_count}</span>
        <span className="inline-flex items-center gap-1"><IconBriefcase className="h-4 w-4" />{o.customer_name}</span>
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
    setOrders(null);
    api<Order[]>(`/api/orders?${qs}`).then(setOrders).catch((e) => setError(e.message));
  }, [category, budgetMin]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("nav.orders")} subtitle={t("orders.subtitle")}
        action={<Link to="/orders/new" className="btn-primary"><IconPlus className="h-4 w-4" />{t("nav.newOrder")}</Link>} />
      <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [scrollbar-width:none]">
          <button onClick={() => setCategory("")} className={`pill shrink-0 ${!category ? "pill-active" : ""}`}>{t("filter.all")}</button>
          {CATEGORIES.map((c) => (
            <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={`pill shrink-0 ${category === c ? "pill-active" : ""}`}>{t(`cat.${c}` as Key)}</button>
          ))}
        </div>
        <input className="input" type="number" min={0} step={5000} inputMode="numeric" aria-label={t("filter.budgetMin")} placeholder={t("filter.budgetMin")} value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} />
      </div>
      <ErrorBox error={error} />
      {orders === null ? <SkeletonRows /> : orders.length === 0 ? (
        <EmptyState icon={<IconBriefcase className="h-6 w-6" />} title={t("common.noResults")}
          action={<Link to="/orders/new" className="btn-primary">{t("nav.newOrder")}</Link>} />
      ) : (
        <div className="space-y-3">{orders.map((o) => <OrderRow key={o.id} o={o} />)}</div>
      )}
    </div>
  );
}
