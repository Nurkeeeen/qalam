import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { DesignerCard as Card } from "../api";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { IconPin, IconStar } from "./icons";

export const CATEGORIES = ["branding", "logo", "social", "menu", "packaging", "web", "illustration"] as const;

// Цвета и значки категорий — единые для заглушек, плиток и чипов
export const CAT_STYLE: Record<string, { grad: string; icon: string; tint: string }> = {
  branding: { grad: "from-amber-200 via-orange-100 to-rose-200", icon: "◆", tint: "bg-amber-50 text-amber-700" },
  logo: { grad: "from-teal-200 via-emerald-100 to-cyan-100", icon: "Q", tint: "bg-teal-50 text-teal-700" },
  social: { grad: "from-fuchsia-200 via-pink-100 to-sky-200", icon: "▣", tint: "bg-fuchsia-50 text-fuchsia-700" },
  menu: { grad: "from-orange-200 via-amber-100 to-yellow-100", icon: "☰", tint: "bg-orange-50 text-orange-700" },
  packaging: { grad: "from-lime-200 via-green-100 to-teal-100", icon: "▢", tint: "bg-lime-50 text-lime-700" },
  web: { grad: "from-indigo-200 via-blue-100 to-cyan-100", icon: "⌘", tint: "bg-indigo-50 text-indigo-700" },
  illustration: { grad: "from-pink-200 via-rose-100 to-amber-100", icon: "✎", tint: "bg-pink-50 text-pink-700" },
};

/** Картинка работы: внешний URL или цветная заглушка для демо-данных («placeholder:категория:n»). */
export function WorkImage({ url, title, className = "" }: { url: string | null; title?: string; className?: string }) {
  if (url && !url.startsWith("placeholder:")) {
    return <img src={url} alt={title ?? ""} className={`h-full w-full object-cover ${className}`} loading="lazy" />;
  }
  const [, cat = "branding", n = "1"] = (url ?? "placeholder:branding:1").split(":");
  const s = CAT_STYLE[cat] ?? CAT_STYLE.branding;
  const rot = (Number(n) * 37) % 360;
  return (
    <div role="img" aria-label={title} className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br ${s.grad} ${className}`}>
      <div className="absolute h-28 w-28 rounded-[2rem] border-[5px] border-white/50" style={{ transform: `rotate(${rot}deg)` }} />
      <div className="absolute -bottom-6 -right-6 h-20 w-20 rounded-full bg-white/30" />
      <span className="relative font-display text-4xl font-extrabold text-white drop-shadow-sm">{s.icon}</span>
    </div>
  );
}

const AVATAR_BG = ["bg-brand-500", "bg-amber-500", "bg-indigo-500", "bg-rose-500", "bg-sky-500", "bg-emerald-600", "bg-fuchsia-500"];

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const sz = { sm: "h-8 w-8 text-sm", md: "h-11 w-11 text-base", lg: "h-20 w-20 text-3xl" }[size];
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-white ring-4 ring-white ${AVATAR_BG[hash % AVATAR_BG.length]} ${sz}`}>
      {name.trim()[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  const { lang } = useI18n();
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-1.5 text-sm" aria-label={`${value ? value.toFixed(1) : "—"} / 5`}>
      <span className="flex">
        {[1, 2, 3, 4, 5].map((n) => <IconStar key={n} className={`h-4 w-4 ${n <= full ? "text-sun" : "text-slate-200"}`} />)}
      </span>
      <span className="font-semibold text-ink">{value ? value.toFixed(1) : "—"}</span>
      {count !== undefined && <span className="text-ink-mute">· {reviewsLabel(count, lang)}</span>}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const color: Record<string, string> = {
    open: "bg-sky-50 text-sky-700 ring-sky-200",
    awaiting_payment: "bg-amber-50 text-amber-800 ring-amber-200",
    in_progress: "bg-brand-50 text-brand-700 ring-brand-200",
    review: "bg-violet-50 text-violet-700 ring-violet-200",
    completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${color[status] ?? ""}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {t(`status.${status}` as Key)}
    </span>
  );
}

export function CategoryChip({ cat }: { cat: string }) {
  const { t } = useI18n();
  const s = CAT_STYLE[cat];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${s?.tint ?? "bg-brand-50 text-brand-700"}`}>{t(`cat.${cat}` as Key)}</span>;
}

/** «1 отзыв / 3 отзыва / 5 отзывов»; в казахском существительное после числа не меняется. */
export function reviewsLabel(n: number, lang: string) {
  if (lang === "kk") return `${n} пікір`;
  const m10 = n % 10, m100 = n % 100;
  const w = m10 === 1 && m100 !== 11 ? "отзыв" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "отзыва" : "отзывов";
  return `${n} ${w}`;
}

export function DesignerTile({ d }: { d: Card }) {
  const { t, lang } = useI18n();
  return (
    <Link to={`/designers/${d.id}`} className="card-hover group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      <div className="relative h-40">
        <WorkImage url={d.cover_url} title={d.name} className="transition duration-300 group-hover:scale-[1.03]" />
        {d.rating_count > 0 && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-xs font-bold shadow-soft">
            <IconStar className="h-3.5 w-3.5 text-sun" /> {d.rating_avg.toFixed(1)}
          </span>
        )}
      </div>
      <div className="relative z-10 -mt-6 flex flex-1 flex-col gap-2 px-4 pb-4">
        <Avatar name={d.name} />
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold group-hover:text-brand-700">{d.name}</h3>
          {d.city && <span className="inline-flex items-center gap-0.5 text-xs text-ink-mute"><IconPin className="h-3.5 w-3.5" />{d.city}</span>}
        </div>
        <div className="flex flex-wrap gap-1">{d.categories.map((c) => <CategoryChip key={c} cat={c} />)}</div>
        <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-3">
          <span className="text-xs text-ink-mute">{d.rating_count ? reviewsLabel(d.rating_count, lang) : t("designer.noReviews")}</span>
          <span className="text-base font-bold text-ink">{d.min_price_kzt ? <><span className="text-xs font-medium text-ink-mute">{t("common.from")} </span>{fmtKzt(d.min_price_kzt)}</> : "—"}</span>
        </div>
      </div>
    </Link>
  );
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <div role="alert" className="animate-fade-up rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-mute">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">{icon}</div>}
      <p className="font-display text-lg font-bold">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-ink-mute">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="skeleton h-40 rounded-none" />
          <div className="space-y-2 p-4"><div className="skeleton h-4 w-2/3" /><div className="skeleton h-3 w-1/2" /><div className="skeleton h-3 w-1/3" /></div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card space-y-3"><div className="skeleton h-5 w-1/2" /><div className="skeleton h-3 w-full" /><div className="skeleton h-3 w-1/3" /></div>
      ))}
    </div>
  );
}
