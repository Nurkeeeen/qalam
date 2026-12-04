/**
 * Демо-сборка без сервера (vite build --mode demo): эмуляция REST API FastAPI прямо в браузере.
 *
 * Логика повторяет app/backend/qalam/routers/*.py, данные — app/backend/qalam/seed.py
 * (все люди, компании и отзывы вымышлены). Состояние живёт в памяти вкладки и, если
 * доступно, в localStorage этого браузера; на сервер ничего не уходит.
 * Реквизиты карты демо-оплаты сюда не попадают — как и в настоящем API, приходит только способ оплаты.
 */

type Role = "designer" | "customer" | "admin";
interface DUser { id: number; email: string; password: string; name: string; role: Role; is_blocked: boolean }
interface DProfile { user_id: number; bio: string; city: string; categories: string[]; rating_avg: number; rating_count: number }
interface DPortfolio { id: number; designer_id: number; title: string; image_url: string; category: string }
interface DService { id: number; designer_id: number; title: string; category: string; price_kzt: number }
interface DOrder {
  id: number; customer_id: number; title: string; description: string; category: string; budget_kzt: number;
  deadline: string; status: string; paid: boolean; price_agreed_kzt: number | null; designer_id: number | null; created_at: string;
}
interface DResponse { id: number; order_id: number; designer_id: number; message: string; price_kzt: number; created_at: string }
interface DMessage { id: number; order_id: number; author_id: number; text: string; created_at: string }
interface DFile { id: number; order_id: number; uploader_id: number; filename: string; size: number; created_at: string }
interface DReview { id: number; order_id: number; author_id: number; designer_id: number; rating: number; text: string; created_at: string }
interface DPayment { id: number; order_id: number; method: string; amount_kzt: number }
interface DB {
  v: number; seq: number; users: DUser[]; profiles: DProfile[]; portfolio: DPortfolio[]; services: DService[];
  orders: DOrder[]; responses: DResponse[]; messages: DMessage[]; files: DFile[]; reviews: DReview[]; payments: DPayment[];
}

const KEY = "qalam.demo.db";
const VERSION = 1;
const DEMO_PASSWORD = "demo12345";
export const CATEGORIES = ["branding", "logo", "social", "menu", "packaging", "web", "illustration"];

const DESIGNERS: [string, string, string[], string, [string, string, number][]][] = [
  ["Айгерим С.", "Алматы", ["branding", "logo"], "Делаю фирменный стиль для кофеен и пекарен. 4 года в брендинге.",
    [["Логотип", "logo", 35000], ["Фирменный стиль под ключ", "branding", 150000]]],
  ["Дамир К.", "Астана", ["social"], "Сторис и посты для Instagram-магазинов, шаблоны в Figma/Canva.",
    [["Пакет из 10 сторис", "social", 20000], ["Оформление профиля Instagram", "social", 45000]]],
  ["Жанель Т.", "Шымкент", ["menu", "packaging"], "Меню для кафе и ресторанов, этикетки для локальных брендов.",
    [["Меню на 2 страницы", "menu", 30000], ["Этикетка", "packaging", 40000]]],
  ["Ерлан М.", "Алматы", ["web"], "Лендинги и интерфейсы, Figma + Tilda.", [["Лендинг (дизайн)", "web", 120000]]],
  ["Алия Б.", "Караганда", ["illustration", "social"], "Иллюстрации и персонажи для брендов, открытки.",
    [["Иллюстрация", "illustration", 25000], ["Маскот бренда", "illustration", 90000]]],
  ["Нурсултан Е.", "Астана", ["logo", "branding"], "Студент-дизайнер, логотипы для стартапов и ИП.",
    [["Логотип (3 варианта)", "logo", 15000]]],
  ["Мадина Ж.", "Актобе", ["packaging", "branding"], "Упаковка для handmade и косметики.",
    [["Дизайн коробки", "packaging", 60000], ["Наклейки на банки", "packaging", 18000]]],
  ["Арман Р.", "Алматы", ["menu", "social"], "Меню, прайсы и SMM-креативы для кофеен.",
    [["Меню + прайс на стену", "menu", 28000], ["10 постов", "social", 25000]]],
];
const CUSTOMERS: [string, string][] = [
  ["Кофейня «Тестовая»", "customer1@qalam.demo"], ["Магазин «Демо-шоп»", "customer2@qalam.demo"], ["ИП Пример", "customer3@qalam.demo"],
];

