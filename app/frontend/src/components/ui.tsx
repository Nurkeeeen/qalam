import { Link } from "react-router-dom";
import type { DesignerCard as Card } from "../api";
import { fmtKzt, useI18n, type Key } from "../i18n";

const CAT_STYLE: Record<string, [string, string]> = {
  branding: ["from-amber-200 to-rose-200", "◆"],
  logo: ["from-teal-200 to-emerald-100", "Q"],
  social: ["from-fuchsia-200 to-sky-200", "▣"],
  menu: ["from-orange-200 to-yellow-100", "☰"],
  packaging: ["from-lime-200 to-teal-100", "▢"],
  web: ["from-indigo-200 to-cyan-100", "⌘"],
  illustration: ["from-pink-200 to-amber-100", "✎"],
};

/** Картинка работы: внешний URL или цветная заглушка для демо-данных («placeholder:категория:n»). */
export function WorkImage({ url, title, className = "" }: { url: string | null; title?: string; className?: string }) {
  if (url && !url.startsWith("placeholder:")) {
    return <img src={url} alt={title ?? ""} className={`h-full w-full object-cover ${className}`} loading="lazy" />;
  }
  const [, cat = "branding", n = "1"] = (url ?? "placeholder:branding:1").split(":");
  const [grad, icon] = CAT_STYLE[cat] ?? CAT_STYLE.branding;
  const rot = (Number(n) * 37) % 360;
  return (
    <div className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br ${grad} ${className}`} aria-label={title}>
      <div className="absolute h-24 w-24 rounded-3xl border-4 border-white/60" style={{ transform: `rotate(${rot}deg)` }} />
      <span className="relative text-4xl font-bold text-white/90 drop-shadow">{icon}</span>
    </div>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span className="text-sun">{"★".repeat(Math.round(value))}<span className="text-slate-300">{"★".repeat(5 - Math.round(value))}</span></span>
      <span className="text-slate-600">{value ? value.toFixed(1) : "—"}</span>
      {count !== undefined && <span className="text-slate-400">· {count} {t("common.reviews")}</span>}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const color: Record<string, string> = {
    open: "bg-sky-100 text-sky-800",
    awaiting_payment: "bg-amber-100 text-amber-800",
    in_progress: "bg-brand-100 text-brand-700",
    review: "bg-violet-100 text-violet-800",
    completed: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-slate-200 text-slate-600",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${color[status] ?? ""}`}>{t(`status.${status}` as Key)}</span>;
}

export function CategoryChip({ cat }: { cat: string }) {
  const { t } = useI18n();
  return <span className="chip">{t(`cat.${cat}` as Key)}</span>;
}

export function DesignerTile({ d }: { d: Card }) {
  const { t } = useI18n();
  return (
    <Link to={`/designers/${d.id}`} className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="h-36"><WorkImage url={d.cover_url} title={d.name} /></div>
      <div className="space-y-2 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-semibold group-hover:text-brand-600">{d.name}</h3>
          <span className="text-xs text-slate-500">{d.city}</span>
        </div>
        <Stars value={d.rating_avg} count={d.rating_count} />
        <div className="flex flex-wrap gap-1">{d.categories.map((c) => <CategoryChip key={c} cat={c} />)}</div>
        <p className="text-sm text-slate-700">{d.min_price_kzt ? `${t("common.from")} ${fmtKzt(d.min_price_kzt)}` : "—"}</p>
      </div>
    </Link>
  );
}

export const CATEGORIES = ["branding", "logo", "social", "menu", "packaging", "web", "illustration"] as const;

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>;
}
