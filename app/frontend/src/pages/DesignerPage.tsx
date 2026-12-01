import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, type DesignerDetail } from "../api";
import { fmtKzt, useI18n } from "../i18n";
import { CategoryChip, ErrorBox, Stars, WorkImage } from "../components/ui";

export default function DesignerPage() {
  const { id } = useParams();
  const { t } = useI18n();
  const [d, setD] = useState<DesignerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<DesignerDetail>(`/api/designers/${id}`).then(setD).catch((e) => setError(e.message)); }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!d) return <p>{t("common.loading")}</p>;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <aside className="card space-y-3 lg:sticky lg:top-24 lg:self-start">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-500 text-3xl font-bold text-white">{d.name[0]}</div>
        <h1 className="text-2xl font-bold">{d.name}</h1>
        <p className="text-sm text-slate-500">{d.city}</p>
        <Stars value={d.rating_avg} count={d.rating_count} />
        <div className="flex flex-wrap gap-1">{d.categories.map((c) => <CategoryChip key={c} cat={c} />)}</div>
        <div>
          <h2 className="mb-1 text-sm font-semibold text-slate-500">{t("designer.about")}</h2>
          <p className="text-sm">{d.bio || "—"}</p>
        </div>
      </aside>
      <div className="space-y-6 lg:col-span-2">
        <section className="card">
          <h2 className="mb-3 text-xl font-semibold">{t("designer.portfolio")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {d.portfolio.map((p) => (
              <figure key={p.id} className="overflow-hidden rounded-lg border border-slate-200">
                <div className="h-32"><WorkImage url={p.image_url} title={p.title} /></div>
                <figcaption className="p-2 text-xs text-slate-600">{p.title}</figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 text-xl font-semibold">{t("designer.services")}</h2>
          <ul className="divide-y">
            {d.services.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span>{s.title} <CategoryChip cat={s.category} /></span>
                <span className="font-semibold">{fmtKzt(s.price_kzt)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="mb-3 text-xl font-semibold">{t("designer.reviews")}</h2>
          {d.reviews.length === 0 ? <p className="text-sm text-slate-500">{t("designer.noReviews")}</p> : (
            <ul className="space-y-3">
              {d.reviews.map((r) => (
                <li key={r.id} className="rounded-lg bg-slate-50 p-3">
                  <div className="flex justify-between text-sm"><b>{r.author_name}</b><Stars value={r.rating} /></div>
                  <p className="mt-1 text-sm">{r.text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
