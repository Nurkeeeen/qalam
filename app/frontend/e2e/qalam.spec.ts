import { expect, test } from "@playwright/test";

// UAT-01: каталог и фильтры
test("каталог: фильтр по категории «Логотип»", async ({ page }) => {
  await page.goto("/designers");
  await page.getByLabel("Категория").selectOption("logo");
  const grid = page.getByTestId("designer-grid");
  await expect(grid.locator("a")).toHaveCount(2);
  await expect(grid).toContainText("Айгерим");
});

// UAT-07: переключение языка и сохранение выбора
test("интерфейс переключается на казахский и запоминает выбор", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "kk" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Бизнесіңізге арналған Қазақстан дизайнерлері");
  await page.reload();
  await expect(page.getByRole("link", { name: "Дизайнерлер" }).first()).toBeVisible();
});

// UAT-04/05: выбор исполнителя и демо-оплата; реквизиты карты не уходят на сервер.
// Тест самодостаточен: сам создаёт заказчика, заказ и отклик через API (не зависит от состояния демо-БД).
test("заказчик выбирает исполнителя и проходит демо-оплату картой", async ({ page, request }) => {
  const uid = Date.now();
  const email = `e2e-${uid}@test.kz`;
  const reg = await request.post("/api/auth/register", { data: { email, password: "password123", name: "E2E Кофейня", role: "customer", consent: true } });
  const ctoken = (await reg.json()).access_token;
  const order = await (await request.post("/api/orders", {
    headers: { Authorization: `Bearer ${ctoken}` },
    data: { title: `E2E заказ ${uid}`, description: "Сторис для e2e-проверки оплаты", category: "social", budget_kzt: 30000, deadline: "2030-01-01" },
  })).json();
  const dreg = await request.post("/api/auth/register", { data: { email: `e2e-d-${uid}@test.kz`, password: "password123", name: "E2E Дизайнер", role: "designer", consent: true } });
  await request.post(`/api/orders/${order.id}/responses`, {
    headers: { Authorization: `Bearer ${(await dreg.json()).access_token}` }, data: { message: "Готов сделать", price_kzt: 28000 },
  });

  const bodies: string[] = [];
  page.on("request", (r) => { if (r.method() === "POST") bodies.push(r.postData() ?? ""); });

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill("password123");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/me\/orders/);

  await page.goto(`/orders/${order.id}`);
  await page.getByRole("button", { name: "Выбрать исполнителем" }).first().click();
  await expect(page.getByText("Ожидает оплаты").first()).toBeVisible();

  await page.getByRole("button", { name: /Оплатить \(демо\)/ }).click();
  await expect(page.getByTestId("demo-banner")).toContainText("Демо-режим");
  await page.getByRole("button", { name: /Банковская карта/ }).click();
  await page.getByRole("button", { name: "→" }).click();
  await page.getByLabel("Номер карты").fill("4242424242424242");
  await page.getByLabel("ММ/ГГ").fill("1229");
  await page.getByLabel("CVC").fill("123");
  await page.getByRole("button", { name: /^Оплатить/ }).last().click();
  await expect(page.getByText("Оплата прошла")).toBeVisible({ timeout: 6_000 });
  await page.getByRole("button", { name: "Закрыть" }).click();
  await expect(page.getByText("Оплачен, в работе").first()).toBeVisible();

  expect(bodies.some((b) => b.includes("4242"))).toBe(false);
  expect(bodies).toContain(JSON.stringify({ method: "card" }));
});

// RISK-3 и RISK-6: регистрация только с согласием на обработку ПДн; удаление аккаунта из интерфейса
test("регистрация требует согласия, аккаунт удаляется из настроек", async ({ page }) => {
  const email = `e2e-del-${Date.now()}@test.kz`;
  await page.goto("/register");
  await page.getByLabel("Имя или название компании").fill("E2E Удаление");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill("password123");
  const submit = page.getByRole("button", { name: "Регистрация" }).last();
  await expect(submit).toBeDisabled();
  await page.getByRole("checkbox").check();
  await submit.click();
  await expect(page).toHaveURL(/orders\/new/);

  await page.getByRole("link", { name: "Аккаунт" }).click();
  await expect(page.getByText("Согласие на обработку ПДн")).toBeVisible();
  await page.getByLabel("Введите пароль для подтверждения").fill("password123");
  await page.getByRole("checkbox").check();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Удалить аккаунт навсегда" }).click();
  await expect(page).toHaveURL("/");

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill("password123");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByRole("alert")).toContainText("Неверный email или пароль");
});

// Итерация 5: пакет «Стандарт» заказывается напрямую — цена, срок и лимит правок берутся из пакета.
// Самодостаточный: дизайнер с пакетами и заказчик создаются через API.
test("заказчик заказывает пакет дизайнера без биржи", async ({ page, request }) => {
  const uid = Date.now();
  const dreg = await request.post("/api/auth/register", { data: { email: `e2e-p-${uid}@test.kz`, password: "password123", name: `E2E Пакеты ${uid}`, role: "designer", consent: true } });
  const dauth = { Authorization: `Bearer ${(await dreg.json()).access_token}` };
  const designerId = (await (await request.get("/api/auth/me", { headers: dauth })).json()).id;
  const svc = await (await request.post("/api/designers/me/services", { headers: dauth, data: { title: "E2E логотип", category: "logo", price_kzt: 20000 } })).json();
  await request.put(`/api/designers/me/services/${svc.id}/packages`, { headers: dauth, data: [
    { tier: "basic", price_kzt: 20000, delivery_days: 3, revisions: 1, includes: "1 концепция" },
    { tier: "standard", price_kzt: 35000, delivery_days: 5, revisions: 2, includes: "3 концепции\nSVG" },
  ] });
  const email = `e2e-pc-${uid}@test.kz`;
  await request.post("/api/auth/register", { data: { email, password: "password123", name: "E2E Заказчик", role: "customer", consent: true } });

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill("password123");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto(`/designers/${designerId}`);
  const packages = page.getByTestId("packages");
  await expect(packages.getByRole("tab", { name: "Стандарт" })).toHaveAttribute("aria-selected", "true");
  await packages.getByRole("button", { name: /Заказать · 35/ }).click();
  await page.getByLabel("Опишите задачу").fill("Логотип для e2e-кофейни, тёплые тона.");
  await page.getByRole("button", { name: /Перейти к оплате/ }).click();

  await expect(page).toHaveURL(/orders\/\d+/);
  await expect(page.getByTestId("package-tier")).toHaveText("Пакет: Стандарт");
  await expect(page.getByTestId("revisions")).toHaveText("0 из 2");
});
