// Нагрузочный тест Qalam (ЛЗ 11, проверка NFR-1): 50 одновременных пользователей, p95 < 500 мс.
// Запуск: docker run --rm -i -e BASE=http://host.docker.internal:8080 grafana/k6:0.55.0 run - < tests/load/k6_catalog.js
import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE || "http://localhost:8080";

export const options = {
  scenarios: {
    browse: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [{ duration: "15s", target: 50 }, { duration: "45s", target: 50 }, { duration: "10s", target: 0 }],
      exec: "browse",
    },
    ...(__ENV.ONLY_BROWSE ? {} : { login: { executor: "constant-vus", vus: 5, duration: "60s", exec: "login" } }),
  },
  thresholds: {
    "http_req_duration{scenario:browse}": ["p(95)<500"],
    "http_req_failed{scenario:browse}": ["rate<0.01"],
    ...(__ENV.ONLY_BROWSE ? {} : { "http_req_duration{scenario:login}": ["p(95)<1500"] }),
  },
};

const CATS = ["", "logo", "social", "menu", "packaging", "branding"];

export function browse() {
  const cat = CATS[Math.floor(Math.random() * CATS.length)];
  const r1 = http.get(`${BASE}/api/designers${cat ? `?category=${cat}` : ""}`);
  check(r1, { "каталог 200": (r) => r.status === 200 });
  const r2 = http.get(`${BASE}/api/orders`);
  check(r2, { "биржа 200": (r) => r.status === 200 });
  sleep(1);
}

export function login() {
  const r = http.post(`${BASE}/api/auth/login`, JSON.stringify({ email: "customer3@qalam.demo", password: "demo12345" }),
    { headers: { "Content-Type": "application/json" } });
  check(r, { "вход 200": (x) => x.status === 200 });
  sleep(1);
}
