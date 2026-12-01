import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Order } from "../api";
import { useI18n, type Key } from "../i18n";
import { CATEGORIES, ErrorBox } from "../components/ui";

export default function NewOrder() {
  const { t } = useI18n();
  const nav = useNavigate();
  const inTwoWeeks = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const [f, setF] = useState({ title: "", description: "", category: "logo", budget_kzt: 30000, deadline: inTwoWeeks });
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const suggest = async () => {
    try {
      const r = await api<{ category: string; method: string }>("/api/ai/categorize", { method: "POST", json: { text: `${f.title}. ${f.description}` } });
      setF({ ...f, category: r.category });
      setHint(`${t("order.suggested")}: ${t(`cat.${r.category}` as Key)} (${r.method})`);
    } catch (e) { setError((e as Error).message); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const o = await api<Order>("/api/orders", { method: "POST", json: { ...f, budget_kzt: Number(f.budget_kzt) } });
      nav(`/orders/${o.id}`);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="card mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{t("nav.newOrder")}</h1>
      <ErrorBox error={error} />
      <div>
        <label className="label" htmlFor="title">{t("order.title")}</label>
        <input id="title" className="input" required minLength={3} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="desc">{t("order.description")}</label>
        <textarea id="desc" className="input min-h-32" required minLength={10} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="cat">{t("order.category")}</label>
          <select id="cat" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="budget">{t("common.budget")}, ₸</label>
          <input id="budget" className="input" type="number" min={1} required value={f.budget_kzt} onChange={(e) => setF({ ...f, budget_kzt: Number(e.target.value) })} />
        </div>
        <div>
          <label className="label" htmlFor="deadline">{t("common.deadline")}</label>
          <input id="deadline" className="input" type="date" required value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-ghost" onClick={suggest} disabled={f.description.length < 3}>✨ {t("order.suggestCategory")}</button>
        {hint && <span className="text-sm text-slate-600">{hint}</span>}
      </div>
      <button className="btn-primary w-full py-3" disabled={busy}>{t("order.create")}</button>
    </form>
  );
}
