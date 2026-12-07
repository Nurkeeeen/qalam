import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { IconShield } from "../components/icons";
import { Avatar, ErrorBox, PageHeader } from "../components/ui";
import { PRIVACY_VERSION } from "./Privacy";

export default function Account() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/auth/me", { method: "DELETE", json: { password } });
      alert(t("account.deleted"));
      // В react-router 7 navigate() — отложенный transition, а logout() срабатывает сразу,
      // и RequireAuth успевал увести на /login (найдено e2e-тестом). После удаления аккаунта
      // делаем выход и полную перезагрузку на главную — состояние гарантированно чистое.
      logout();
      window.location.replace("/");
    } catch (err) { setError((err as Error).message); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title={t("account.title")} />
      <section className="card flex flex-wrap items-center gap-4">
        {user && <Avatar name={user.name} size="lg" />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl font-bold">{user?.name}</p>
          <p className="truncate text-ink-mute">{user?.email}</p>
        </div>
      </section>
      <section className="card flex gap-3">
        <IconShield className="h-6 w-6 shrink-0 text-brand-600" />
        <p className="text-sm text-ink-soft">{t("account.consentInfo")} <b>{PRIVACY_VERSION}</b> · <Link to="/privacy" className="link">{t("footer.privacy")}</Link></p>
      </section>
      <form onSubmit={remove} className="card space-y-4 border-rose-200 dark:border-rose-400/30">
        <div>
          <h2 className="text-lg font-bold text-rose-700 dark:text-rose-300">{t("account.deleteTitle")}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t("account.deleteText")}</p>
        </div>
        <ErrorBox error={error} />
        <div>
          <label className="label" htmlFor="pw-del">{t("account.passwordConfirm")}</label>
          <input id="pw-del" className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-rose-600" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} /> {t("account.deleteTitle")}?
        </label>
        <button className="btn-danger w-full" disabled={!confirm || !password}>{t("account.deleteBtn")}</button>
      </form>
    </div>
  );
}
