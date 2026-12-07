// «Вы недавно смотрели»: id дизайнеров хранятся только в браузере (localStorage), на сервер не отправляются.
const KEY = "qalam.recent";
const MAX = 8;

export function getRecent(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)).slice(0, MAX) : [];
  } catch { return []; }
}

export function pushRecent(id: number) {
  try { localStorage.setItem(KEY, JSON.stringify([id, ...getRecent().filter((x) => x !== id)].slice(0, MAX))); } catch { /* хранилище недоступно */ }
}

export function clearRecent() {
  try { localStorage.removeItem(KEY); } catch { /* хранилище недоступно */ }
}