const nowIso = () => new Date().toISOString();
function localDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function seed(): DB {
  const db: DB = { v: VERSION, seq: 0, users: [], profiles: [], portfolio: [], services: [], orders: [], responses: [],
    messages: [], files: [], reviews: [], payments: [] };
  const id = () => ++db.seq;
  const user = (email: string, name: string, role: Role) => {
    const u: DUser = { id: db.users.length + 1, email, password: DEMO_PASSWORD, name, role, is_blocked: false };
    db.users.push(u);
    return u;
  };
  user("admin@qalam.demo", "Модератор", "admin");
  const d = DESIGNERS.map(([name, city, cats, bio, services], i) => {
    const u = user(`designer${i + 1}@qalam.demo`, name, "designer");
    db.profiles.push({ user_id: u.id, bio, city, categories: [...cats], rating_avg: 0, rating_count: 0 });
    [...cats, ...cats].forEach((c, k) =>
      db.portfolio.push({ id: id(), designer_id: u.id, title: `Работа ${k + 1}`, image_url: `placeholder:${c}:${(i + 1) * 10 + k + 1}`, category: c }));
    services.forEach(([title, category, price_kzt]) => db.services.push({ id: id(), designer_id: u.id, title, category, price_kzt }));
    return u;
  });
  const [c1, c2, c3] = CUSTOMERS.map(([name, email]) => user(email, name, "customer"));
  const t0 = Date.now();
  const order = (o: Partial<DOrder> & Pick<DOrder, "customer_id" | "title" | "description" | "category" | "budget_kzt" | "deadline">, n: number): DOrder => {
    const full: DOrder = { id: db.orders.length + 1, status: "open", paid: false, price_agreed_kzt: null, designer_id: null,
      created_at: new Date(t0 - (10 - n) * 3600_000).toISOString(), ...o };
    db.orders.push(full);
    return full;
  };
  const o = [
    order({ customer_id: c1.id, title: "Логотип и вывеска для кофейни",
      description: "Открываем кофейню в Астане, нужен логотип в тёплых тонах и макет вывески. Есть референсы.",
      category: "logo", budget_kzt: 50000, deadline: localDate(14) }, 1),
    order({ customer_id: c2.id, title: "Сторис для запуска коллекции",
      description: "Нужно 15 сторис для Instagram-магазина одежды к запуску новой коллекции, шаблоны в Canva.",
      category: "social", budget_kzt: 30000, deadline: localDate(7) }, 2),
    order({ customer_id: c3.id, title: "Этикетка для мёда", description: "Этикетка на банку 0,5 л, казахский и русский язык, натуральный стиль.",
      category: "packaging", budget_kzt: 40000, deadline: localDate(21) }, 3),
    order({ customer_id: c1.id, title: "Меню для летней веранды", description: "Меню на 2 страницы, kk/ru, формат А4, печать.",
      category: "menu", budget_kzt: 35000, deadline: localDate(10), designer_id: d[2].id, price_agreed_kzt: 30000, status: "in_progress", paid: true }, 4),
    order({ customer_id: c2.id, title: "Оформление профиля Instagram", description: "Обложки highlights и 9 постов-сетка для магазина.",
      category: "social", budget_kzt: 50000, deadline: localDate(-5), designer_id: d[1].id, price_agreed_kzt: 45000, status: "completed", paid: true }, 5),
    order({ customer_id: c3.id, title: "Логотип для ИП", description: "Простой логотип для ИП по ремонту техники.",
      category: "logo", budget_kzt: 20000, deadline: localDate(-12), designer_id: d[5].id, price_agreed_kzt: 15000, status: "completed", paid: true }, 6),
  ];
  const resp = (order_id: number, designer_id: number, message: string, price_kzt: number) =>
    db.responses.push({ id: id(), order_id, designer_id, message, price_kzt, created_at: nowIso() });
  resp(o[0].id, d[0].id, "Сделаю 3 варианта, срок 7 дней.", 45000);
  resp(o[0].id, d[5].id, "Есть похожие работы, посмотрите портфолио.", 25000);
  resp(o[1].id, d[1].id, "Шаблоны в Canva, 2 правки.", 28000);
  for (const x of o.slice(3)) {
    db.payments.push({ id: id(), order_id: x.id, method: "kaspi", amount_kzt: x.price_agreed_kzt! });
    db.messages.push({ id: id(), order_id: x.id, author_id: x.customer_id, text: "Здравствуйте! Отправляю референсы.", created_at: x.created_at });
    db.messages.push({ id: id(), order_id: x.id, author_id: x.designer_id!, text: "Спасибо, приступаю.", created_at: x.created_at });
  }
  db.reviews.push({ id: id(), order_id: o[4].id, author_id: c2.id, designer_id: d[1].id, rating: 5, text: "Демо-отзыв: всё вовремя.", created_at: nowIso() });
  db.reviews.push({ id: id(), order_id: o[5].id, author_id: c3.id, designer_id: d[5].id, rating: 4, text: "Демо-отзыв: одна правка.", created_at: nowIso() });
  Object.assign(db.profiles.find((p) => p.user_id === d[1].id)!, { rating_avg: 5, rating_count: 1 });
  Object.assign(db.profiles.find((p) => p.user_id === d[5].id)!, { rating_avg: 4, rating_count: 1 });
  return db;
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DB;
      if (db.v === VERSION) return db;
    }
  } catch { /* хранилище недоступно — работаем в памяти */ }
  return seed();
}
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* только в памяти */ }
}

