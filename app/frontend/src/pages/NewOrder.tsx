import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Order } from "../api";
import { fmtKzt, useI18n, type Key } from "../i18n";
import { IconCheck, IconSparkles } from "../components/icons";
import { CATEGORIES, CAT_STYLE, ErrorBox, PageHeader } from "../components/ui";
import { BRIEFS, type Brief } from "../briefs";

const BUDGETS = [15000, 30000, 50000, 100000];

export default function NewOrder() {
  const { t, lang } = useI18n();
  const nav = useNavigate();
  const inTwoWeeks = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ title: "", description: "", category: "logo", budget_kzt: 30000, deadline: inTwoWeeks });
  const [hint, setHint] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [brief, setBrief] = useState<string | null>(null);

  const applyBrief = (b: Brief) => {
    const dirty = f.description.trim().length > 0 && !BRIEFS.some((x) => x.description[lang] === f.description);
    if (dirty && !window.confirm(t("brief.replace"))) return;
    setBrief(b.id);
    setHint(null);
    setF({ title: b.title[lang], description: b.description[lang], category: b.category, budget_kzt: b.budget,
      deadline: new Date(Date.now() + b.days * 864e5).toISOString().slice(0, 10) });
  };

  const suggest = async () => {
    setSuggesting(true);
    try {
      const r = await api<{ category: string; method: string }>("/api/ai/categorize", { method: "POST", json: { text: `${f.title}. ${f.description}` } });
      setF({ ...f, category: r.category });
      setHint(`${t("order.suggested")}: ${t(`cat.${r.category}` as Key)} (${r.method})`);
    } catch (e) { setError((e as Error).message); } finally { setSuggesting(false); }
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
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title={t("nav.newOrder")} subtitle={t("neworder.subtitle")} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_300px]">
        <form onSubmit={submit} className="card min-w-0 space-y-6">
          <ErrorBox error={error} />
          <div>
            <p className="label">{t("brief.title")}</p>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" data-testid="briefs">
              {BRIEFS.map((b) => (
                <button type="button" key={b.id} onClick={() => applyBrief(b)} aria-pressed={brief === b.id}
                  className={`flex min-w-[9.5rem] shrink-0 flex-col items-start gap-1.5 rounded-xl border-2 p-3 text-left transition ${brief === b.id ? "border-accent-500 bg-accent-50" : "border-slate-200 hover:border-accent-300"}`}>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-extrabold ${CAT_STYLE[b.category].tint}`}>{b.icon}</span>
                  <span className="text-sm font-semibold leading-tight">{b.title[lang]}</span>
                  <span className="text-xs text-ink-mute">{t("common.from")} {fmtKzt(b.budget)} · {b.days} {t("brief.days")}</span>
                </button>
              ))}
            </div>
            <p className="hint">{t("brief.hint")}</p>
          </div>
          <div>
            <label className="label" htmlFor="title">{t("order.title")}</label>
            <input id="title" className="input" required minLength={3} placeholder={t("home.searchPlaceholder")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="desc">{t("order.description")}</label>
            <textarea id="desc" className="input min-h-36" required minLength={10} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            <p className="hint">{t("neworder.descHint")}</p>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="label mb-0" htmlFor="cat">{t("order.category")}</label>
              <button type="button" className="btn-soft btn-sm" onClick={suggest} disabled={f.description.length < 3 || suggesting}>
                <IconSparkles className="h-4 w-4" /> {t("order.suggestCategory")}
              </button>
            </div>
            {/* Плитки для удобного выбора; скрытый select — для автозаполнения и совместимости */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t("order.category")}>
              {CATEGORIES.map((c) => (
                <button type="button" key={c} role="radio" aria-checked={f.category === c} onClick={() => setF({ ...f, category: c })}
                  className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-medium transition ${f.category === c ? "border-brand-500 bg-brand-50 text-brand-800 dark:text-brand-800" : "border-slate-200 hover:border-slate-300"}`}>
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${CAT_STYLE[c].tint}`}>{CAT_STYLE[c].icon}</span>
                  <span className="truncate">{t(`cat.${c}` as Key)}</span>
                </button>
              ))}
            </div>
            <select id="cat" className="sr-only" tabIndex={-1} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}
            </select>
            {hint && <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800"><IconCheck className="h-3.5 w-3.5" />{hint}</p>}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="budget">{t("common.budget")}, ₸</label>
              <input id="budget" className="input" type="number" min={1} required inputMode="numeric" value={f.budget_kzt} onChange={(e) => setF({ ...f, budget_kzt: Number(e.target.value) })} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {BUDGETS.map((b) => (
                  <button type="button" key={b} onClick={() => setF({ ...f, budget_kzt: b })} className={`pill min-h-7 px-2.5 py-0.5 text-xs ${f.budget_kzt === b ? "pill-active" : ""}`}>{fmtKzt(b)}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="deadline">{t("common.deadline")}</label>
              <input id="deadline" className="input" type="date" required min={today} value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
            </div>
          </div>
          <button className="btn-primary btn-lg w-full" disabled={busy}>{t("order.create")}</button>
        </form>

        <aside className="card space-y-3 bg-gradient-to-br from-surface to-accent-50 lg:sticky lg:top-24">
          <h2 className="font-display text-base font-bold">{t("home.how")}</h2>
          <ol className="space-y-3 text-sm text-ink-soft">
            {(["home.step1", "home.step2", "home.step3"] as Key[]).map((k, i) => (
              <li key={k} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">{i + 1}</span>
                <span>{t(k)}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
