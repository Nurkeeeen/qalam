import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, type CustomerProfile } from "../api";
import { useI18n } from "../i18n";
import { IconBriefcase, IconCheck, IconStar } from "../components/icons";
import { Avatar, EmptyState, ErrorBox, Stars } from "../components/ui";
import { OrderRow } from "./Orders";

/** Публичный профиль заказчика: история заказов и оценки от дизайнеров — помогает решить, откликаться ли. */
export default function CustomerPage() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const [c, setC] = useState<CustomerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<CustomerProfile>(`/api/customers/${id}`).then(setC).catch((e) => setError(e.message)); }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!c) return <div className="grid gap-6 lg:grid-cols-3"><div className="skeleton h-64" /><div className="skeleton h-64 lg:col-span-2" /></div>;
  const since = new Date(c.member_since).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long", year: "numeric" });
  const stats = [
    { label: t("customer.ordersTotal"), value: c.orders_total, Icon: IconBriefcase },
    { label: t("customer.ordersCompleted"), value: c.orders_completed, Icon: IconCheck },
    { label: t("customer.rating"), value: c.rating_count ? c.rating_avg.toFixed(1) : "—", Icon: IconStar },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="card overflow-hidden p-0">
          <div className="h-20 bg-gradient-to-br from-orange-400 via-rose-400 to-violet-600" />
          <div className="-mt-10 space-y-3 px-5 pb-5">
            <Avatar name={c.name} size="lg" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">{t("customer.role")}</p>
              <h1 className="text-2xl font-extrabold">{c.name}</h1>
              <p className="text-sm text-ink-mute">{t("customer.since")} {since}</p>
            </div>
            <Stars value={c.rating_avg} count={c.rating_count} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {stats.map(({ label, value, Icon }) => (
            <div key={label} className="card p-3 text-center sm:p-3">
              <Icon className="mx-auto h-5 w-5 text-brand-600" />
              <p className="mt-1 font-display text-xl font-extrabold">{value}</p>
              <p className="text-[11px] leading-tight text-ink-mute">{label}</p>
            </div>
          ))}
        </div>
      </aside>

      <div className="space-y-6">
        <section className="card">
          <h2 className="section-title mb-4">{t("customer.reviews")}</h2>
          {c.reviews.length === 0 ? <EmptyState icon={<IconStar className="h-6 w-6" />} title={t("customer.noReviews")} /> : (
            <ul className="space-y-3">
              {c.reviews.map((r) => (
                <li key={r.id} className="rounded-xl bg-canvas p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold"><Avatar name={r.author_name} size="sm" />{r.author_name}</span>
                    <Stars value={r.rating} />
                  </div>
                  {r.text && <p className="mt-2 text-sm text-ink-soft">{r.text}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-3">
          <h2 className="section-title">{t("customer.openOrders")}</h2>
          {c.open_orders.length === 0 ? <p className="muted">{t("common.empty")}</p> : c.open_orders.map((o) => <OrderRow key={o.id} o={o} />)}
        </section>
      </div>
    </div>
  );
}
