import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, type DesignerCard } from "../api";
import { useI18n, type Key } from "../i18n";
import { CATEGORIES, DesignerTile, ErrorBox } from "../components/ui";

export default function Catalog() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<DesignerCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qs = new URLSearchParams();
    for (const k of ["q", "category", "price_max", "rating_min", "sort"]) {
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

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("nav.designers")}</h1>
      <div className="card grid gap-3 md:grid-cols-5">
        <input className="input md:col-span-2" placeholder={t("filter.search")} aria-label={t("filter.search")}
          defaultValue={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} />
        <select className="input" aria-label={t("filter.category")} value={params.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
          <option value="">{t("filter.category")}: {t("filter.all")}</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}
        </select>
        <input className="input" type="number" min={0} step={5000} placeholder={t("filter.priceMax")} aria-label={t("filter.priceMax")}
          defaultValue={params.get("price_max") ?? ""} onChange={(e) => set("price_max", e.target.value)} />
        <div className="flex gap-2">
          <select className="input" aria-label={t("filter.ratingMin")} value={params.get("rating_min") ?? ""} onChange={(e) => set("rating_min", e.target.value)}>
            <option value="">★ {t("filter.all")}</option>
            {[3, 4, 4.5].map((r) => <option key={r} value={r}>★ {r}+</option>)}
          </select>
          <select className="input" aria-label={t("filter.sort")} value={params.get("sort") ?? "rating"} onChange={(e) => set("sort", e.target.value)}>
            <option value="rating">{t("filter.byRating")}</option>
            <option value="price">{t("filter.byPrice")}</option>
          </select>
        </div>
      </div>
      <ErrorBox error={error} />
      {items === null ? <p>{t("common.loading")}</p> : items.length === 0 ? <p className="text-slate-500">{t("common.noResults")}</p> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="designer-grid">
          {items.map((d) => <DesignerTile key={d.id} d={d} />)}
        </div>
      )}
    </div>
  );
}