export function resetDemo() {
  db = seed();
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem("qalam.token");
  } catch { /* нет хранилища */ }
}

// ---------- помощники ----------
class Res { constructor(public status: number, public data?: unknown) {} }
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const fail = (status: number, msg: string): never => { throw new HttpError(status, msg); };
const nextId = () => ++db.seq;

function currentUser(headers: Record<string, string>): DUser | null {
  const m = /^Bearer demo\.(\d+)$/.exec(headers.Authorization ?? headers.authorization ?? "");
  const u = m ? db.users.find((x) => x.id === Number(m[1])) : undefined;
  return u && !u.is_blocked ? u : null;
}
const userOut = (u: DUser) => ({ id: u.id, email: u.email, name: u.name, role: u.role, is_blocked: u.is_blocked });
const nameOf = (id: number | null) => (id == null ? null : db.users.find((u) => u.id === id)?.name ?? "—");
const profileOf = (id: number) => db.profiles.find((p) => p.user_id === id);
const minPrice = (id: number) => {
  const prices = db.services.filter((s) => s.designer_id === id).map((s) => s.price_kzt);
  return prices.length ? Math.min(...prices) : null;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

function card(p: DProfile) {
  const pf = db.portfolio.filter((x) => x.designer_id === p.user_id);
  return { id: p.user_id, name: nameOf(p.user_id)!, city: p.city, categories: p.categories, rating_avg: round2(p.rating_avg),
    rating_count: p.rating_count, min_price_kzt: minPrice(p.user_id), cover_url: pf[0]?.image_url ?? null };
}
const activeProfiles = () => db.profiles.filter((p) => !db.users.find((u) => u.id === p.user_id)?.is_blocked);

function designerDetail(id: number) {
  const p = activeProfiles().find((x) => x.user_id === id) ?? fail(404, "Дизайнер не найден");
  return {
    ...card(p), bio: p.bio,
    portfolio: db.portfolio.filter((x) => x.designer_id === id).map(({ id, title, image_url, category }) => ({ id, title, image_url, category })),
    services: db.services.filter((x) => x.designer_id === id).map(({ id, title, category, price_kzt }) => ({ id, title, category, price_kzt })),
    reviews: db.reviews.filter((r) => r.designer_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((r) => ({ id: r.id, rating: r.rating, text: r.text, author_name: nameOf(r.author_id), created_at: r.created_at })),
  };
}

function orderOut(o: DOrder) {
  return { ...o, customer_name: nameOf(o.customer_id), designer_name: nameOf(o.designer_id),
    responses_count: db.responses.filter((r) => r.order_id === o.id).length };
}
const byNewest = (a: DOrder, b: DOrder) => b.created_at.localeCompare(a.created_at);
const getOrder = (id: number) => db.orders.find((o) => o.id === id) ?? fail(404, "Заказ не найден");
function ensureParticipant(o: DOrder, u: DUser) {
  if (u.role !== "admin" && u.id !== o.customer_id && u.id !== o.designer_id) fail(403, "Доступ только для участников заказа");
}
function need(u: DUser | null, role?: Role): DUser {
  if (!u) return fail(401, "Требуется вход");
  if (role && u.role !== role) fail(403, "Недостаточно прав");
  return u;
}
function str(v: unknown, field: string, min: number, max: number): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length < min || s.length > max) fail(422, `Поле «${field}»: длина от ${min} до ${max} символов`);
  return s;
}
function int(v: unknown, field: string, max = 10_000_000): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0 || n > max) fail(422, `Поле «${field}»: целое число от 1 до ${max}`);
  return n;
}

