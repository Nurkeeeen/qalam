import { useEffect, useState } from "react";
import { api, type User } from "../api";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { ErrorBox } from "../components/ui";

interface Stats { users: number; orders_by_status: Record<string, number>; demo_gmv_kzt: number; demo_commission_kzt: number }

export default function Admin() {
  const { t } = useI18n();
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    api<User[]>("/api/admin/users").then(setUsers).catch((e) => setError(e.message));
    api<Stats>("/api/admin/stats").then(setStats).catch(() => {});
  };
  useEffect(load, []);
  const toggle = (u: User) => api(`/api/admin/users/${u.id}/block?blocked=${!u.is_blocked}`, { method: "POST" }).then(load).catch((e) => setError(e.message));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("nav.admin")}</h1>
      <ErrorBox error={error} />
      {stats && (
        <section className="grid gap-3 sm:grid-cols-4">
          <div className="card"><div className="text-sm text-slate-500">{t("admin.users")}</div><div className="text-2xl font-bold">{stats.users}</div></div>
          <div className="card"><div className="text-sm text-slate-500">GMV (демо)</div><div className="text-2xl font-bold">{fmtKzt(stats.demo_gmv_kzt)}</div></div>
          <div className="card"><div className="text-sm text-slate-500">10% (демо)</div><div className="text-2xl font-bold">{fmtKzt(stats.demo_commission_kzt)}</div></div>
          <div className="card text-sm">{Object.entries(stats.orders_by_status).map(([s, n]) => <div key={s}>{t(`status.${s}` as Key)}: <b>{n}</b></div>)}</div>
        </section>
      )}
      <section className="card overflow-x-auto">
        <h2 className="mb-3 text-xl font-semibold">{t("admin.users")}</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th className="py-2">ID</th><th>Email</th><th>Name</th><th>Role</th><th /></tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id} className={`border-t ${u.is_blocked ? "text-slate-400 line-through" : ""}`}>
              <td className="py-2">{u.id}</td><td>{u.email}</td><td>{u.name}</td><td>{u.role}</td>
              <td className="text-right">{u.role !== "admin" && <button className="btn-ghost py-1" onClick={() => toggle(u)}>{u.is_blocked ? t("admin.unblock") : t("admin.block")}</button>}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  );
}
