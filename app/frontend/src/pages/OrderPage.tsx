import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, downloadFile, token, wsUrl, type Attachment, type Match, type Message, type Order, type OrderResponse } from "../api";
import { useAuth } from "../auth";
import { fmtKzt, useI18n, type Key } from "../i18n";
import DemoPayment from "../components/DemoPayment";
import { IconArrowRight, IconChat, IconCheck, IconClock, IconFile, IconSparkles, IconUpload, IconWallet } from "../components/icons";
import { useToast } from "../components/toast";
import { Avatar, CategoryChip, EmptyState, ErrorBox, FavButton, Stars, StatusBadge } from "../components/ui";

/**
 * Чат в реальном времени (ADR-004): WebSocket доставляет новые сообщения, «печатает…» и смену статуса.
 * Если сокет недоступен — запасной режим: опрос REST раз в 5 с.
 */
function useOrderSocket(oid: number, enabled: boolean, onMessage: (m: Message) => void, onOrder: () => void) {
  const [typing, setTyping] = useState<string[]>([]);
  const [live, setLive] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const lastTyping = useRef(0);
  const handlers = useRef({ onMessage, onOrder });
  handlers.current = { onMessage, onOrder };

  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    let poll: ReturnType<typeof setInterval> | undefined;
    const fallback = () => {
      if (closed || poll) return;
      setLive(false);
      poll = setInterval(() => {
        if (!document.hidden) api<Message[]>(`/api/orders/${oid}/messages`).then((xs) => xs.forEach(handlers.current.onMessage)).catch(() => {});
      }, 5000);
    };
    try {
      const sock = new WebSocket(wsUrl(`/api/ws/orders/${oid}`));
      ws.current = sock;
      sock.onopen = () => sock.send(JSON.stringify({ type: "auth", token: token() }));
      sock.onmessage = (e) => {
        const d = JSON.parse(e.data);
        if (d.type === "ready") setLive(true);
        else if (d.type === "message") handlers.current.onMessage(d as Message);
        else if (d.type === "typing") setTyping(d.names);
        else if (d.type === "order") handlers.current.onOrder();
      };
      sock.onclose = () => { setTyping([]); fallback(); };
    } catch { fallback(); }
    return () => { closed = true; clearInterval(poll); ws.current?.close(); ws.current = null; };
  }, [oid, enabled]);

  const notifyTyping = () => {
    const now = Date.now();
    if (ws.current?.readyState === WebSocket.OPEN && now - lastTyping.current > 1500) {
      lastTyping.current = now;
      ws.current.send(JSON.stringify({ type: "typing" }));
    }
  };
  return { typing, live, notifyTyping };
}

const FLOW = ["open", "awaiting_payment", "in_progress", "review", "completed"];