const TRANSITIONS: Record<string, "designer" | "customer"> = {
  "in_progress>review": "designer", "review>completed": "customer", "review>in_progress": "customer", "open>cancelled": "customer",
};

const KEYWORDS: Record<string, string[]> = {
  logo: ["логотип", "лого", "logo", "логотипі", "знак", "эмблем"],
  branding: ["брендинг", "фирменный стиль", "айдентик", "бренд", "brandbook", "брендбук", "фирменн", "стиль"],
  social: ["сторис", "stories", "instagram", "инстаграм", "пост", "соцсет", "reels", "рилс", "баннер для", "smm", "highlights"],
  menu: ["меню", "мәзір", "прайс кофейни", "барн", "винн", "карта напитков"],
  packaging: ["упаковк", "этикетк", "коробк", "қаптама", "пакет", "наклейк", "стикер на банк"],
  web: ["сайт", "лендинг", "landing", "веб", "ui", "ux", "интерфейс", "приложени", "tilda", "figma"],
  illustration: ["иллюстрац", "рисунок", "персонаж", "маскот", "сурет", "открытк", "раскраск", "комикс"],
};
function categorize(text: string): string {
  const t = text.toLowerCase();
  let best = "branding", bestScore = 0;
  for (const [c, kws] of Object.entries(KEYWORDS)) {
    const s = kws.reduce((acc, k) => acc + t.split(k).length - 1, 0);
    if (s > bestScore) { best = c; bestScore = s; }
  }
  return best;
}

// ---------- маршруты ----------
type Body = Record<string, unknown>;
interface Req { method: string; path: string; query: URLSearchParams; body: Body; form: FormData | null; user: DUser | null }
type Handler = (r: Req, m: string[]) => unknown;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, pattern: string, h: Handler) =>
  routes.push([method, new RegExp("^" + pattern.replace(/:\w+/g, "(\\d+)") + "$"), h]);

on("GET", "/api/health", () => ({ status: "ok" }));
on("GET", "/api/categories", () => CATEGORIES);

