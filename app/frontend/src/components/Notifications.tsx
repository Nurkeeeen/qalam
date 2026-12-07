import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Notification } from "../api";
import { useAuth } from "../auth";
import { useI18n, type Key } from "../i18n";
import { IconBell } from "./icons";

const POLL_MS = 20_000;

export function timeAgo(iso: string, lang: string) {
  const sec = Math.max(0, (Date.now() - new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z").getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(lang === "kk" ? "kk" : "ru", { numeric: "auto" });
  if (sec < 60) return rtf.format(0, "minute");
  if (sec < 3600) return rtf.format(-Math.round(sec / 60), "minute");
  if (sec < 86400) return rtf.format(-Math.round(sec / 3600), "hour");
  return rtf.format(-Math.round(sec / 86400), "day");
}

/** Колокольчик в шапке: новые отклики, выбор исполнителя, оплата, смена статуса, сообщения, отзывы. */
export function NotificationBell() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [data, setData] = useState<{ unread: number; items: Notification[] }>({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    if (document.hidden) return; // вкладка в фоне — не дёргаем сервер
    api<{ unread: number; items: Notification[] }>("/api/notifications").then(setData).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    const id = setInterval(load, POLL_MS);
    document.addEventListener("visibilitychange", load);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", load); };
  }, [user, load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!user) return null;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && data.unread > 0) {
      // Список показываем с подсветкой непрочитанных, а на сервере сразу отмечаем прочитанными
      api("/api/notifications/read", { method: "POST" }).then(() => setData((d) => ({ ...d, unread: 0 }))).catch(() => {});
    }
  };

  const text = (n: Notification) => {
    const status = n.status ? t(`status.${n.status}` as Key) : "";
    return t(`notif.${n.kind}` as Key).replace("{a}", n.actor_name).replace("{s}", status);
  };

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={toggle} className="btn-icon relative" aria-expanded={open} aria-haspopup="true"
        aria-label={data.unread ? `${t("notif.title")}: ${data.unread}` : t("notif.title")} data-testid="notif-bell">
        <IconBell className="h-5 w-5" />
        {data.unread > 0 && (
          <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface">
            {data.unread > 9 ? "9+" : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="animate-fade-up fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96" role="menu">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-display font-bold">{t("notif.title")}</p>
          </div>
          {data.items.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-ink-mute">{t("notif.empty")}</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
              {data.items.map((n) => (
                <li key={n.id}>
                  <Link to={n.order_id ? `/orders/${n.order_id}` : "/me/orders"} onClick={() => setOpen(false)} role="menuitem"
                    className={`flex gap-3 px-4 py-3 transition hover:bg-slate-50 ${n.read ? "" : "bg-brand-50/60"}`}>
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-accent-500"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-ink">{text(n)}</span>
                      <span className="block truncate text-xs text-ink-mute">«{n.order_title}» · {timeAgo(n.created_at, lang)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