function Progress({ status }: { status: string }) {
  const { t } = useI18n();
  const step = FLOW.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="status">
      {FLOW.map((s, i) => {
        const done = i < step, current = i === step;
        return (
          <li key={s} className="flex flex-col items-center gap-1.5 text-center">
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : i <= step ? "bg-brand-500" : "bg-slate-200"}`} />
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-4 ring-surface
                ${done ? "bg-brand-500 text-white" : current ? "bg-brand-500 text-white shadow-[0_0_0_4px_theme(colors.brand.100)]" : "bg-slate-100 text-ink-mute"}`}>
                {done ? <IconCheck className="h-4 w-4" /> : i + 1}
              </span>
              <span className={`h-0.5 flex-1 ${i === FLOW.length - 1 ? "opacity-0" : i < step ? "bg-brand-500" : "bg-slate-200"}`} />
            </div>
            <span className={`text-[11px] leading-tight sm:text-xs ${current ? "font-semibold text-ink" : "text-ink-mute"}`}>{t(`status.${s}` as Key)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderPage() {
  const { id } = useParams();
  const oid = Number(id);
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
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
  const [custReview, setCustReview] = useState({ rating: 5, text: "", done: false });
  const chatEnd = useRef<HTMLDivElement>(null);

  const isCustomer = !!user && o?.customer_id === user.id;
  const isDesigner = !!user && o?.designer_id === user.id;
  const participant = isCustomer || isDesigner || user?.role === "admin";

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setError(null);
    try { await fn(); if (ok) toast(ok); } catch (e) { setError((e as Error).message); toast((e as Error).message, "error"); }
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

  // Сообщение может прийти и из сокета, и из ответа на отправку — убираем дубли по id
  const addMsg = useCallback((m: Message) => setMsgs((xs) => (xs.some((x) => x.id === m.id) ? xs : [...xs, m])), []);
  const chatOn = !!o && !!o.designer_id && (!!user && (user.id === o.customer_id || user.id === o.designer_id || user.role === "admin"));
  const { typing, live, notifyTyping } = useOrderSocket(oid, chatOn, addMsg, () => { load().catch(() => {}); });
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: "nearest" }); }, [msgs.length]);

  if (!o) return error ? <ErrorBox error={error} /> : <div className="grid gap-6 lg:grid-cols-[1fr_340px]"><div className="skeleton h-96" /><div className="skeleton h-64" /></div>;

  const setStatus = (status: string) => run(async () => { setO(await api<Order>(`/api/orders/${oid}/status`, { method: "POST", json: { status } })); }, t("toast.status"));
  const sendMsg = (e: FormEvent) => { e.preventDefault(); run(async () => { addMsg(await api<Message>(`/api/orders/${oid}/messages`, { method: "POST", json: { text } })); setText(""); }); };
  const respond = (e: FormEvent) => { e.preventDefault(); run(async () => { await api(`/api/orders/${oid}/responses`, { method: "POST", json: resp }); await load(); }, t("toast.responded")); };
  // После выбора исполнителя следующий шаг — оплата: поднимаем экран к панели с кнопкой
  const accept = (rid: number) => run(async () => {
    await api(`/api/orders/${oid}/responses/${rid}/accept`, { method: "POST" });
    await load();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, t("toast.accepted"));
  const upload = (file: File) => run(async () => {
    const fd = new FormData();
    fd.append("file", file);
    await api(`/api/orders/${oid}/files`, { method: "POST", body: fd });
    await load();
  }, t("toast.uploaded"));
  const sendCustReview = (e: FormEvent) => { e.preventDefault(); run(async () => { await api(`/api/orders/${oid}/customer-review`, { method: "POST", json: { rating: custReview.rating, text: custReview.text } }); setCustReview({ ...custReview, done: true }); }, t("toast.thanks")); };
  const sendReview = (e: FormEvent) => { e.preventDefault(); run(async () => { await api(`/api/orders/${oid}/review`, { method: "POST", json: { rating: review.rating, text: review.text } }); setReview({ ...review, done: true }); }); };
  const alreadyResponded = responses.some((r) => r.designer_id === user?.id);

  // Главное действие для текущей роли и статуса — одна заметная кнопка
  const hasActions = (isCustomer && ["awaiting_payment", "review", "open"].includes(o.status)) || (isDesigner && o.status === "in_progress");
  const actions = hasActions && (
    <div className="grid gap-2">
      {isCustomer && o.status === "awaiting_payment" && <button className="btn-primary btn-lg" onClick={() => setPaying(true)}><IconWallet className="h-5 w-5" /> {t("order.pay")}</button>}
      {isDesigner && o.status === "in_progress" && <button className="btn-primary btn-lg" onClick={() => setStatus("review")}>{t("order.toReview")}</button>}
      {isCustomer && o.status === "review" && <>
        <button className="btn-primary btn-lg" onClick={() => setStatus("completed")}><IconCheck className="h-5 w-5" /> {t("order.complete")}</button>
        {o.revisions_allowed !== null && o.revisions_used >= o.revisions_allowed
          ? <p className="rounded-xl bg-accent-50 px-3 py-2 text-xs text-accent-700">{t("pkg.noRevisionsLeft")}</p>
          : <button className="btn-ghost" onClick={() => setStatus("in_progress")}>{t("order.rework")}{o.revisions_allowed !== null && ` (${o.revisions_allowed - o.revisions_used})`}</button>}
      </>}
      {isCustomer && o.status === "open" && <button className="btn-ghost text-rose-600 hover:border-rose-200 hover:bg-rose-50 dark:hover:border-rose-400/30 dark:hover:bg-rose-400/10" onClick={() => setStatus("cancelled")}>{t("order.cancel")}</button>}
    </div>
  );

  return (
    <div className="space-y-5">
      <Link to={user ? "/me/orders" : "/orders"} className="inline-flex items-center gap-1 text-sm text-ink-mute hover:text-ink">
        <IconArrowRight className="h-4 w-4 rotate-180" /> {t("order.back")}
      </Link>
      <ErrorBox error={error} />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* ===== Основная колонка ===== */}
        <div className="space-y-5">
          <section className="card space-y-4">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} /><CategoryChip cat={o.category} />
              {o.package_tier && <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-bold text-accent-700" data-testid="package-tier">{t("pkg.badge")}: {t(`tier.${o.package_tier}` as Key)}</span>}
              <FavButton kind="order" id={o.id} className="ml-auto border border-slate-200 shadow-none" /></div>
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{o.title}</h1>
            <p className="whitespace-pre-line leading-relaxed text-ink-soft">{o.description}</p>
            {o.status !== "cancelled" && (
              <div className="rounded-xl bg-canvas p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-mute">{t("order.progress")}</p>
                <Progress status={o.status} />
              </div>
            )}
          </section>

          {isCustomer && o.status === "open" && matches.length > 0 && (
            <section className="card space-y-3 border-brand-100 bg-gradient-to-br from-surface to-brand-50/60">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold"><IconSparkles className="h-5 w-5 text-brand-600" /> {t("order.match")}</h2>
                <p className="text-xs text-ink-mute">{t("order.matchNote")}</p>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {matches.map((m) => (
                  <li key={m.designer_id}>
                    <Link to={`/designers/${m.designer_id}`} className="flex items-center gap-3 rounded-xl bg-surface p-3 ring-1 ring-slate-200/80 transition hover:ring-brand-300">
                      <Avatar name={m.name} size="sm" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{m.name}</span><span className="block truncate text-xs text-ink-mute">{m.reason}</span></span>
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">{Math.round(m.score * 100)}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {o.status === "open" && (isCustomer || responses.length > 0) && (
            <section className="card space-y-3">
              <h2 className="text-lg font-bold">{t("common.responses")} <span className="text-ink-mute">({o.responses_count})</span></h2>
              {responses.length === 0 ? <p className="muted">{t("order.noResponses")}</p> : (
                <ul className="space-y-3">
                  {responses.map((r) => (
                    <li key={r.id} className="rounded-xl border border-slate-200/80 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <Link to={`/designers/${r.designer_id}`} className="flex items-center gap-3">
                          <Avatar name={r.designer_name} />
                          <span><span className="block font-semibold hover:text-brand-700">{r.designer_name}</span><Stars value={r.designer_rating} /></span>
                        </Link>
                        <span className="font-display text-xl font-extrabold">{fmtKzt(r.price_kzt)}</span>
                      </div>
                      <p className="mt-3 text-sm text-ink-soft">{r.message}</p>
                      {isCustomer && <button className="btn-primary mt-3 w-full sm:w-auto" onClick={() => accept(r.id)}>{t("order.accept")}</button>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {user?.role === "designer" && o.status === "open" && !alreadyResponded && (
            <form onSubmit={respond} className="card space-y-3">
              <h2 className="text-lg font-bold">{t("order.respond")}</h2>
              <div><label className="label" htmlFor="r-msg">{t("order.message")}</label>
                <textarea id="r-msg" className="input" required minLength={5} value={resp.message} onChange={(e) => setResp({ ...resp, message: e.target.value })} /></div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1"><label className="label" htmlFor="r-price">{t("order.yourPrice")}</label>
                  <input id="r-price" className="input" type="number" min={1} required inputMode="numeric" aria-label={t("order.yourPrice")} value={resp.price_kzt || ""} onChange={(e) => setResp({ ...resp, price_kzt: Number(e.target.value) })} /></div>
                <button className="btn-primary">{t("order.respond")}</button>
              </div>
            </form>
          )}

          {participant && (o.designer_id ? (
            <div className="grid gap-5 xl:grid-cols-[1fr_260px]">
              <section className="card flex flex-col">
                <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><IconChat className="h-5 w-5 text-brand-600" />{t("order.chat")}
                  <span className={`ml-auto inline-flex items-center gap-1.5 text-xs font-medium ${live ? "text-emerald-600 dark:text-emerald-300" : "text-ink-mute"}`} data-testid="chat-live">
                    <span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500" : "bg-slate-300"}`} />{live ? t("chat.live") : t("chat.offline")}
                  </span>
                </h2>
                <div className="mb-3 max-h-96 min-h-32 flex-1 space-y-2 overflow-y-auto rounded-xl bg-canvas p-3">
                  {msgs.length === 0 ? <p className="py-8 text-center text-sm text-ink-mute">{t("order.noMessages")}</p> : msgs.map((m) => {
                    const mine = m.author_id === user?.id;
                    return (
                      <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${mine ? "rounded-br-md bg-brand-500 text-white" : "rounded-bl-md bg-surface"}`}>
                          {!mine && <div className="mb-0.5 text-xs font-semibold text-brand-700">{m.author_name}</div>}{m.text}
                        </div>
                      </div>
                    );
                  })}
                  {typing.length > 0 && (
                    <div className="flex items-center gap-2 px-1 text-xs text-ink-mute" aria-live="polite" data-testid="typing">
                      <span className="flex gap-0.5">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-blink rounded-full bg-brand-500" style={{ animationDelay: `${i * 0.2}s` }} />)}</span>
                      {typing.join(", ")} {t("chat.typing")}
                    </div>
                  )}
                  <div ref={chatEnd} />
                </div>
                <form onSubmit={sendMsg} className="flex gap-2">
                  <input className="input" required value={text} onChange={(e) => { setText(e.target.value); notifyTyping(); }} aria-label={t("order.chat")} placeholder={t("order.typeMessage")} />
                  <button className="btn-primary">{t("common.send")}</button>
                </form>
              </section>
              <section className="card">
                <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><IconFile className="h-5 w-5 text-brand-600" />{t("order.files")}</h2>
                {files.length === 0 ? <p className="mb-3 text-sm text-ink-mute">{t("order.noFiles")}</p> : (
                  <ul className="mb-3 space-y-1.5">
                    {files.map((f) => (
                      <li key={f.id}>
                        <button className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-canvas" onClick={() => downloadFile(oid, f)}>
                          <IconFile className="h-4 w-4 shrink-0 text-ink-mute" /><span className="flex-1 truncate font-medium text-brand-700">{f.filename}</span>
                          <span className="text-xs text-ink-mute">{Math.ceil(f.size / 1024)} KB</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <label className="btn-ghost w-full cursor-pointer">
                  <IconUpload className="h-4 w-4" /> {t("order.upload")}
                  <input type="file" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                </label>
              </section>
            </div>
          ) : (
            <EmptyState icon={<IconChat className="h-6 w-6" />} title={t("order.chat")} text={t("order.chatLocked")} />
          ))}

          {isDesigner && o.status === "completed" && (
            custReview.done ? <div className="card flex items-center gap-3 text-emerald-700 dark:text-emerald-300"><IconCheck className="h-5 w-5" />{t("order.reviewThanks")}</div> : (
              <form onSubmit={sendCustReview} className="card space-y-3">
                <div>
                  <h2 className="text-lg font-bold">{t("order.rateCustomer")}</h2>
                  <p className="text-xs text-ink-mute">{t("order.rateCustomerHint")}</p>
                </div>
                <div className="flex gap-1" role="radiogroup" aria-label={t("order.rateCustomer")}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button type="button" key={n} role="radio" aria-checked={custReview.rating === n} aria-label={`${n}`} onClick={() => setCustReview({ ...custReview, rating: n })}
                      className={`text-4xl leading-none transition hover:scale-110 ${n <= custReview.rating ? "text-sun" : "text-slate-300"}`}>★</button>
                  ))}
                </div>
                <textarea className="input" aria-label={t("order.rateCustomer")} value={custReview.text} onChange={(e) => setCustReview({ ...custReview, text: e.target.value })} />
                <button className="btn-primary">{t("common.send")}</button>
              </form>
            )
          )}

          {isCustomer && o.status === "completed" && (
            review.done ? <div className="card flex items-center gap-3 text-emerald-700 dark:text-emerald-300"><IconCheck className="h-5 w-5" />{t("order.reviewThanks")}</div> : (
              <form onSubmit={sendReview} className="card space-y-3">
                <h2 className="text-lg font-bold">{t("order.leaveReview")}</h2>
                <div className="flex gap-1" role="radiogroup" aria-label={t("order.rating")}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button type="button" key={n} role="radio" aria-checked={review.rating === n} aria-label={`${n}`} onClick={() => setReview({ ...review, rating: n })}
                      className={`text-4xl leading-none transition hover:scale-110 ${n <= review.rating ? "text-sun" : "text-slate-300"}`}>★</button>
                  ))}
                </div>
                <textarea className="input" aria-label={t("order.leaveReview")} value={review.text} onChange={(e) => setReview({ ...review, text: e.target.value })} />
                <button className="btn-primary">{t("common.send")}</button>
              </form>
            )
          )}
        </div>

        {/* ===== Боковая панель: деньги, срок, участники, действие ===== */}
        <aside className="card order-first space-y-4 lg:sticky lg:top-24 lg:order-none">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">{o.price_agreed_kzt ? t("order.agreedPrice") : t("common.budget")}</p>
            <p className="font-display text-3xl font-extrabold">{fmtKzt(o.price_agreed_kzt ?? o.budget_kzt)}</p>
            {o.price_agreed_kzt && o.price_agreed_kzt !== o.budget_kzt && <p className="text-xs text-ink-mute">{t("common.budget")}: {fmtKzt(o.budget_kzt)}</p>}
          </div>
          <dl className={`space-y-2.5 border-t border-slate-100 pt-4 text-sm ${hasActions ? "border-b pb-4" : ""}`}>
            <div className="flex items-center justify-between gap-2"><dt className="inline-flex items-center gap-1.5 text-ink-mute"><IconClock className="h-4 w-4" />{t("common.deadline")}</dt><dd className="font-semibold">{o.deadline}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="text-ink-mute">{t("order.customer")}</dt><dd className="truncate"><Link className="font-semibold text-brand-700 hover:underline" to={`/customers/${o.customer_id}`}>{o.customer_name}</Link></dd></div>
            {o.designer_name && (
              <div className="flex items-center justify-between gap-2"><dt className="text-ink-mute">{t("order.designer")}</dt>
                <dd><Link className="font-semibold text-brand-700 hover:underline" to={`/designers/${o.designer_id}`}>{o.designer_name}</Link></dd></div>
            )}
            {o.revisions_allowed !== null ? (
              <div className="flex items-center justify-between gap-2"><dt className="text-ink-mute">{t("pkg.revisions")}</dt>
                <dd className={`font-semibold ${o.revisions_used >= o.revisions_allowed ? "text-accent-600" : ""}`} data-testid="revisions">{o.revisions_used} {t("pkg.of")} {o.revisions_allowed}</dd></div>
            ) : (
              <div className="flex items-center justify-between gap-2"><dt className="text-ink-mute">{t("common.responses")}</dt><dd className="font-semibold">{o.responses_count}</dd></div>
            )}
          </dl>
          {actions}
        </aside>
      </div>
      {/* Модальное окно — последним в DOM: правильный порядок фокуса и чтения */}
      {paying && <DemoPayment order={o} onClose={() => setPaying(false)} onPaid={(fresh) => { setO(fresh); load(); }} />}
    </div>
  );
}