// auth
on("POST", "/api/auth/register", ({ body }) => {
  const email = str(body.email, "email", 3, 254).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(422, "Некорректный email");
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 8) fail(422, "Пароль должен быть не короче 8 символов");
  const name = str(body.name, "Имя", 2, 120);
  const role = body.role === "designer" ? "designer" : body.role === "customer" ? "customer" : fail(422, "Неверная роль");
  if (body.consent !== true) fail(422, "Нужно согласие на обработку персональных данных");
  if (db.users.some((u) => u.email === email)) fail(409, "Email уже зарегистрирован");
  const u: DUser = { id: db.users.length + 1, email, password, name, role, is_blocked: false };
  db.users.push(u);
  if (role === "designer") db.profiles.push({ user_id: u.id, bio: "", city: "", categories: [], rating_avg: 0, rating_count: 0 });
  return new Res(201, { access_token: `demo.${u.id}`, token_type: "bearer", user: userOut(u) });
});
on("POST", "/api/auth/login", ({ body }) => {
  const email = String(body.email ?? "").toLowerCase();
  const u = db.users.find((x) => x.email === email);
  if (!u || u.password !== body.password) fail(401, "Неверный email или пароль");
  if (u!.is_blocked) fail(403, "Аккаунт заблокирован");
  return { access_token: `demo.${u!.id}`, token_type: "bearer", user: userOut(u!) };
});
on("GET", "/api/auth/me", ({ user }) => userOut(need(user)));
on("DELETE", "/api/auth/me", ({ user, body }) => {
  const u = need(user);
  if (body.password !== u.password) fail(403, "Неверный пароль");
  if (u.role === "admin") fail(400, "Аккаунт администратора удаляется вручную");
  db.portfolio = db.portfolio.filter((x) => x.designer_id !== u.id);
  db.services = db.services.filter((x) => x.designer_id !== u.id);
  const p = profileOf(u.id);
  if (p) Object.assign(p, { bio: "", city: "", categories: [] });
  db.messages.forEach((m) => { if (m.author_id === u.id) m.text = "[сообщение удалено пользователем]"; });
  db.reviews.forEach((r) => { if (r.author_id === u.id) r.text = ""; });
  db.files = db.files.filter((f) => f.uploader_id !== u.id);
  db.orders.forEach((o) => { if (o.customer_id === u.id && o.status === "open") o.status = "cancelled"; });
  Object.assign(u, { email: `deleted-${u.id}@deleted.invalid`, name: "Удалённый пользователь", password: crypto.randomUUID(), is_blocked: true });
  return new Res(204);
});

