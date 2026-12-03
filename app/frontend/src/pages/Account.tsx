import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { ErrorBox } from "../components/ui";
import { PRIVACY_VERSION } from "./Privacy";

export default function Account() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/auth/me", { method: "DELETE", json: { password } });
      logout();
      alert(t("account.deleted"));
      nav("/");
    } catch (err) { setError((err as Error).message); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">{t("account.title")}</h1>
      <section className="card space-y-1 text-sm">
        <p><b>{user?.name}</b> · {user?.email}</p>
        <p className="text-slate-500">{t("account.consentInfo")} {PRIVACY_VERSION} · <Link to="/privacy" className="text-brand-600 underline">{t("footer.privacy")}</Link></p>
      </section>
      <form onSubmit={remove} className="card space-y-3 border-rose-200">
        <h2 className="text-xl font-semibold text-rose-700">{t("account.deleteTitle")}</h2>
        <p className="text-sm text-slate-700">{t("account.deleteText")}</p>
        <ErrorBox error={error} />
        <label className="label" htmlFor="pw-del">{t("account.passwordConfirm")}</label>
        <input id="pw-del" className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} /> {t("account.deleteTitle")}?
        </label>
        <button className="btn w-full bg-rose-600 text-white hover:bg-rose-700" disabled={!confirm || !password}>{t("account.deleteBtn")}</button>
      </form>
    </div>
  );
}
