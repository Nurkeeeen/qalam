import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, type DesignerDetail } from "../api";
import { useAuth } from "../auth";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { CATEGORIES, ErrorBox, WorkImage } from "../components/ui";

export default function Profile() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [d, setD] = useState<DesignerDetail | null>(null);
  const [f, setF] = useState({ bio: "", city: "", categories: [] as string[] });
  const [work, setWork] = useState({ title: "", image_url: "", category: "logo" });
  const [svc, setSvc] = useState({ title: "", category: "logo", price_kzt: 20000 });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = async () => {
    const x = await api<DesignerDetail>(`/api/designers/${user!.id}`);
    setD(x);
    setF({ bio: x.bio, city: x.city, categories: x.categories });
  };
  useEffect(() => { load().catch((e) => setError(e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (fn: () => Promise<unknown>) => async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    try { await fn(); await load(); } catch (err) { setError((err as Error).message); }
  };
  const toggle = (c: string) => setF({ ...f, categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] });

  if (!d) return error ? <ErrorBox error={error} /> : <p>{t("common.loading")}</p>;
  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-3xl font-bold">{t("nav.profile")}</h1>
        <Link to={`/designers/${d.id}`} className="text-sm text-brand-600">↗ {d.name}</Link>
      </div>
      <ErrorBox error={error} />
      <form className="card space-y-4" onSubmit={run(async () => { await api("/api/designers/me/profile", { method: "PUT", json: f }); setSaved(true); })}>
        <div><label className="label" htmlFor="bio">{t("profile.bio")}</label>
          <textarea id="bio" className="input" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></div>
        <div><label className="label" htmlFor="city">{t("profile.city")}</label>
          <input id="city" className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></div>
        <div><span className="label">{t("profile.categories")}</span>
          <div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => (
            <button type="button" key={c} onClick={() => toggle(c)} aria-pressed={f.categories.includes(c)}
              className={`rounded-full border px-3 py-1 text-sm ${f.categories.includes(c) ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-300"}`}>{t(`cat.${c}` as Key)}</button>
          ))}</div></div>
        <div className="flex items-center gap-3"><button className="btn-primary">{t("common.save")}</button>{saved && <span className="text-sm text-emerald-600">✓</span>}</div>
      </form>

      <section className="card space-y-4">
        <h2 className="text-xl font-semibold">{t("designer.portfolio")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {d.portfolio.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-lg border">
              <div className="h-24"><WorkImage url={p.image_url} title={p.title} /></div>
              <div className="flex items-center justify-between p-2 text-xs">{p.title}
                <button className="text-rose-600" onClick={run(() => api(`/api/designers/me/portfolio/${p.id}`, { method: "DELETE" }))}>{t("common.delete")}</button></div>
            </div>
          ))}
        </div>
        <form className="grid gap-2 sm:grid-cols-4" onSubmit={run(async () => {
          await api("/api/designers/me/portfolio", { method: "POST", json: { ...work, image_url: work.image_url || `placeholder:${work.category}:${Date.now() % 97}` } });
          setWork({ ...work, title: "", image_url: "" });
        })}>
          <input className="input" required placeholder={t("profile.workTitle")} value={work.title} onChange={(e) => setWork({ ...work, title: e.target.value })} />
          <input className="input" type="url" placeholder={t("profile.imageUrl")} value={work.image_url} onChange={(e) => setWork({ ...work, image_url: e.target.value })} />
          <select className="input" value={work.category} onChange={(e) => setWork({ ...work, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}</select>
          <button className="btn-primary">{t("profile.addWork")}</button>
        </form>
      </section>

      <section className="card space-y-4">
        <h2 className="text-xl font-semibold">{t("designer.services")}</h2>
        <ul className="divide-y">{d.services.map((s) => (
          <li key={s.id} className="flex items-center justify-between py-2 text-sm">{s.title}
            <span className="flex items-center gap-3"><b>{fmtKzt(s.price_kzt)}</b>
              <button className="text-rose-600" onClick={run(() => api(`/api/designers/me/services/${s.id}`, { method: "DELETE" }))}>{t("common.delete")}</button></span></li>
        ))}</ul>
        <form className="grid gap-2 sm:grid-cols-4" onSubmit={run(async () => {
          await api("/api/designers/me/services", { method: "POST", json: { ...svc, price_kzt: Number(svc.price_kzt) } });
          setSvc({ ...svc, title: "" });
        })}>
          <input className="input" required placeholder={t("profile.serviceTitle")} value={svc.title} onChange={(e) => setSvc({ ...svc, title: e.target.value })} />
          <select className="input" value={svc.category} onChange={(e) => setSvc({ ...svc, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}</select>
          <input className="input" type="number" min={1} required aria-label={t("profile.price")} value={svc.price_kzt} onChange={(e) => setSvc({ ...svc, price_kzt: Number(e.target.value) })} />
          <button className="btn-primary">{t("profile.addService")}</button>
        </form>
      </section>
    </div>
  );
}
