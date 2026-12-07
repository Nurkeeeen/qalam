import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, type DesignerDetail } from "../api";
import { useAuth } from "../auth";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { IconArrowRight, IconClose, IconImage, IconPlus, IconUpload } from "../components/icons";
import { PackageEditor } from "../components/packages";
import { useToast } from "../components/toast";
import { CATEGORIES, CategoryChip, ErrorBox, PageHeader, WorkImage } from "../components/ui";

export default function Profile() {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<DesignerDetail | null>(null);
  const [f, setF] = useState({ bio: "", city: "", categories: [] as string[] });
  const [work, setWork] = useState({ title: "", description: "", category: "logo" });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [svc, setSvc] = useState({ title: "", category: "logo", price_kzt: 20000 });
  const [editing, setEditing] = useState<number | null>(null);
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
  const pick = (f: File | null) => {
    if (preview) URL.revokeObjectURL(preview);
    if (f && f.size > 5 * 1024 * 1024) { setError(t("upload.tooBig")); f = null; }
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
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
              <p className="truncate px-2 pt-2 text-xs font-medium">{p.title}</p>
              <p className="line-clamp-2 px-2 pb-2 text-[11px] text-ink-mute">{p.description || "—"}</p>
              <button aria-label={`${t("common.delete")}: ${p.title}`} onClick={run(() => api(`/api/designers/me/portfolio/${p.id}`, { method: "DELETE" }))}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-surface/95 text-rose-600 shadow-soft transition hover:bg-rose-50 dark:hover:bg-rose-400/15 sm:opacity-0 sm:group-hover:opacity-100">
                <IconClose className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <form className="grid gap-4 rounded-xl bg-canvas p-4 sm:grid-cols-[220px_1fr]" onSubmit={run(async () => {
          if (!file) throw new Error(t("upload.chooseFile"));
          const fd = new FormData();
          fd.append("file", file);
          fd.append("title", work.title);
          fd.append("category", work.category);
          fd.append("description", work.description);
          await api("/api/designers/me/portfolio/upload", { method: "POST", body: fd });
          setWork({ ...work, title: "", description: "" });
          pick(null);
        }, t("upload.done"))}>
          <label className={`relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed text-center text-sm transition ${preview ? "border-transparent" : "border-slate-300 hover:border-brand-400 hover:bg-brand-50/50"}`}>
            {preview ? <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <>
              <IconImage className="h-8 w-8 text-brand-500" />
              <span className="font-semibold text-ink">{t("upload.pick")}</span>
              <span className="text-xs text-ink-mute">{t("upload.rules")}</span>
            </>}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={t("upload.pick")}
              onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          </label>
          <div className="space-y-2">
            <div className="grid gap-2 sm:grid-cols-[1fr_170px]">
              <input className="input" required maxLength={160} aria-label={t("profile.workTitle")} placeholder={t("profile.workTitle")} value={work.title} onChange={(e) => setWork({ ...work, title: e.target.value })} />
              <select className="input" aria-label={t("order.category")} value={work.category} onChange={(e) => setWork({ ...work, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}</select>
            </div>
            <textarea className="input min-h-24" maxLength={2000} aria-label={t("upload.description")} placeholder={t("upload.descriptionHint")}
              value={work.description} onChange={(e) => setWork({ ...work, description: e.target.value })} />
            <button className="btn-primary w-full sm:w-auto" disabled={!file}><IconUpload className="h-4 w-4" />{t("profile.addWork")}</button>
          </div>
        </form>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">{t("designer.services")}</h2>
        <ul className="divide-y divide-slate-100">{d.services.map((s) => (
          <li key={s.id} className="space-y-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium">{s.title} <CategoryChip cat={s.category} />
                {s.packages.length > 0 && <span className="text-xs text-ink-mute">{t("pkg.count")}: {s.packages.length}</span>}</span>
              <span className="flex items-center gap-3"><b className="font-display text-lg">{fmtKzt(s.price_kzt)}</b>
                <button className="btn-ghost btn-sm" aria-expanded={editing === s.id} onClick={() => setEditing(editing === s.id ? null : s.id)}>{t("pkg.edit")}</button>
                <button className="btn-ghost btn-sm text-rose-600" onClick={run(() => api(`/api/designers/me/services/${s.id}`, { method: "DELETE" }))}>{t("common.delete")}</button></span>
            </div>
            {editing === s.id && <PackageEditor service={s} onSaved={() => { setEditing(null); load().catch((e) => setError(e.message)); }} />}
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