// designers
on("GET", "/api/designers", ({ query }) => {
  const q = query.get("q")?.toLowerCase(), category = query.get("category");
  const priceMax = query.get("price_max") ? Number(query.get("price_max")) : null;
  const ratingMin = query.get("rating_min") ? Number(query.get("rating_min")) : null;
  const out = activeProfiles().filter((p) => {
    if (category && !p.categories.includes(category)) return false;
    if (ratingMin != null && p.rating_avg < ratingMin) return false;
    const mp = minPrice(p.user_id);
    if (priceMax != null && (mp == null || mp > priceMax)) return false;
    if (q) {
      const hay = [nameOf(p.user_id), p.bio, p.city, ...db.services.filter((s) => s.designer_id === p.user_id).map((s) => s.title)].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).map(card);
  if (query.get("sort") === "price") out.sort((a, b) => (a.min_price_kzt ?? Infinity) - (b.min_price_kzt ?? Infinity));
  else out.sort((a, b) => b.rating_avg - a.rating_avg || b.rating_count - a.rating_count);
  return out;
});
on("GET", "/api/designers/:id", (_r, [id]) => designerDetail(Number(id)));
const myProfile = (u: DUser) => {
  let p = profileOf(u.id);
  if (!p) { p = { user_id: u.id, bio: "", city: "", categories: [], rating_avg: 0, rating_count: 0 }; db.profiles.push(p); }
  return p;
};
on("PUT", "/api/designers/me/profile", ({ user, body }) => {
  const u = need(user, "designer");
  const p = myProfile(u);
  p.bio = String(body.bio ?? "").slice(0, 2000);
  p.city = String(body.city ?? "").slice(0, 80);
  p.categories = [...new Set((Array.isArray(body.categories) ? body.categories : []).filter((c): c is string => CATEGORIES.includes(c as string)))];
  return designerDetail(u.id);
});
on("POST", "/api/designers/me/portfolio", ({ user, body }) => {
  const u = need(user, "designer");
  myProfile(u);
  const category = CATEGORIES.includes(body.category as string) ? (body.category as string) : fail(422, "Неверная категория");
  const item = { id: nextId(), designer_id: u.id, title: str(body.title, "Название", 1, 160), image_url: String(body.image_url ?? "").slice(0, 500), category };
  db.portfolio.push(item);
  return new Res(201, item);
});
on("DELETE", "/api/designers/me/portfolio/:id", ({ user }, [id]) => {
  const u = need(user, "designer");
  const item = db.portfolio.find((x) => x.id === Number(id) && x.designer_id === u.id) ?? fail(404, "Работа не найдена");
  db.portfolio = db.portfolio.filter((x) => x !== item);
  return new Res(204);
});
on("POST", "/api/designers/me/services", ({ user, body }) => {
  const u = need(user, "designer");
  myProfile(u);
  const category = CATEGORIES.includes(body.category as string) ? (body.category as string) : fail(422, "Неверная категория");
  const s = { id: nextId(), designer_id: u.id, title: str(body.title, "Название", 1, 160), category, price_kzt: int(body.price_kzt, "Цена") };
  db.services.push(s);
  return new Res(201, s);
});
on("DELETE", "/api/designers/me/services/:id", ({ user }, [id]) => {
  const u = need(user, "designer");
  const s = db.services.find((x) => x.id === Number(id) && x.designer_id === u.id) ?? fail(404, "Услуга не найдена");
  db.services = db.services.filter((x) => x !== s);
  return new Res(204);
});

// ai
on("POST", "/api/ai/categorize", ({ body }) => ({ category: categorize(str(body.text, "Текст", 3, 5000)), method: "baseline" }));
on("GET", "/api/ai/match/:id", ({ query }, [id]) => {
  const o = getOrder(Number(id));
  const limit = Number(query.get("limit") ?? 5);
  return activeProfiles().map((p) => {
    const svc = db.services.filter((s) => s.designer_id === p.user_id);
    const catMatch = p.categories.includes(o.category);
    const same = svc.filter((s) => s.category === o.category).map((s) => s.price_kzt);
    const prices = same.length ? same : svc.map((s) => s.price_kzt);
    const inBudget = prices.length > 0 && Math.min(...prices) <= o.budget_kzt;
    const score = (catMatch ? 0.5 : 0) + 0.3 * (p.rating_avg / 5) + (inBudget ? 0.2 : 0);
    const reasons = [catMatch && "категория совпадает", inBudget && "цена в бюджете",
      p.rating_count && `рейтинг ${p.rating_avg.toFixed(1)} (${p.rating_count})`].filter(Boolean);
    return { designer_id: p.user_id, name: nameOf(p.user_id), score: Math.round(score * 1000) / 1000, reason: reasons.join(", ") || "—" };
  }).sort((a, b) => b.score - a.score).slice(0, limit);
});

// orders
on("GET", "/api/orders", ({ query }) => {
  if ((query.get("status") ?? "open") !== "open") fail(400, "Публично доступны только открытые заказы");
  const category = query.get("category"), q = query.get("q")?.toLowerCase();
  const budgetMin = query.get("budget_min") ? Number(query.get("budget_min")) : null;
  return db.orders.filter((o) => o.status === "open" && (!category || o.category === category) &&
    (budgetMin == null || o.budget_kzt >= budgetMin) && (!q || (o.title + " " + o.description).toLowerCase().includes(q)))
    .sort(byNewest).map(orderOut);
});
on("GET", "/api/orders/mine", ({ user }) => {
  const u = need(user);
  const responded = new Set(db.responses.filter((r) => r.designer_id === u.id).map((r) => r.order_id));
  return db.orders.filter((o) => u.role === "admin" || (u.role === "customer" ? o.customer_id === u.id : o.designer_id === u.id || responded.has(o.id)))
    .sort(byNewest).map(orderOut);
});
on("POST", "/api/orders", ({ user, body }) => {
  const u = need(user, "customer");
  const category = CATEGORIES.includes(body.category as string) ? (body.category as string) : fail(422, "Неверная категория");
  const deadline = typeof body.deadline === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.deadline) ? body.deadline : fail(422, "Укажите срок");
  const o: DOrder = { id: db.orders.length + 1, customer_id: u.id, title: str(body.title, "Название", 3, 160),
    description: str(body.description, "Описание", 10, 5000), category, budget_kzt: int(body.budget_kzt, "Бюджет"), deadline,
    status: "open", paid: false, price_agreed_kzt: null, designer_id: null, created_at: nowIso() };
  db.orders.push(o);
  return new Res(201, orderOut(o));
});
on("GET", "/api/orders/:id", (_r, [id]) => orderOut(getOrder(Number(id))));
on("GET", "/api/orders/:id/responses", ({ user }, [id]) => {
  const u = need(user), o = getOrder(Number(id));
  return db.responses.filter((r) => r.order_id === o.id && (u.id === o.customer_id || u.role === "admin" || r.designer_id === u.id))
    .map((r) => ({ id: r.id, designer_id: r.designer_id, designer_name: nameOf(r.designer_id), designer_rating: round2(profileOf(r.designer_id)?.rating_avg ?? 0),
      message: r.message, price_kzt: r.price_kzt, created_at: r.created_at }));
});
on("POST", "/api/orders/:id/responses", ({ user, body }, [id]) => {
  const u = need(user, "designer"), o = getOrder(Number(id));
  if (o.status !== "open") fail(409, "Заказ уже не принимает отклики");
  if (db.responses.some((r) => r.order_id === o.id && r.designer_id === u.id)) fail(409, "Вы уже откликнулись на этот заказ");
  const r = { id: nextId(), order_id: o.id, designer_id: u.id, message: str(body.message, "Сообщение", 5, 2000), price_kzt: int(body.price_kzt, "Цена"), created_at: nowIso() };
  db.responses.push(r);
  return new Res(201, { ...r, designer_name: u.name, designer_rating: profileOf(u.id)?.rating_avg ?? 0 });
});
on("POST", "/api/orders/:id/responses/:rid/accept", ({ user }, [id, rid]) => {
  const u = need(user, "customer"), o = getOrder(Number(id));
  if (o.customer_id !== u.id) fail(403, "Это не ваш заказ");
  if (o.status !== "open") fail(409, "Исполнитель уже выбран");
  const r = db.responses.find((x) => x.id === Number(rid) && x.order_id === o.id) ?? fail(404, "Отклик не найден");
  Object.assign(o, { designer_id: r.designer_id, price_agreed_kzt: r.price_kzt, status: "awaiting_payment" });
  return orderOut(o);
});
on("POST", "/api/orders/:id/demo-payment", ({ user, body }, [id]) => {
  const u = need(user, "customer"), o = getOrder(Number(id));
  if (o.customer_id !== u.id) fail(403, "Это не ваш заказ");
  if (o.status !== "awaiting_payment") fail(409, "Заказ не ожидает оплаты");
  const method = ["kaspi", "card", "halyk"].includes(body.method as string) ? (body.method as string) : fail(422, "Неверный способ оплаты");
  const amount = o.price_agreed_kzt ?? o.budget_kzt;
  db.payments.push({ id: nextId(), order_id: o.id, method, amount_kzt: amount });
  Object.assign(o, { paid: true, status: "in_progress" });
  return { order_id: o.id, method, amount_kzt: amount, status: o.status };
});
on("POST", "/api/orders/:id/status", ({ user, body }, [id]) => {
  const u = need(user), o = getOrder(Number(id));
  const who = TRANSITIONS[`${o.status}>${body.status}`] ?? fail(409, `Переход ${o.status} → ${body.status} недопустим`);
  if (u.id !== (who === "customer" ? o.customer_id : o.designer_id)) fail(403, "Это действие недоступно вашей роли");
  o.status = String(body.status);
  return orderOut(o);
});
on("GET", "/api/orders/:id/messages", ({ user }, [id]) => {
  const u = need(user), o = getOrder(Number(id));
  ensureParticipant(o, u);
  return db.messages.filter((m) => m.order_id === o.id).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id)
    .map((m) => ({ id: m.id, author_id: m.author_id, author_name: nameOf(m.author_id), text: m.text, created_at: m.created_at }));
});
on("POST", "/api/orders/:id/messages", ({ user, body }, [id]) => {
  const u = need(user), o = getOrder(Number(id));
  ensureParticipant(o, u);
  if (o.designer_id == null) fail(409, "Чат открывается после выбора исполнителя");
  const m = { id: nextId(), order_id: o.id, author_id: u.id, text: str(body.text, "Сообщение", 1, 4000), created_at: nowIso() };
  db.messages.push(m);
  return new Res(201, { ...m, author_name: u.name });
});
on("GET", "/api/orders/:id/files", ({ user }, [id]) => {
  const u = need(user), o = getOrder(Number(id));
  ensureParticipant(o, u);
  return db.files.filter((f) => f.order_id === o.id);
});
const ALLOWED_EXT = [".png", ".jpg", ".jpeg", ".pdf", ".svg", ".zip", ".ai", ".psd", ".fig", ".txt"];
on("POST", "/api/orders/:id/files", ({ user, form }, [id]) => {
  const u = need(user), o = getOrder(Number(id));
  ensureParticipant(o, u);
  if (o.designer_id == null) fail(409, "Файлы доступны после выбора исполнителя");
  const file = form?.get("file");
  if (!(file instanceof File)) return fail(422, "Файл не передан");
  const ext = (/\.[^.]+$/.exec(file.name)?.[0] ?? "").toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) fail(415, `Тип файла ${ext} не разрешён`);
  if (file.size > 5 * 1024 * 1024) fail(413, "Файл больше 5 МБ");
  // в демо хранится только описание файла, содержимое остаётся на устройстве
  const a = { id: nextId(), order_id: o.id, uploader_id: u.id, filename: file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 200), size: file.size, created_at: nowIso() };
  db.files.push(a);
  return new Res(201, a);
});
on("POST", "/api/orders/:id/review", ({ user, body }, [id]) => {
  const u = need(user, "customer"), o = getOrder(Number(id));
  if (o.customer_id !== u.id) fail(403, "Это не ваш заказ");
  if (o.status !== "completed" || o.designer_id == null) fail(409, "Отзыв можно оставить после завершения заказа");
  if (db.reviews.some((r) => r.order_id === o.id)) fail(409, "Отзыв уже оставлен");
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(422, "Оценка от 1 до 5");
  db.reviews.push({ id: nextId(), order_id: o.id, author_id: u.id, designer_id: o.designer_id!, rating, text: String(body.text ?? "").slice(0, 2000), created_at: nowIso() });
  const mine = db.reviews.filter((r) => r.designer_id === o.designer_id);
  const avg = mine.reduce((s, r) => s + r.rating, 0) / mine.length;
  const p = profileOf(o.designer_id!);
  if (p) Object.assign(p, { rating_avg: avg, rating_count: mine.length });
  return new Res(201, { ok: true, rating_avg: round2(avg), rating_count: mine.length });
});

