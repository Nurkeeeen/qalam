import { useEffect, useState } from "react";
import { api, type User } from "../api";
import { fmtKzt, useI18n } from "../i18n";
import { Avatar, ErrorBox, PageHeader, StatusBadge } from "../components/ui";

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
  const roleTone: Record<string, string> = { designer: "bg-indigo-50 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200", customer: "bg-amber-50 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200", admin: "bg-night text-white dark:bg-brand-500" };

  return (
    <div className="space-y-6">
      <PageHeader title={t("nav.admin")} />
      <ErrorBox error={error} />
      {stats && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card"><p className="muted">{t("admin.users")}</p><p className="font-display text-3xl font-extrabold">{stats.users}</p></div>
          <div className="card"><p className="muted">GMV (демо)</p><p className="font-display text-3xl font-extrabold">{fmtKzt(stats.demo_gmv_kzt)}</p></div>
          <div className="card"><p className="muted">10% (демо)</p><p className="font-display text-3xl font-extrabold">{fmtKzt(stats.demo_commission_kzt)}</p></div>
          <div className="card space-y-1.5">
            {Object.entries(stats.orders_by_status).map(([s, n]) => (
              <div key={s} className="flex items-center justify-between text-sm"><StatusBadge status={s} /><b>{n}</b></div>
            ))}
          </div>
        </section>
      )}
      <section className="card overflow-hidden p-0">
        <h2 className="section-title px-5 pt-5 sm:px-6">{t("admin.users")}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-canvas text-left text-xs uppercase tracking-wide text-ink-mute">
              <tr><th className="px-5 py-3 sm:px-6">ID</th><th className="px-3 py-3">{t("auth.name")}</th><th className="px-3 py-3">Email</th><th className="px-3 py-3">Role</th><th className="px-5 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">{users.map((u) => (
              <tr key={u.id} className={u.is_blocked ? "bg-slate-50 text-ink-mute" : "hover:bg-canvas/60"}>
                <td className="px-5 py-3 text-ink-mute sm:px-6">{u.id}</td>
                <td className="px-3 py-3"><span className={`flex items-center gap-2 font-medium ${u.is_blocked ? "line-through" : ""}`}><Avatar name={u.name} size="sm" />{u.name}</span></td>
                <td className="px-3 py-3">{u.email}</td>
                <td className="px-3 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${roleTone[u.role] ?? ""}`}>{u.role}</span></td>
                <td className="px-5 py-3 text-right">{u.role !== "admin" && (
                  <button className={`btn-sm ${u.is_blocked ? "btn-soft" : "btn-ghost text-rose-600"}`} onClick={() => toggle(u)}>
                    {u.is_blocked ? t("admin.unblock") : t("admin.block")}
                  </button>
                )}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
