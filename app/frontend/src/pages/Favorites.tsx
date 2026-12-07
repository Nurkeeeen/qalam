import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type DesignerCard, type Order } from "../api";
import { useFavorites } from "../favorites";
import { useI18n } from "../i18n";
import { IconHeart } from "../components/icons";
import { DesignerTile, EmptyState, PageHeader, SkeletonGrid } from "../components/ui";
import { OrderRow } from "./Orders";

export default function Favorites() {
  const { t } = useI18n();
  const { items } = useFavorites();
  const [tab, setTab] = useState<"designer" | "order">("designer");
  const [designers, setDesigners] = useState<DesignerCard[] | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);

  const designerIds = items.filter((f) => f.kind === "designer").map((f) => f.target_id);
  const orderIds = items.filter((f) => f.kind === "order").map((f) => f.target_id);
  const dKey = designerIds.join(","), oKey = orderIds.join(",");

  useEffect(() => {
    api<DesignerCard[]>("/api/designers").then((all) => setDesigners(all.filter((d) => designerIds.includes(d.id)))).catch(() => setDesigners([]));
  }, [dKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    Promise.all(orderIds.map((id) => api<Order>(`/api/orders/${id}`).catch(() => null)))
      .then((xs) => setOrders(xs.filter((x): x is Order => x !== null)));
  }, [oKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabs = [
    { k: "designer" as const, label: t("fav.designers"), n: designerIds.length },
    { k: "order" as const, label: t("fav.orders"), n: orderIds.length },
  ];
  const empty = <EmptyState icon={<IconHeart className="h-6 w-6" />} title={t("fav.empty")} text={t("fav.emptyText")}
    action={<Link to={tab === "designer" ? "/designers" : "/orders"} className="btn-primary">{tab === "designer" ? t("nav.designers") : t("nav.orders")}</Link>} />;

  return (
    <div className="space-y-6">
      <PageHeader title={t("nav.favorites")} subtitle={t("fav.subtitle")} />
      <div className="flex gap-2" role="tablist">
        {tabs.map((x) => (
          <button key={x.k} role="tab" aria-selected={tab === x.k} onClick={() => setTab(x.k)} className={`pill ${tab === x.k ? "pill-active" : ""}`}>
            {x.label} <span className={`rounded-full px-1.5 text-xs ${tab === x.k ? "bg-white/25" : "bg-slate-100"}`}>{x.n}</span>
          </button>
        ))}
      </div>
      {tab === "designer" ? (
        designers === null ? <SkeletonGrid count={3} /> : designers.length === 0 ? empty : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{designers.map((d) => <DesignerTile key={d.id} d={d} />)}</div>
        )
      ) : (
        orders === null ? <SkeletonGrid count={2} /> : orders.length === 0 ? empty : (
          <div className="space-y-3">{orders.map((o) => <OrderRow key={o.id} o={o} />)}</div>
        )
      )}
    </div>
  );
}
