import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Order } from "../api";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { IconBriefcase } from "../components/icons";
import { EmptyState, ErrorBox, PageHeader, SkeletonRows } from "../components/ui";
import { OrderRow } from "./Orders";

export default function MyOrders() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<Order[]>("/api/orders/mine").then(setOrders).catch((e) => setError(e.message)); }, []);
  const cta = user?.role === "designer"
    ? <Link to="/orders" className="btn-primary">{t("nav.orders")}</Link>
    : <Link to="/orders/new" className="btn-primary">{t("nav.newOrder")}</Link>;
  return (
    <div className="space-y-6">
      <PageHeader title={t("nav.myOrders")} action={orders && orders.length > 0 ? cta : undefined} />
      <ErrorBox error={error} />
      {orders === null ? <SkeletonRows /> : orders.length === 0 ? (
        <EmptyState icon={<IconBriefcase className="h-6 w-6" />} title={t("common.empty")} action={cta} />
      ) : (
        <div className="space-y-3">{orders.map((o) => <OrderRow key={o.id} o={o} />)}</div>
      )}
    </div>
  );
}
