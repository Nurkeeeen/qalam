import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type DesignerCard } from "../api";
import { useI18n, type Key } from "../i18n";
import { CATEGORIES, DesignerTile, WorkImage } from "../components/ui";

export default function Home() {
  const { t } = useI18n();
  const [top, setTop] = useState<DesignerCard[]>([]);
  useEffect(() => { api<DesignerCard[]>("/api/designers").then((d) => setTop(d.slice(0, 4))).catch(() => {}); }, []);

  return (
    <div className="space-y-14">
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div className="space-y-5">
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">{t("home.title")}</h1>
          <p className="text-lg text-slate-600">{t("home.subtitle")}</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/designers" className="btn-primary px-6 py-3 text-base">{t("home.findDesigner")}</Link>
            <Link to="/orders/new" className="btn-ghost px-6 py-3 text-base">{t("home.postOrder")}</Link>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {["placeholder:branding:3", "placeholder:social:8", "placeholder:menu:5", "placeholder:packaging:2", "placeholder:logo:9", "placeholder:illustration:4"].map((u, i) => (
            <div key={u} className={`h-28 overflow-hidden rounded-2xl ${i % 2 ? "translate-y-4" : ""}`}><WorkImage url={u} /></div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-semibold">{t("home.categories")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {CATEGORIES.map((c) => (
            <Link key={c} to={`/designers?category=${c}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white text-center text-sm font-medium hover:border-brand-500">
              <div className="h-16"><WorkImage url={`placeholder:${c}:1`} /></div>
              <div className="p-2">{t(`cat.${c}` as Key)}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="mb-6 text-2xl font-semibold">{t("home.how")}</h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {(["home.step1", "home.step2", "home.step3"] as Key[]).map((k, i) => (
            <li key={k} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 font-bold text-white">{i + 1}</span>
              <span className="pt-1.5">{t(k)}</span>
            </li>
          ))}
        </ol>
      </section>

      {top.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-2xl font-semibold">{t("nav.designers")}</h2>
            <Link to="/designers" className="text-sm text-brand-600 hover:underline">→</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{top.map((d) => <DesignerTile key={d.id} d={d} />)}</div>
        </section>
      )}
    </div>
  );
}
