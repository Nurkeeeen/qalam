import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, type DesignerCard } from "../api";
import { useI18n, type Key } from "../i18n";
import { IconSearch } from "../components/icons";
import { CATEGORIES, DesignerTile, EmptyState, ErrorBox, PageHeader, SkeletonGrid } from "../components/ui";

const KEYS = ["q", "category", "city", "price_max", "rating_min", "sort"];

export default function Catalog() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<DesignerCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [cities, setCities] = useState<string[]>([]);

  useEffect(() => { api<string[]>("/api/designers/cities").then(setCities).catch(() => {}); }, []);

  useEffect(() => {
    const qs = new URLSearchParams();
    for (const k of KEYS) {
      const v = params.get(k);
      if (v) qs.set(k, v);
    }
    setItems(null);
    api<DesignerCard[]>(`/api/designers?${qs}`).then(setItems).catch((e) => setError(e.message));
  }, [params]);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    setParams(p, { replace: true });
  };
  const active = KEYS.filter((k) => k !== "sort" && params.get(k)).length;
  const reset = () => setParams(new URLSearchParams(), { replace: true });

  return (
    <div className="space-y-6">
      <PageHeader title={t("nav.designers")} subtitle={t("catalog.subtitle")} />

      {/* Категории — быстрый выбор одним касанием */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <button onClick={() => set("category", "")} className={`pill shrink-0 ${!params.get("category") ? "pill-active" : ""}`}>{t("filter.all")}</button>
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => set("category", c)} aria-pressed={params.get("category") === c}
            className={`pill shrink-0 ${params.get("category") === c ? "pill-active" : ""}`}>{t(`cat.${c}` as Key)}</button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-3">
          <button className="btn-ghost w-full lg:hidden" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
            {t("catalog.filters")}{active > 0 && <span className="rounded-full bg-brand-500 px-2 text-xs text-white">{active}</span>}
          </button>
          <div className={`card space-y-4 lg:sticky lg:top-24 ${showFilters ? "block" : "hidden lg:block"}`}>
            <div>
              <label className="label" htmlFor="f-q">{t("filter.search")}</label>
              <div className="relative">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" />
                <input id="f-q" className="input pl-9" placeholder={t("home.searchPlaceholder")} defaultValue={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="f-cat">{t("filter.category")}</label>
              <select id="f-cat" className="input" aria-label={t("filter.category")} value={params.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
                <option value="">{t("filter.all")}</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="f-city">{t("filter.city")}</label>
              <select id="f-city" className="input" value={params.get("city") ?? ""} onChange={(e) => set("city", e.target.value)}>
                <option value="">{t("filter.allCities")}</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="f-price">{t("filter.priceMax")}</label>
              <input id="f-price" className="input" type="number" min={0} step={5000} inputMode="numeric" placeholder="50 000" defaultValue={params.get("price_max") ?? ""} onChange={(e) => set("price_max", e.target.value)} />
            </div>
            <div>
              <span className="label">{t("filter.ratingMin")}</span>
              <div className="flex flex-wrap gap-2">
                {["", "3", "4", "4.5"].map((r) => (
                  <button key={r} type="button" onClick={() => set("rating_min", r)} aria-pressed={(params.get("rating_min") ?? "") === r}
                    className={`pill min-h-8 py-1 text-xs ${(params.get("rating_min") ?? "") === r ? "pill-active" : ""}`}>{r ? `★ ${r}+` : t("filter.all")}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="f-sort">{t("filter.sort")}</label>
              <select id="f-sort" className="input" value={params.get("sort") ?? "rating"} onChange={(e) => set("sort", e.target.value)}>
                <option value="rating">{t("filter.byRating")}</option>
                <option value="price">{t("filter.byPrice")}</option>
              </select>
            </div>
            {active > 0 && <button className="btn-soft w-full" onClick={reset}>{t("catalog.reset")}</button>}
          </div>
        </aside>

        <section className="space-y-4">
          <ErrorBox error={error} />
          {items !== null && <p className="muted" aria-live="polite">{t("catalog.found")}: <b className="text-ink">{items.length}</b></p>}
          {items === null ? <SkeletonGrid count={6} /> : items.length === 0 ? (
            <EmptyState icon={<IconSearch className="h-6 w-6" />} title={t("common.noResults")}
              action={active > 0 ? <button className="btn-primary" onClick={reset}>{t("catalog.reset")}</button> : undefined} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" data-testid="designer-grid">
              {items.map((d) => <DesignerTile key={d.id} d={d} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
