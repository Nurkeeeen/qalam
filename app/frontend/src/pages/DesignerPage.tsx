import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type DesignerDetail } from "../api";
import { useAuth } from "../auth";
import { fmtKzt, useI18n } from "../i18n";
import { IconPin, IconPlus, IconStar } from "../components/icons";
import { Avatar, CategoryChip, EmptyState, ErrorBox, Stars, WorkImage } from "../components/ui";

export default function DesignerPage() {
  const { id } = useParams();
  const { t } = useI18n();
  const { user } = useAuth();
  const [d, setD] = useState<DesignerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<DesignerDetail>(`/api/designers/${id}`).then(setD).catch((e) => setError(e.message)); }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!d) return <div className="grid gap-6 lg:grid-cols-3"><div className="skeleton h-80" /><div className="skeleton h-80 lg:col-span-2" /></div>;
  const canOrder = !user || user.role === "customer";
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="card overflow-hidden p-0">
          <div className="h-24 bg-gradient-to-br from-brand-400 to-brand-600" />
          <div className="-mt-10 space-y-3 px-5 pb-5">
            <Avatar name={d.name} size="lg" />
            <div>
              <h1 className="text-2xl font-extrabold">{d.name}</h1>
              {d.city && <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-ink-mute"><IconPin className="h-4 w-4" />{d.city}</p>}
            </div>
            <Stars value={d.rating_avg} count={d.rating_count} />
            <div className="flex flex-wrap gap-1.5">{d.categories.map((c) => <CategoryChip key={c} cat={c} />)}</div>
            {d.min_price_kzt && <p className="rounded-xl bg-canvas px-3 py-2 text-sm text-ink-soft">{t("common.from")} <b className="font-display text-lg text-ink">{fmtKzt(d.min_price_kzt)}</b></p>}
            {canOrder && <Link to="/orders/new" className="btn-primary w-full"><IconPlus className="h-4 w-4" />{t("nav.newOrder")}</Link>}
          </div>
        </div>
        <div className="card">
          <h2 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-ink-mute">{t("designer.about")}</h2>
          <p className="text-sm leading-relaxed text-ink-soft">{d.bio || "—"}</p>
        </div>
      </aside>

      <div className="space-y-6">
        <section className="card">
          <h2 className="section-title mb-4">{t("designer.portfolio")}</h2>
          {d.portfolio.length === 0 ? <p className="muted">{t("common.empty")}</p> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {d.portfolio.map((p) => (
                <figure key={p.id} className="group overflow-hidden rounded-xl border border-slate-200/80">
                  <div className="h-36 overflow-hidden"><WorkImage url={p.image_url} title={p.title} className="transition duration-300 group-hover:scale-105" /></div>
                  <figcaption className="flex items-center justify-between gap-2 p-2.5 text-xs"><span className="font-medium">{p.title}</span><CategoryChip cat={p.category} /></figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="section-title mb-2">{t("designer.services")}</h2>
          <ul className="divide-y divide-slate-100">
            {d.services.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="flex items-center gap-2 font-medium">{s.title} <CategoryChip cat={s.category} /></span>
                <span className="font-display text-lg font-extrabold">{fmtKzt(s.price_kzt)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 className="section-title mb-4">{t("designer.reviews")}</h2>
          {d.reviews.length === 0 ? (
            <EmptyState icon={<IconStar className="h-6 w-6" />} title={t("designer.noReviews")} />
          ) : (
            <ul className="space-y-3">
              {d.reviews.map((r) => (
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
      </div>
    </div>
  );
}
