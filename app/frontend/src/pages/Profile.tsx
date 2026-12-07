import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, type DesignerDetail } from "../api";
import { useAuth } from "../auth";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { IconArrowRight, IconClose, IconPlus } from "../components/icons";
import { useToast } from "../components/toast";
import { CATEGORIES, CategoryChip, ErrorBox, PageHeader, WorkImage } from "../components/ui";

export default function Profile() {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<DesignerDetail | null>(null);
  const [f, setF] = useState({ bio: "", city: "", categories: [] as string[] });
  const [work, setWork] = useState({ title: "", image_url: "", category: "logo" });
  const [svc, setSvc] = useState({ title: "", category: "logo", price_kzt: 20000 });
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const x = await api<DesignerDetail>(`/api/designers/${user!.id}`);
    setD(x);
    setF({ bio: x.bio, city: x.city, categories: x.categories });
  };
  useEffect(() => { load().catch((e) => setError(e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (fn: () => Promise<unknown>, ok?: string) => async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    try { await fn(); await load(); if (ok) toast(ok); } catch (err) { setError((err as Error).message); }
  };
  const toggle = (c: string) => setF({ ...f, categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] });

  if (!d) return error ? <ErrorBox error={error} /> : <div className="skeleton h-96" />;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title={t("nav.profile")}
        action={<Link to={`/designers/${d.id}`} className="btn-ghost">{d.name} <IconArrowRight className="h-4 w-4" /></Link>} />
      <ErrorBox error={error} />

      <form className="card space-y-5" onSubmit={run(() => api("/api/designers/me/profile", { method: "PUT", json: f }), t("toast.saved"))}>
        <div className="grid gap-5 sm:grid-cols-[1fr_220px]">
          <div><label className="label" htmlFor="bio">{t("profile.bio")}</label>
            <textarea id="bio" className="input" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></div>
          <div><label className="label" htmlFor="city">{t("profile.city")}</label>
            <input id="city" className="input" autoComplete="address-level2" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></div>
        </div>
        <div><span className="label">{t("profile.categories")}</span>
          <div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => (
            <button type="button" key={c} onClick={() => toggle(c)} aria-pressed={f.categories.includes(c)}
              className={`pill ${f.categories.includes(c) ? "pill-active" : ""}`}>{t(`cat.${c}` as Key)}</button>
          ))}</div></div>
        <button className="btn-primary">{t("common.save")}</button>
      </form>

      <section className="card space-y-4">
        <h2 className="section-title">{t("designer.portfolio")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {d.portfolio.map((p) => (
            <div key={p.id} className="group relative overflow-hidden rounded-xl border border-slate-200/80">
              <div className="h-28"><WorkImage url={p.image_url} title={p.title} /></div>
              <p className="truncate p-2 text-xs font-medium">{p.title}</p>
              <button aria-label={`${t("common.delete")}: ${p.title}`} onClick={run(() => api(`/api/designers/me/portfolio/${p.id}`, { method: "DELETE" }))}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-rose-600 shadow-soft transition hover:bg-rose-50 sm:opacity-0 sm:group-hover:opacity-100">
                <IconClose className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <form className="grid gap-2 rounded-xl bg-canvas p-3 sm:grid-cols-[1fr_1fr_160px_auto]" onSubmit={run(async () => {
          await api("/api/designers/me/portfolio", { method: "POST", json: { ...work, image_url: work.image_url || `placeholder:${work.category}:${Date.now() % 97}` } });
          setWork({ ...work, title: "", image_url: "" });
        })}>
          <input className="input" required aria-label={t("profile.workTitle")} placeholder={t("profile.workTitle")} value={work.title} onChange={(e) => setWork({ ...work, title: e.target.value })} />
          <input className="input" type="url" aria-label={t("profile.imageUrl")} placeholder={t("profile.imageUrl")} value={work.image_url} onChange={(e) => setWork({ ...work, image_url: e.target.value })} />
          <select className="input" aria-label={t("order.category")} value={work.category} onChange={(e) => setWork({ ...work, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}</select>
          <button className="btn-primary"><IconPlus className="h-4 w-4" />{t("profile.addWork")}</button>
        </form>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">{t("designer.services")}</h2>
        <ul className="divide-y divide-slate-100">{d.services.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="flex items-center gap-2 font-medium">{s.title} <CategoryChip cat={s.category} /></span>
            <span className="flex items-center gap-3"><b className="font-display text-lg">{fmtKzt(s.price_kzt)}</b>
              <button className="btn-ghost btn-sm text-rose-600" onClick={run(() => api(`/api/designers/me/services/${s.id}`, { method: "DELETE" }))}>{t("common.delete")}</button></span>
          </li>
        ))}</ul>
        <form className="grid gap-2 rounded-xl bg-canvas p-3 sm:grid-cols-[1fr_160px_140px_auto]" onSubmit={run(async () => {
          await api("/api/designers/me/services", { method: "POST", json: { ...svc, price_kzt: Number(svc.price_kzt) } });
          setSvc({ ...svc, title: "" });
        })}>
          <input className="input" required aria-label={t("profile.serviceTitle")} placeholder={t("profile.serviceTitle")} value={svc.title} onChange={(e) => setSvc({ ...svc, title: e.target.value })} />
          <select className="input" aria-label={t("order.category")} value={svc.category} onChange={(e) => setSvc({ ...svc, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}</select>
          <input className="input" type="number" min={1} required inputMode="numeric" aria-label={t("profile.price")} value={svc.price_kzt} onChange={(e) => setSvc({ ...svc, price_kzt: Number(e.target.value) })} />
          <button className="btn-primary"><IconPlus className="h-4 w-4" />{t("profile.addService")}</button>
        </form>
      </section>
    </div>
  );
}
