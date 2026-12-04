export type Role = "designer" | "customer" | "admin";
export interface User { id: number; email: string; name: string; role: Role; is_blocked: boolean }
export interface DesignerCard {
  id: number; name: string; city: string; categories: string[]; rating_avg: number; rating_count: number;
  min_price_kzt: number | null; cover_url: string | null;
}
export interface Portfolio { id: number; title: string; image_url: string; category: string }
export interface Service { id: number; title: string; category: string; price_kzt: number }
export interface Review { id: number; rating: number; text: string; author_name: string; created_at: string }
export interface DesignerDetail extends DesignerCard { bio: string; portfolio: Portfolio[]; services: Service[]; reviews: Review[] }
export interface Order {
  id: number; title: string; description: string; category: string; budget_kzt: number; deadline: string;
  status: string; paid: boolean; price_agreed_kzt: number | null; customer_id: number; customer_name: string;
  designer_id: number | null; designer_name: string | null; responses_count: number; created_at: string;
}
export interface OrderResponse { id: number; designer_id: number; designer_name: string; designer_rating: number; message: string; price_kzt: number; created_at: string }
export interface Message { id: number; author_id: number; author_name: string; text: string; created_at: string }
export interface Attachment { id: number; filename: string; size: number; uploader_id: number; created_at: string }
export interface Match { designer_id: number; name: string; score: number; reason: string }

const BASE = import.meta.env.VITE_API_URL ?? "";
/** Демо-сборка без сервера (vite build --mode demo): запросы обрабатывает эмулятор API в браузере. */
export const DEMO = import.meta.env.MODE === "demo";
const doFetch: (url: string, init?: RequestInit) => Promise<Response> = DEMO
  ? async (url, init) => (await import("./demo/mockApi")).mockFetch(url, init)
  : (url, init) => fetch(url, init);

// Токен в памяти — запасной путь, если localStorage недоступен (приватный режим, sandbox-iframe)
let memToken: string | null | undefined;

function token(): string | null {
  if (memToken !== undefined) return memToken;
  try { return localStorage.getItem("qalam.token"); } catch { return null; }
}

export function setToken(tok: string | null) {
  memToken = tok;
  try {
    if (tok) localStorage.setItem("qalam.token", tok);
    else localStorage.removeItem("qalam.token");
  } catch { /* хранилище недоступно — токен живёт до закрытия вкладки */ }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(path: string, opts: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(opts.headers as Record<string, string>) };
  const tk = token();
  if (tk) headers.Authorization = `Bearer ${tk}`;
  let body = opts.body;
  if (opts.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.json);
  }
  const res = await doFetch(BASE + path, { ...opts, headers, body });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const data = await res.json();
      msg = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
    } catch { /* тело не JSON */ }
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function downloadFile(orderId: number, f: Attachment) {
  if (DEMO) return; // в демо-сборке содержимое файлов не хранится
  const res = await fetch(`${BASE}/api/orders/${orderId}/files/${f.id}`, { headers: { Authorization: `Bearer ${token()}` } });
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = f.filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
