export type Role = "designer" | "customer" | "admin";
export interface User { id: number; email: string; name: string; role: Role; is_blocked: boolean }
export interface DesignerCard {
  id: number; name: string; city: string; categories: string[]; rating_avg: number; rating_count: number;
  min_price_kzt: number | null; cover_url: string | null;
  level: Level; completed_orders: number;
}
export type Level = "new" | "level1" | "level2" | "top";
export type Tier = "basic" | "standard" | "premium";
export interface Package { id: number; tier: Tier; price_kzt: number; delivery_days: number; revisions: number; includes: string }
export interface Portfolio { id: number; title: string; image_url: string; category: string; description: string }
export interface Service { id: number; title: string; category: string; price_kzt: number; packages: Package[] }
export interface Review { id: number; rating: number; text: string; author_name: string; created_at: string }
export interface DesignerDetail extends DesignerCard {
  bio: string; portfolio: Portfolio[]; services: Service[]; reviews: Review[];
  member_since: string; rating_breakdown: Record<string, number>; on_time_pct: number | null; response_hours: number | null;
}
export interface Order {
  id: number; title: string; description: string; category: string; budget_kzt: number; deadline: string;
  status: string; paid: boolean; price_agreed_kzt: number | null; customer_id: number; customer_name: string;
  designer_id: number | null; designer_name: string | null; responses_count: number; created_at: string;
  package_tier: Tier | null; revisions_allowed: number | null; revisions_used: number;
}
export interface OrderResponse { id: number; designer_id: number; designer_name: string; designer_rating: number; message: string; price_kzt: number; created_at: string }
export interface Message { id: number; author_id: number; author_name: string; text: string; created_at: string }
export interface Attachment { id: number; filename: string; size: number; uploader_id: number; created_at: string }
export interface Match { designer_id: number; name: string; score: number; reason: string }
export type FavKind = "designer" | "order";
export interface Favorite { kind: FavKind; target_id: number }
export interface Notification {
  id: number; kind: "response" | "accepted" | "paid" | "status" | "message" | "review" | "direct"; order_id: number | null;
  order_title: string; actor_name: string; status: string; read: boolean; created_at: string;
}
export interface CustomerProfile {
  id: number; name: string; member_since: string; orders_total: number; orders_completed: number;
  rating_avg: number; rating_count: number; reviews: Review[]; open_orders: Order[];
}

const BASE = import.meta.env.VITE_API_URL ?? "";

export function token(): string | null {
  try { return localStorage.getItem("qalam.token"); } catch { return null; }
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
  const res = await fetch(BASE + path, { ...opts, headers, body });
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
  const res = await fetch(`${BASE}/api/orders/${orderId}/files/${f.id}`, { headers: { Authorization: `Bearer ${token()}` } });
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = f.filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Адрес WebSocket того же хоста (через Vite-прокси в разработке и nginx в Docker). */
export function wsUrl(path: string) {
  const base = BASE ? new URL(BASE) : window.location;
  return `${base.protocol === "https:" ? "wss:" : "ws:"}//${base.host}${path}`;
}
