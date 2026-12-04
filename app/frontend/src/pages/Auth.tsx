import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { ErrorBox } from "../components/ui";
import { DEMO } from "../api";

export function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const enter = async (email: string, password: string) => {
    try {
      const u = await login(email, password);
      nav(u.role === "admin" ? "/admin" : "/me/orders");
    } catch (err) { setError((err as Error).message); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); enter(f.email, f.password); };
  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t("auth.loginTitle")}</h1>
      <ErrorBox error={error} />
      <div><label className="label" htmlFor="email">{t("auth.email")}</label>
        <input id="email" className="input" type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      <div><label className="label" htmlFor="pw">{t("auth.password")}</label>
        <input id="pw" className="input" type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
      <button className="btn-primary w-full">{t("nav.login")}</button>
      <p className="text-xs text-slate-500">{t("auth.demoHint")}</p>
      {DEMO && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-600">{t("demo.quick")}</span>
          {([["customer1", "auth.customer"], ["designer1", "auth.designer"], ["admin", "nav.admin"]] as const).map(([acc, label]) => (
            <button type="button" key={acc} className="btn-ghost" onClick={() => enter(`${acc}@qalam.demo`, "demo12345")}>{t(label)}</button>
          ))}
        </div>
      )}
      <Link to="/register" className="block text-center text-sm text-brand-600">{t("nav.register")}</Link>
    </form>
  );
}

export function Register() {
  const { t } = useI18n();
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "", name: "", role: "customer" as "customer" | "designer" });
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const u = await register({ ...f, consent: true });
      nav(u.role === "designer" ? "/me/profile" : "/orders/new");
    } catch (err) { setError((err as Error).message); }
  };
  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t("auth.registerTitle")}</h1>
      <ErrorBox error={error} />
      <fieldset>
        <legend className="label">{t("auth.role")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["customer", "designer"] as const).map((r) => (
            <button type="button" key={r} onClick={() => setF({ ...f, role: r })} aria-pressed={f.role === r}
              className={`rounded-lg border-2 py-3 text-sm font-semibold ${f.role === r ? "border-brand-500 bg-brand-50" : "border-slate-200"}`}>{t(`auth.${r}`)}</button>
          ))}
        </div>
      </fieldset>
      <div><label className="label" htmlFor="name">{t("auth.name")}</label>
        <input id="name" className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div><label className="label" htmlFor="email">{t("auth.email")}</label>
        <input id="email" className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      <div><label className="label" htmlFor="pw">{t("auth.password")}</label>
        <input id="pw" className="input" type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t("auth.consent")} <Link to="/privacy" target={DEMO ? undefined : "_blank"} className="text-brand-600 underline">{t("auth.policyLink")}</Link></span>
      </label>
      <button className="btn-primary w-full" disabled={!consent}>{t("nav.register")}</button>
    </form>
  );
}