// admin
on("GET", "/api/admin/users", ({ user }) => { need(user, "admin"); return db.users.map(userOut); });
on("POST", "/api/admin/users/:id/block", ({ user, query }, [id]) => {
  const admin = need(user, "admin");
  const u = db.users.find((x) => x.id === Number(id)) ?? fail(404, "Пользователь не найден");
  if (u.id === admin.id) fail(400, "Нельзя заблокировать себя");
  u.is_blocked = (query.get("blocked") ?? "true") === "true";
  return userOut(u);
});
on("GET", "/api/admin/stats", ({ user }) => {
  need(user, "admin");
  const by: Record<string, number> = {};
  db.orders.forEach((o) => { by[o.status] = (by[o.status] ?? 0) + 1; });
  const gmv = db.payments.reduce((s, p) => s + p.amount_kzt, 0);
  return { users: db.users.length, orders_by_status: by, demo_gmv_kzt: gmv, demo_commission_kzt: Math.round(gmv * 0.1) };
});

/** Подмена fetch для демо-сборки: тот же контракт, что у настоящего API. */
export async function mockFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await new Promise((r) => setTimeout(r, 120)); // как будто сеть
  const url = new URL(input, "http://demo.local");
  const method = (init.method ?? "GET").toUpperCase();
  const headers = (init.headers ?? {}) as Record<string, string>;
  let body: Body = {}, form: FormData | null = null;
  if (init.body instanceof FormData) form = init.body;
  else if (typeof init.body === "string") { try { body = JSON.parse(init.body); } catch { /* не JSON */ } }
  const json = (status: number, data: unknown) =>
    new Response(status === 204 ? null : JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
  for (const [m, re, h] of routes) {
    if (m !== method) continue;
    const match = re.exec(url.pathname);
    if (!match) continue;
    try {
      const res = h({ method, path: url.pathname, query: url.searchParams, body, form, user: currentUser(headers) }, match.slice(1));
      save();
      return res instanceof Res ? json(res.status, res.data) : json(200, res);
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { detail: e.message });
      throw e;
    }
  }
  return json(404, { detail: "Not Found" });
}
