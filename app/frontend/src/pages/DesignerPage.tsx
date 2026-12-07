import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type DesignerDetail, type Portfolio } from "../api";
import { useAuth } from "../auth";
import { fmtDate, fmtKzt, useI18n } from "../i18n";
import { IconClose, IconPin, IconPlus, IconStar } from "../components/icons";
import { Avatar, CategoryChip, EmptyState, ErrorBox, FavButton, LevelBadge, reviewsLabel, Stars, WorkImage } from "../components/ui";
import { PackageCard, RatingBreakdown } from "../components/packages";
import { pushRecent } from "../recent";

/** Просмотр кейса: большое изображение и описание (задача → решение → результат). */
function CaseModal({ item, onClose }: { item: Portfolio; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/70 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="case-title" onClick={onClose}>
      <div className="animate-fade-up max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-surface shadow-lift sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="relative aspect-[16/10] bg-slate-100"><WorkImage url={item.image_url} title={item.title} />
          <button className="btn-icon absolute right-3 top-3 bg-surface/90" onClick={onClose} aria-label={t("common.close")}><IconClose className="h-5 w-5" /></button>
        </div>
        <div className="space-y-2 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2"><h2 id="case-title" className="text-xl font-extrabold">{item.title}</h2><CategoryChip cat={item.category} /></div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">{item.description || t("designer.noCaseText")}</p>
        </div>
      </div>
    </div>
  );
}

export default function DesignerPage() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [d, setD] = useState<DesignerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Portfolio | null>(null);
  useEffect(() => {
    api<DesignerDetail>(`/api/designers/${id}`).then((x) => { setD(x); pushRecent(x.id); }).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!d) return <div className="grid gap-6 lg:grid-cols-3"><div className="skeleton h-80" /><div className="skeleton h-80 lg:col-span-2" /></div>;
  const canOrder = !user || user.role === "customer";
  const withPackages = d.services.filter((s) => s.packages.length > 0);
  const plain = d.services.filter((s) => s.packages.length === 0);
  const since = fmtDate(d.member_since, lang);
  // Статистика только из данных платформы; «—», если данных пока нет
  const stats = [
    { label: t("stats.completed"), value: String(d.completed_orders) },
    { label: t("stats.onTime"), value: d.on_time_pct === null ? "—" : `${d.on_time_pct}%` },
    { label: t("stats.response"), value: d.response_hours === null ? "—" : d.response_hours < 1 ? t("stats.underHour") : `~${Math.round(d.response_hours)} ${t("stats.hours")}` },
    { label: t("stats.since"), value: since },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="card overflow-hidden p-0">
          <div className="relative h-24 bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400"><FavButton kind="designer" id={d.id} className="absolute right-3 top-3" /></div>
          <div className="relative -mt-10 space-y-3 px-5 pb-5">
            <Avatar name={d.name} size="lg" />
            <div>
              <h1 className="text-2xl font-extrabold">{d.name}</h1>
              <LevelBadge level={d.level} className="mt-1" />
              {d.city && <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-ink-mute"><IconPin className="h-4 w-4" />{d.city}</p>}
            </div>
            <Stars value={d.rating_avg} count={d.rating_count} />
            <div className="flex flex-wrap gap-1.5">{d.categories.map((c) => <CategoryChip key={c} cat={c} />)}</div>
            {d.min_price_kzt && <p className="rounded-xl bg-canvas px-3 py-2 text-sm text-ink-soft">{t("common.from")} <b className="font-display text-lg text-ink">{fmtKzt(d.min_price_kzt)}</b></p>}
            {canOrder && <Link to="/orders/new" className="btn-primary w-full"><IconPlus className="h-4 w-4" />{t("nav.newOrder")}</Link>}
          </div>
        </div>
        <dl className="card grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:p-5" data-testid="designer-stats">
          {stats.map((x) => (
            <div key={x.label}><dt className="text-xs text-ink-mute">{x.label}</dt><dd className="font-display text-base font-extrabold">{x.value}</dd></div>
          ))}
        </dl>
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
                <button type="button" key={p.id} onClick={() => setOpen(p)} className="group overflow-hidden rounded-xl border border-slate-200/80 bg-surface text-left transition hover:border-brand-300 hover:shadow-lift">
                  <div className="h-36 overflow-hidden"><WorkImage url={p.image_url} title={p.title} className="transition duration-300 group-hover:scale-105" /></div>
                  <span className="block space-y-1 p-2.5">
                    <span className="flex items-start justify-between gap-2 text-xs"><span className="font-semibold">{p.title}</span><CategoryChip cat={p.category} /></span>
                    {p.description && <span className="line-clamp-2 block text-xs text-ink-mute">{p.description}</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card space-y-4">
          <div>
            <h2 className="section-title">{t("designer.services")}</h2>
            {withPackages.length > 0 && <p className="muted">{t("pkg.subtitle")}</p>}
          </div>
          {withPackages.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2" data-testid="packages">
              {withPackages.map((s) => <PackageCard key={s.id} service={s} designer={d.name} designerId={d.id} />)}
            </div>
          )}
          {plain.length > 0 && <ul className="divide-y divide-slate-100">
            {plain.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="flex items-center gap-2 font-medium">{s.title} <CategoryChip cat={s.category} /></span>
                <span className="font-display text-lg font-extrabold">{fmtKzt(s.price_kzt)}</span>
              </li>
            ))}
          </ul>}
        </section>

        <section className="card">
          <h2 className="section-title mb-4">{t("designer.reviews")}</h2>
          {d.reviews.length > 0 && (
            <div className="mb-5 grid items-center gap-4 rounded-xl bg-canvas p-4 sm:grid-cols-[140px_1fr]">
              <div className="text-center sm:text-left"><p className="font-display text-4xl font-extrabold">{d.rating_avg.toFixed(1)}</p><Stars value={d.rating_avg} bare /><p className="mt-1 text-xs text-ink-mute">{reviewsLabel(d.rating_count, lang)}</p></div>
              <RatingBreakdown data={d.rating_breakdown} total={d.reviews.length} />
            </div>
          )}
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
      {open && <CaseModal item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
