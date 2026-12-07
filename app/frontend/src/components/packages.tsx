import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Order, type Package, type Service, type Tier } from "../api";
import { useAuth } from "../auth";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { IconCheck, IconClock, IconClose } from "./icons";
import { useToast } from "./toast";
import { CategoryChip, ErrorBox } from "./ui";

export const TIERS: Tier[] = ["basic", "standard", "premium"];

/** Полоски «сколько отзывов на каждую оценку». */
export function RatingBreakdown({ data, total }: { data: Record<string, number>; total: number }) {
  return (
    <ul className="space-y-1.5" aria-label="rating breakdown">
      {[5, 4, 3, 2, 1].map((n) => {
        const c = data[n] ?? 0;
        return (
          <li key={n} className="flex items-center gap-2 text-xs">
            <span className="w-8 shrink-0 font-semibold text-ink-soft">{n} ★</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <span className="block h-full rounded-full bg-sun" style={{ width: total ? `${(100 * c) / total}%` : 0 }} />
            </span>
            <span className="w-6 shrink-0 text-right text-ink-mute">{c}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Окно заказа пакета: заказчик пишет только ТЗ, цена/срок/правки фиксированы пакетом. */
function OrderPackageModal({ service, pkg, designer, onClose }: { service: Service; pkg: Package; designer: string; onClose: () => void }) {
  const { t } = useI18n();
  const nav = useNavigate();
  const toast = useToast();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const o = await api<Order>("/api/orders/direct", { method: "POST", json: { package_id: pkg.id, description: text } });
      toast(t("pkg.ordered"));
      nav(`/orders/${o.id}`);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="pkg-title" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="animate-fade-up w-full max-w-lg space-y-4 rounded-t-3xl bg-surface p-5 shadow-lift sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent-600">{t(`tier.${pkg.tier}` as Key)} · {designer}</p>
            <h2 id="pkg-title" className="text-xl font-extrabold">{service.title}</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t("common.close")}><IconClose className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3 text-center text-sm">
          <div><p className="font-display text-lg font-extrabold">{fmtKzt(pkg.price_kzt)}</p><p className="text-xs text-ink-mute">{t("pkg.price")}</p></div>
          <div><p className="font-display text-lg font-extrabold">{pkg.delivery_days}</p><p className="text-xs text-ink-mute">{t("pkg.days")}</p></div>
          <div><p className="font-display text-lg font-extrabold">{pkg.revisions}</p><p className="text-xs text-ink-mute">{t("pkg.revisions")}</p></div>
        </div>
        <ErrorBox error={error} />
        <div>
          <label className="label" htmlFor="pkg-brief">{t("pkg.brief")}</label>
          <textarea id="pkg-brief" className="input min-h-32" required minLength={10} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("pkg.briefHint")} />
        </div>
        <p className="text-xs text-ink-mute">{t("pkg.next")}</p>
        <button className="btn-primary btn-lg w-full" disabled={busy || text.trim().length < 10}>{t("pkg.continue")} · {fmtKzt(pkg.price_kzt)}</button>
      </form>
    </div>
  );
}

/** Услуга с пакетами «Базовый / Стандарт / Премиум»: вкладки, что входит, кнопка заказа. */
export function PackageCard({ service, designer, designerId }: { service: Service; designer: string; designerId: number }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const pkgs = TIERS.map((tier) => service.packages.find((p) => p.tier === tier)).filter((p): p is Package => !!p);
  const [tier, setTier] = useState<Tier>(pkgs[Math.min(1, pkgs.length - 1)]?.tier ?? "basic");
  const [ordering, setOrdering] = useState(false);
  const pkg = pkgs.find((p) => p.tier === tier) ?? pkgs[0];
  if (!pkg) return null;
  const own = user?.id === designerId;

  const order = () => {
    if (!user) { toast(t("pkg.loginFirst"), "error"); nav("/login"); return; }
    if (user.role !== "customer") { toast(t("pkg.customersOnly"), "error"); return; }
    setOrdering(true);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <h3 className="flex items-center gap-2 font-bold">{service.title} <CategoryChip cat={service.category} /></h3>
      </div>
      <div className="mt-3 grid border-b border-slate-200/80" style={{ gridTemplateColumns: `repeat(${pkgs.length}, minmax(0, 1fr))` }} role="tablist">
        {pkgs.map((p) => (
          <button key={p.tier} role="tab" aria-selected={p.tier === tier} onClick={() => setTier(p.tier)}
            className={`-mb-px border-b-2 px-2 py-2.5 text-sm font-semibold transition ${p.tier === tier ? "border-brand-500 text-brand-700" : "border-transparent text-ink-mute hover:text-ink"}`}>
            {t(`tier.${p.tier}` as Key)}
          </button>
        ))}
      </div>
      <div className="space-y-3 p-4" role="tabpanel">
        <p className="font-display text-2xl font-extrabold">{fmtKzt(pkg.price_kzt)}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><IconClock className="h-4 w-4" />{pkg.delivery_days} {t("pkg.daysShort")}</span>
          <span className="inline-flex items-center gap-1.5">↻ {pkg.revisions} {t("pkg.revisionsShort")}</span>
        </div>
        {pkg.includes && (
          <ul className="space-y-1.5 text-sm">
            {pkg.includes.split("\n").filter(Boolean).map((line) => (
              <li key={line} className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" /><span>{line}</span></li>
            ))}
          </ul>
        )}
        {!own && <button className="btn-primary w-full" onClick={order}>{t("pkg.order")} · {fmtKzt(pkg.price_kzt)}</button>}
      </div>
      {ordering && <OrderPackageModal service={service} pkg={pkg} designer={designer} onClose={() => setOrdering(false)} />}
    </div>
  );
}

type Draft = { on: boolean; price_kzt: number; delivery_days: number; revisions: number; includes: string };

/** Редактор пакетов услуги для дизайнера: до трёх уровней, цена/срок/правки/что входит. */
export function PackageEditor({ service, onSaved }: { service: Service; onSaved: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const base = service.price_kzt;
  const defaults: Record<Tier, Draft> = {
    basic: { on: true, price_kzt: base, delivery_days: 3, revisions: 1, includes: "" },
    standard: { on: true, price_kzt: Math.round((base * 1.7) / 1000) * 1000, delivery_days: 5, revisions: 2, includes: "" },
    premium: { on: true, price_kzt: Math.round((base * 2.8) / 1000) * 1000, delivery_days: 10, revisions: 4, includes: "" },
  };
  const [draft, setDraft] = useState<Record<Tier, Draft>>(() => {
    const d = { ...defaults };
    if (service.packages.length) TIERS.forEach((tier) => {
      const p = service.packages.find((x) => x.tier === tier);
      d[tier] = p ? { on: true, price_kzt: p.price_kzt, delivery_days: p.delivery_days, revisions: p.revisions, includes: p.includes } : { ...d[tier], on: false };
    });
    return d;
  });
  const [error, setError] = useState<string | null>(null);
  const set = (tier: Tier, patch: Partial<Draft>) => setDraft({ ...draft, [tier]: { ...draft[tier], ...patch } });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const body = TIERS.filter((tier) => draft[tier].on).map((tier) => {
      const { on: _on, ...rest } = draft[tier];
      return { tier, ...rest };
    });
    try {
      await api(`/api/designers/me/services/${service.id}/packages`, { method: "PUT", json: body });
      toast(t("toast.saved"));
      onSaved();
    } catch (err) { setError((err as Error).message); }
  };

  return (
    <form onSubmit={save} className="space-y-3 rounded-xl bg-canvas p-3">
      <ErrorBox error={error} />
      <div className="grid gap-3 md:grid-cols-3">
        {TIERS.map((tier) => {
          const x = draft[tier];
          return (
            <fieldset key={tier} className={`space-y-2 rounded-xl border bg-surface p-3 ${x.on ? "border-brand-200" : "border-slate-200 opacity-60"}`}>
              <legend className="sr-only">{t(`tier.${tier}` as Key)}</legend>
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={x.on} onChange={(e) => set(tier, { on: e.target.checked })} />
                {t(`tier.${tier}` as Key)}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="col-span-2 text-[11px] text-ink-mute">{t("pkg.price")}<input className="input min-h-9 px-2 py-1 text-sm" type="number" min={1} required={x.on} disabled={!x.on} value={x.price_kzt} onChange={(e) => set(tier, { price_kzt: Number(e.target.value) })} /></label>
                <label className="text-[11px] text-ink-mute">{t("pkg.days")}<input className="input min-h-9 px-2 py-1 text-sm" type="number" min={1} max={90} required={x.on} disabled={!x.on} value={x.delivery_days} onChange={(e) => set(tier, { delivery_days: Number(e.target.value) })} /></label>
                <label className="text-[11px] text-ink-mute">{t("pkg.revisions")}<input className="input min-h-9 px-2 py-1 text-sm" type="number" min={0} max={10} required={x.on} disabled={!x.on} value={x.revisions} onChange={(e) => set(tier, { revisions: Number(e.target.value) })} /></label>
              </div>
              <textarea className="input min-h-20 text-sm" maxLength={1000} disabled={!x.on} placeholder={t("pkg.includesHint")} aria-label={`${t(`tier.${tier}` as Key)}: ${t("pkg.includes")}`}
                value={x.includes} onChange={(e) => set(tier, { includes: e.target.value })} />
            </fieldset>
          );
        })}
      </div>
      <button className="btn-primary btn-sm">{t("common.save")}</button>
    </form>
  );
}
