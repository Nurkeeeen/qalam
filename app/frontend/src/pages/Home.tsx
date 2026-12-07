import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type DesignerCard, type Order } from "../api";
import { useI18n, type Key } from "../i18n";
import { IconArrowRight, IconBriefcase, IconChat, IconSearch, IconShield, IconStar, IconWallet } from "../components/icons";
import { CATEGORIES, CAT_STYLE, DesignerTile, SkeletonGrid, WorkImage } from "../components/ui";

export default function Home() {
  const { t } = useI18n();
  const nav = useNavigate();
  const [designers, setDesigners] = useState<DesignerCard[] | null>(null);
  const [openOrders, setOpenOrders] = useState<number | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    api<DesignerCard[]>("/api/designers").then(setDesigners).catch(() => setDesigners([]));
    api<Order[]>("/api/orders").then((o) => setOpenOrders(o.length)).catch(() => setOpenOrders(null));
  }, []);

  const search = (e: FormEvent) => {
    e.preventDefault();
    nav(q.trim() ? `/designers?q=${encodeURIComponent(q.trim())}` : "/designers");
  };

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Первый экран */}
      <section className="relative -mx-4 overflow-hidden rounded-none bg-gradient-to-br from-brand-50 via-white to-sun-50 px-4 py-10 sm:mx-0 sm:rounded-[2rem] sm:px-10 sm:py-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-soft">
              <span className="h-2 w-2 rounded-full bg-brand-500" /> {t("home.badge")}
            </span>
            <h1 className="text-[2.1rem] font-extrabold leading-[1.1] sm:text-5xl">{t("home.title")}</h1>
            <p className="max-w-xl text-lg text-ink-soft">{t("home.subtitle")}</p>
            <form onSubmit={search} className="flex max-w-xl gap-2 rounded-2xl bg-white p-2 shadow-lift ring-1 ring-slate-200/70" role="search">
              <label htmlFor="hero-q" className="sr-only">{t("filter.search")}</label>
              <div className="flex flex-1 items-center gap-2 pl-2">
                <IconSearch className="h-5 w-5 shrink-0 text-ink-mute" />
                <input id="hero-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("home.searchPlaceholder")}
                  className="h-11 w-full bg-transparent text-[15px] outline-none placeholder:text-slate-400" />
              </div>
              <button className="btn-primary px-5">{t("home.search")}</button>
            </form>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-mute">{t("home.popular")}</span>
              {(["logo", "social", "menu", "packaging"] as const).map((c) => (
                <Link key={c} to={`/designers?category=${c}`} className="pill min-h-8 py-1 text-xs">{t(`cat.${c}` as Key)}</Link>
              ))}
            </div>
          </div>
          <div className="relative hidden sm:block" aria-hidden>
            <div className="grid grid-cols-3 gap-3">
              {["placeholder:branding:3", "placeholder:social:8", "placeholder:menu:5", "placeholder:packaging:2", "placeholder:logo:9", "placeholder:illustration:4"].map((u, i) => (
                <div key={u} className={`h-32 overflow-hidden rounded-2xl shadow-soft ${i % 3 === 1 ? "translate-y-6" : ""}`}><WorkImage url={u} /></div>
              ))}
            </div>
            <div className="absolute -bottom-4 left-4 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-lift">
              <IconStar className="h-6 w-6 text-sun" />
              <div className="text-sm"><b className="font-display">{t("home.trust1")}</b><div className="text-xs text-ink-mute">{t("home.trust1d")}</div></div>
            </div>
          </div>
        </div>
        {/* Реальные цифры из API, без выдумок */}
        <dl className="mt-10 grid max-w-2xl grid-cols-3 gap-4 border-t border-slate-200/70 pt-6">
          <div><dt className="sr-only">{t("home.statDesigners")}</dt><dd className="font-display text-2xl font-extrabold sm:text-3xl">{designers?.length ?? "—"}</dd><p className="text-xs text-ink-mute sm:text-sm">{t("home.statDesigners")}</p></div>
          <div><dt className="sr-only">{t("home.statOrders")}</dt><dd className="font-display text-2xl font-extrabold sm:text-3xl">{openOrders ?? "—"}</dd><p className="text-xs text-ink-mute sm:text-sm">{t("home.statOrders")}</p></div>
          <div><dt className="sr-only">{t("home.statKzt")}</dt><dd className="font-display text-2xl font-extrabold sm:text-3xl">₸</dd><p className="text-xs text-ink-mute sm:text-sm">{t("home.statKzt")}</p></div>
        </dl>
      </section>

      {/* Категории */}
      <section className="space-y-5">
        <h2 className="section-title">{t("home.categories")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {CATEGORIES.map((c) => (
            <Link key={c} to={`/designers?category=${c}`} className="card-hover group flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-center shadow-soft">
              <span className={`flex h-14 w-14 items-center justify-center rounded-2xl font-display text-2xl font-extrabold transition group-hover:scale-105 ${CAT_STYLE[c].tint}`}>{CAT_STYLE[c].icon}</span>
              <span className="text-sm font-semibold group-hover:text-brand-700">{t(`cat.${c}` as Key)}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Как это работает */}
      <section className="space-y-6">
        <h2 className="section-title">{t("home.how")}</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {([["home.step1", IconBriefcase], ["home.step2", IconChat], ["home.step3", IconWallet]] as const).map(([k, Icon], i) => (
            <li key={k} className="card relative overflow-hidden">
              <span className="absolute -right-2 -top-4 font-display text-8xl font-extrabold text-slate-100">{i + 1}</span>
              <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500 text-white"><Icon className="h-5 w-5" /></span>
              <p className="relative mt-4 font-semibold leading-snug">{t(k as Key)}</p>
            </li>
          ))}
        </ol>
        <div className="grid gap-3 sm:grid-cols-3">
          {([["home.trust1", "home.trust1d", IconStar], ["home.trust2", "home.trust2d", IconShield], ["home.trust3", "home.trust3d", IconChat]] as const).map(([h, d, Icon]) => (
            <div key={h} className="flex gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-slate-200/70">
              <Icon className="h-6 w-6 shrink-0 text-brand-600" />
              <div><p className="text-sm font-semibold">{t(h as Key)}</p><p className="text-xs text-ink-mute">{t(d as Key)}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* Дизайнеры */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="section-title">{t("nav.designers")}</h2>
          <Link to="/designers" className="link inline-flex items-center gap-1 text-sm">{t("home.seeAll")} <IconArrowRight className="h-4 w-4" /></Link>
        </div>
        {designers === null ? <SkeletonGrid count={4} /> : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{designers.slice(0, 4).map((d) => <DesignerTile key={d.id} d={d} />)}</div>
        )}
      </section>

      {/* Для дизайнеров */}
      <section className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-10 text-white sm:px-12">
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-brand-500/30 blur-2xl" aria-hidden />
        <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl space-y-2">
            <h2 className="text-2xl font-extrabold text-white sm:text-3xl">{t("home.forDesignersTitle")}</h2>
            <p className="text-slate-300">{t("home.forDesignersText")}</p>
          </div>
          <Link to="/register" className="btn btn-lg bg-white text-ink hover:bg-brand-50">{t("home.forDesignersCta")} <IconArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}
