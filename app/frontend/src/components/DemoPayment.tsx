import { useEffect, useState } from "react";
import { api, type Order } from "../api";
import { fmtKzt, useI18n } from "../i18n";

type Method = "kaspi" | "card" | "halyk";
type Step = "choose" | "form" | "processing" | "success";

/**
 * ДЕМО-оплата (ADR-002). Реквизиты карты живут только в состоянии этого компонента:
 * не отправляются на сервер, не пишутся в localStorage и стираются при закрытии.
 * На backend уходит только способ оплаты: POST /api/orders/{id}/demo-payment {method}.
 */
export default function DemoPayment({ order, onClose, onPaid }: { order: Order; onClose: () => void; onPaid: (o: Order) => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>("choose");
  const [method, setMethod] = useState<Method>("kaspi");
  const [card, setCard] = useState({ number: "", exp: "", cvc: "" });
  const [error, setError] = useState<string | null>(null);
  const amount = order.price_agreed_kzt ?? order.budget_kzt;

  useEffect(() => () => setCard({ number: "", exp: "", cvc: "" }), []);

  const pay = async () => {
    setCard({ number: "", exp: "", cvc: "" }); // стираем данные до любой сетевой операции
    setStep("processing");
    setError(null);
    await new Promise((r) => setTimeout(r, 2000));
    try {
      await api(`/api/orders/${order.id}/demo-payment`, { method: "POST", json: { method } });
      const fresh = await api<Order>(`/api/orders/${order.id}`);
      setStep("success");
      onPaid(fresh);
    } catch (e) {
      setError((e as Error).message);
      setStep("choose");
    }
  };

  const digits = (s: string, n: number) => s.replace(/\D/g, "").slice(0, n);
  const cardValid = card.number.length >= 16 && card.exp.length === 4 && card.cvc.length === 3;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="pay-title">
      <div className="w-full max-w-md animate-fade-up overflow-hidden rounded-t-3xl bg-surface shadow-lift sm:rounded-3xl">
        <div className="bg-amber-100 px-5 py-2 text-center text-sm font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200" data-testid="demo-banner">
          ⚠ {t("pay.demoBanner")}
        </div>
        <div className="space-y-4 p-6">
          <div className="flex items-baseline justify-between">
            <h2 id="pay-title" className="text-lg font-semibold">{t("pay.title")}</h2>
            <span className="text-lg font-bold">{fmtKzt(amount)}</span>
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}

          {step === "choose" && (
            <>
              <p className="text-sm text-slate-600">{t("pay.choose")}</p>
              <div className="grid grid-cols-3 gap-2">
                {(["kaspi", "card", "halyk"] as Method[]).map((m) => (
                  <button key={m} onClick={() => setMethod(m)}
                    aria-pressed={method === m}
                    className={`min-h-16 rounded-2xl border-2 px-2 py-3 text-sm font-semibold transition ${method === m ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"}`}>
                    {m === "kaspi" ? <span className="text-rose-600">Kaspi</span> : m === "halyk" ? <span className="text-emerald-700 dark:text-emerald-300">Halyk</span> : "💳 " + t("pay.card")}
                  </button>
                ))}
              </div>
              <button className="btn-primary btn-lg w-full" onClick={() => setStep("form")}>{t("pay.next")} →</button>
            </>
          )}

          {step === "form" && method === "kaspi" && (
            <div className="space-y-3 text-center">
              <div className="mx-auto grid h-40 w-40 grid-cols-8 gap-0.5 rounded-lg border p-2" aria-hidden>
                {Array.from({ length: 64 }, (_, i) => (
                  <div key={i} className={((i * 7) % 5) % 2 ? "bg-night" : "bg-white"} />
                ))}
              </div>
              <p className="text-sm text-slate-600">{t("pay.kaspiQr")}</p>
              <button className="btn-primary w-full" onClick={pay}>{t("pay.payBtn")}</button>
            </div>
          )}

          {step === "form" && method !== "kaspi" && (
            <form className="space-y-3" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (cardValid) pay(); }}>
              <div>
                <label className="label" htmlFor="cc">{t("pay.cardNumber")}</label>
                <input id="cc" className="input font-mono" inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000 0000"
                  value={card.number.replace(/(.{4})/g, "$1 ").trim()} onChange={(e) => setCard({ ...card, number: digits(e.target.value, 16) })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="exp">{t("pay.expiry")}</label>
                  <input id="exp" className="input font-mono" inputMode="numeric" autoComplete="off" placeholder="12/29"
                    value={card.exp.length > 2 ? card.exp.slice(0, 2) + "/" + card.exp.slice(2) : card.exp}
                    onChange={(e) => setCard({ ...card, exp: digits(e.target.value, 4) })} />
                </div>
                <div>
                  <label className="label" htmlFor="cvc">{t("pay.cvc")}</label>
                  <input id="cvc" className="input font-mono" type="password" inputMode="numeric" autoComplete="off" placeholder="•••"
                    value={card.cvc} onChange={(e) => setCard({ ...card, cvc: digits(e.target.value, 3) })} />
                </div>
              </div>
              <p className="text-xs text-slate-500">{t("pay.noDataNote")}</p>
              <button type="submit" className="btn-primary w-full" disabled={!cardValid}>{t("pay.payBtn")} {fmtKzt(amount)}</button>
            </form>
          )}

          {step === "processing" && (
            <div className="flex flex-col items-center gap-3 py-6" role="status">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-500" />
              <p className="text-sm">{t("pay.processing")}</p>
            </div>
          )}

          {step === "success" && (
            <div className="space-y-2 py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300">✓</div>
              <p className="text-lg font-semibold">{t("pay.success")}</p>
              <p className="text-sm text-slate-600">{t("pay.successNote")}</p>
            </div>
          )}

          {step !== "processing" && (
            <button className="btn-ghost w-full" onClick={onClose}>{t("pay.close")}</button>
          )}
        </div>
      </div>
    </div>
  );
}
