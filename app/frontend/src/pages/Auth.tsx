import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { IconBriefcase, IconUser } from "../components/icons";
import { ErrorBox } from "../components/ui";

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md py-2 sm:py-6">
      <div className="mb-6 text-center">
        <img src="/favicon.svg" alt="" className="mx-auto mb-4 h-12 w-12" />
        <h1 className="page-title">{title}</h1>
        <p className="mt-1 text-ink-mute">{subtitle}</p>
      </div>
      <div className="card space-y-4">{children}</div>
      <p className="mt-5 text-center text-sm text-ink-mute">{footer}</p>
    </div>
  );
}

export function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = await login(f.email, f.password);
      nav(u.role === "admin" ? "/admin" : "/me/orders");
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={t("auth.loginTitle")} subtitle={t("auth.loginSubtitle")}
      footer={<>{t("auth.noAccount")} <Link to="/register" className="link">{t("nav.register")}</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox error={error} />
        <div><label className="label" htmlFor="email">{t("auth.email")}</label>
          <input id="email" className="input" type="email" required autoComplete="username" inputMode="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="pw">{t("auth.password")}</label>
          <input id="pw" className="input" type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        <button className="btn-primary btn-lg w-full" disabled={busy}>{t("nav.login")}</button>
      </form>
      <p className="rounded-xl bg-sun-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">{t("auth.demoHint")}</p>
    </AuthShell>
  );
}

export function Register() {
  const { t } = useI18n();
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "", name: "", role: "customer" as "customer" | "designer" });
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = await register({ ...f, consent: true });
      nav(u.role === "designer" ? "/me/profile" : "/orders/new");
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  const roles = [
    { r: "customer" as const, icon: IconBriefcase },
    { r: "designer" as const, icon: IconUser },
  ];
  return (
    <AuthShell title={t("auth.registerTitle")} subtitle={t("auth.registerSubtitle")}
      footer={<>{t("auth.haveAccount")} <Link to="/login" className="link">{t("nav.login")}</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox error={error} />
        <fieldset>
          <legend className="label">{t("auth.role")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {roles.map(({ r, icon: Icon }) => (
              <button type="button" key={r} onClick={() => setF({ ...f, role: r })} aria-pressed={f.role === r}
                className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-3 py-3 text-sm font-semibold transition ${f.role === r ? "border-brand-500 bg-brand-50 text-brand-800" : "border-slate-200 text-ink-soft hover:border-slate-300"}`}>
                <Icon className="h-5 w-5" />{t(`auth.${r}`)}
              </button>
            ))}
          </div>
        </fieldset>
        <div><label className="label" htmlFor="name">{t("auth.name")}</label>
          <input id="name" className="input" required minLength={2} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="email">{t("auth.email")}</label>
          <input id="email" className="input" type="email" required inputMode="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="pw">{t("auth.password")}</label>
          <input id="pw" className="input" type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <p className="hint">≥ 8</p></div>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-canvas p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-500" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span className="text-ink-soft">{t("auth.consent")} <Link to="/privacy" target="_blank" className="link">{t("auth.policyLink")}</Link></span>
        </label>
        <button className="btn-primary btn-lg w-full" disabled={!consent || busy}>{t("nav.register")}</button>
      </form>
    </AuthShell>
  );
}
