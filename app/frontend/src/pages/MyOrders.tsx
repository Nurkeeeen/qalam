import { useEffect, useState } from "react";
import { api, type Order } from "../api";
import { useI18n } from "../i18n";
import { ErrorBox } from "../components/ui";
import { OrderRow } from "./Orders";

export default function MyOrders() {
  const { t } = useI18n();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<Order[]>("/api/orders/mine").then(setOrders).catch((e) => setError(e.message)); }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{t("nav.myOrders")}</h1>
      <ErrorBox error={error} />
      {orders === null ? <p>{t("common.loading")}</p> : orders.length === 0 ? <p className="text-slate-500">{t("common.noResults")}</p> :
        orders.map((o) => <OrderRow key={o.id} o={o} />)}
    </div>
  );
}
