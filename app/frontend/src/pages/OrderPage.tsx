import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, downloadFile, type Attachment, type Match, type Message, type Order, type OrderResponse } from "../api";
import { useAuth } from "../auth";
import { fmtKzt, useI18n, type Key } from "../i18n";
import DemoPayment from "../components/DemoPayment";
import { CategoryChip, ErrorBox, Stars, StatusBadge } from "../components/ui";

const FLOW = ["open", "awaiting_payment", "in_progress", "review", "completed"];

export default function OrderPage() {
  const { id } = useParams();
  const oid = Number(id);
  const { t } = useI18n();
  const { user } = useAuth();
  const [o, setO] = useState<Order | null>(null);
  const [responses, setResponses] = useState<OrderResponse[]>([]);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [text, setText] = useState("");
  const [resp, setResp] = useState({ message: "", price_kzt: 0 });
  const [review, setReview] = useState({ rating: 5, text: "", done: false });

  const isCustomer = !!user && o?.customer_id === user.id;
  const isDesigner = !!user && o?.designer_id === user.id;
  const participant = isCustomer || isDesigner || user?.role === "admin";

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); } catch (e) { setError((e as Error).message); }
  };

  const load = useCallback(async () => {
    const order = await api<Order>(`/api/orders/${oid}`);
    setO(order);
    if (!user) return;
    api<OrderResponse[]>(`/api/orders/${oid}/responses`).then(setResponses).catch(() => setResponses([]));
    if (user.id === order.customer_id || user.id === order.designer_id || user.role === "admin") {
      if (order.designer_id) {
        api<Message[]>(`/api/orders/${oid}/messages`).then(setMsgs).catch(() => {});
        api<Attachment[]>(`/api/orders/${oid}/files`).then(setFiles).catch(() => {});
      }
      if (order.status === "open" && user.id === order.customer_id) {
        api<Match[]>(`/api/ai/match/${oid}`).then(setMatches).catch(() => {});
      }
    }
  }, [oid, user]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  if (!o) return error ? <ErrorBox error={error} /> : <p>{t("common.loading")}</p>;

  const setStatus = (status: string) => run(async () => { setO(await api<Order>(`/api/orders/${oid}/status`, { method: "POST", json: { status } })); });
  const sendMsg = (e: FormEvent) => { e.preventDefault(); run(async () => { await api(`/api/orders/${oid}/messages`, { method: "POST", json: { text } }); setText(""); await load(); }); };
  const respond = (e: FormEvent) => { e.preventDefault(); run(async () => { await api(`/api/orders/${oid}/responses`, { method: "POST", json: resp }); await load(); }); };
  const accept = (rid: number) => run(async () => { await api(`/api/orders/${oid}/responses/${rid}/accept`, { method: "POST" }); await load(); });
  const upload = (file: File) => run(async () => {
    const fd = new FormData();
    fd.append("file", file);
    await api(`/api/orders/${oid}/files`, { method: "POST", body: fd });
    await load();
  });
  const sendReview = (e: FormEvent) => { e.preventDefault(); run(async () => { await api(`/api/orders/${oid}/review`, { method: "POST", json: { rating: review.rating, text: review.text } }); setReview({ ...review, done: true }); }); };
  const step = FLOW.indexOf(o.status);
  const alreadyResponded = responses.some((r) => r.designer_id === user?.id);

  return (
    <div className="space-y-6">
      {paying && <DemoPayment order={o} onClose={() => setPaying(false)} onPaid={(fresh) => { setO(fresh); load(); }} />}
      <ErrorBox error={error} />

      <section className="card space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{o.title}</h1>
            <p className="text-sm text-slate-500">{o.customer_name} · {t("common.deadline")}: {o.deadline}</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold">{fmtKzt(o.budget_kzt)}</div>
            <StatusBadge status={o.status} />
          </div>
        </div>
        <CategoryChip cat={o.category} />
        <p className="whitespace-pre-line">{o.description}</p>
        {o.status !== "cancelled" && (
          <ol className="flex flex-wrap gap-2 pt-2 text-xs" aria-label="status">
            {FLOW.map((s, i) => (
              <li key={s} className={`rounded-full px-3 py-1 ${i <= step ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-500"}`}>{t(`status.${s}` as Key)}</li>
            ))}
          </ol>
        )}
        {o.designer_name && (
          <p className="text-sm">{t("order.designer")}: <Link className="font-semibold text-brand-600" to={`/designers/${o.designer_id}`}>{o.designer_name}</Link> · {t("order.agreedPrice")}: <b>{fmtKzt(o.price_agreed_kzt)}</b></p>
        )}
        <div className="flex flex-wrap gap-2">
          {isCustomer && o.status === "awaiting_payment" && <button className="btn-primary" onClick={() => setPaying(true)}>💳 {t("order.pay")}</button>}
          {isDesigner && o.status === "in_progress" && <button className="btn-primary" onClick={() => setStatus("review")}>{t("order.toReview")}</button>}
          {isCustomer && o.status === "review" && <>
            <button className="btn-primary" onClick={() => setStatus("completed")}>{t("order.complete")}</button>
            <button className="btn-ghost" onClick={() => setStatus("in_progress")}>{t("order.rework")}</button>
          </>}
          {isCustomer && o.status === "open" && <button className="btn-ghost" onClick={() => setStatus("cancelled")}>{t("order.cancel")}</button>}
        </div>
      </section>

      {isCustomer && o.status === "open" && matches.length > 0 && (
        <section className="card">
          <h2 className="text-lg font-semibold">✨ {t("order.match")}</h2>
          <p className="mb-3 text-xs text-slate-500">{t("order.matchNote")}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {matches.map((m) => (
              <li key={m.designer_id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <Link to={`/designers/${m.designer_id}`} className="font-semibold text-brand-600">{m.name}</Link>
                <span className="ml-2 text-slate-400">{Math.round(m.score * 100)}%</span>
                <p className="text-xs text-slate-500">{m.reason}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {o.status === "open" && (isCustomer || responses.length > 0) && (
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">{t("common.responses")} ({o.responses_count})</h2>
          <ul className="space-y-3">
            {responses.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
                <div>
                  <Link to={`/designers/${r.designer_id}`} className="font-semibold">{r.designer_name}</Link> <Stars value={r.designer_rating} />
                  <p className="text-sm">{r.message}</p>
                </div>
                <div className="flex items-center gap-3">
                  <b>{fmtKzt(r.price_kzt)}</b>
                  {isCustomer && <button className="btn-primary" onClick={() => accept(r.id)}>{t("order.accept")}</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {user?.role === "designer" && o.status === "open" && !alreadyResponded && (
        <form onSubmit={respond} className="card space-y-3">
          <h2 className="text-lg font-semibold">{t("order.respond")}</h2>
          <textarea className="input" required minLength={5} placeholder={t("order.message")} value={resp.message} onChange={(e) => setResp({ ...resp, message: e.target.value })} />
          <div className="flex gap-3">
            <input className="input" type="number" min={1} required placeholder={t("order.yourPrice")} aria-label={t("order.yourPrice")} value={resp.price_kzt || ""} onChange={(e) => setResp({ ...resp, price_kzt: Number(e.target.value) })} />
            <button className="btn-primary">{t("order.respond")}</button>
          </div>
        </form>
      )}

      {participant && (
        o.designer_id ? (
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="card lg:col-span-2">
              <h2 className="mb-3 text-lg font-semibold">{t("order.chat")}</h2>
              <ul className="mb-3 max-h-80 space-y-2 overflow-y-auto">
                {msgs.map((m) => (
                  <li key={m.id} className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${m.author_id === user?.id ? "ml-auto bg-brand-500 text-white" : "bg-slate-100"}`}>
                    <div className="text-xs opacity-70">{m.author_name}</div>{m.text}
                  </li>
                ))}
              </ul>
              <form onSubmit={sendMsg} className="flex gap-2">
                <input className="input" required value={text} onChange={(e) => setText(e.target.value)} aria-label={t("order.chat")} />
                <button className="btn-primary">{t("common.send")}</button>
              </form>
            </section>
            <section className="card">
              <h2 className="mb-3 text-lg font-semibold">{t("order.files")}</h2>
              <ul className="mb-3 space-y-1 text-sm">
                {files.map((f) => (
                  <li key={f.id}><button className="text-brand-600 hover:underline" onClick={() => downloadFile(oid, f)}>📎 {f.filename}</button> <span className="text-xs text-slate-400">{Math.ceil(f.size / 1024)} KB</span></li>
                ))}
              </ul>
              <label className="btn-ghost cursor-pointer">
                {t("order.upload")}
                <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
            </section>
          </div>
        ) : <p className="text-sm text-slate-500">{t("order.chatLocked")}</p>
      )}

      {isCustomer && o.status === "completed" && (
        review.done ? <p className="card text-emerald-700">{t("order.reviewThanks")}</p> : (
          <form onSubmit={sendReview} className="card space-y-3">
            <h2 className="text-lg font-semibold">{t("order.leaveReview")}</h2>
            <div className="flex gap-1" role="radiogroup" aria-label={t("order.rating")}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} aria-label={`${n}`} onClick={() => setReview({ ...review, rating: n })}
                  className={`text-3xl ${n <= review.rating ? "text-sun" : "text-slate-300"}`}>★</button>
              ))}
            </div>
            <textarea className="input" value={review.text} onChange={(e) => setReview({ ...review, text: e.target.value })} />
            <button className="btn-primary">{t("common.send")}</button>
          </form>
        )
      )}
    </div>
  );
}
