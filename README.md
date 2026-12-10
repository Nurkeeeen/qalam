# Qalam

> Рабочее название. «Qalam» — «перо» по-казахски.

Веб-платформа для фрилансеров-дизайнеров Казахстана: заказчики находят исполнителей, дизайнеры получают заказы. Сквозной учебный проект курса «Управление ИТ-проектами», ЕНУ им. Л.Н. Гумилёва, 2026/2027.

![Главная](portfolio/Главная_Qalam.png)

## Запуск

```powershell
Copy-Item .env.example .env        # задайте QALAM_SECRET
docker compose up --build          # → http://localhost:8080
```

**Демо-аккаунты** (вымышленные данные, пароль `demo12345`, только для локального стенда):
- `customer1@qalam.demo` … `customer3@qalam.demo` — заказчики;
- `designer1@qalam.demo` … `designer8@qalam.demo` — дизайнеры;
- `admin@qalam.demo` — модератор.

**Дополнительные сервисы:**
- **Мониторинг:** `docker compose --profile monitoring up -d` → Uptime Kuma на http://localhost:3002.
- **ИИ-категоризация (опционально):** Ollama с моделью `qwen2.5:3b`, в `.env` задать `OLLAMA_URL=http://host.docker.internal:11434`. Без неё работает baseline.
- **Дашборд проекта:** `pip install -r dashboard/requirements.txt` → `streamlit run dashboard/app.py`.

**Разработка без Docker:**
```powershell
python -m venv .venv; .venv\Scripts\pip install -r app/backend/requirements-dev.txt
cd app/backend; ..\..\.venv\Scripts\python -m qalam.seed; ..\..\.venv\Scripts\python -m uvicorn qalam.main:app --port 8000
cd app/frontend; npm ci; npm run dev          # → http://localhost:5173
```

**Тесты:**
- `pytest` в `app/backend` — 15 API-тестов;
- `npx playwright test` в `app/frontend` — 4 e2e;
- `docker run --rm -i grafana/k6 run - < tests/load/k6_catalog.js` — нагрузка.

## Функции MVP

1. Регистрация и вход по ролям (дизайнер / заказчик / админ), JWT, лимит попыток входа; согласие на обработку ПДн, политика `/privacy`, удаление аккаунта.
2. Профиль дизайнера: портфолио, услуги и цены в ₸, рейтинг, отзывы.
3. Каталог с поиском и фильтрами (категория, цена, рейтинг).
4. Биржа заказов: ТЗ, бюджет, срок, отклики, выбор исполнителя.
5. Страница заказа: статусы Открыт → Ожидает оплаты → Оплачен, в работе → На проверке → Завершён; чат, файлы.
6. **Демо-оплата** Kaspi / карта / Halyk — только имитация, реквизиты не покидают браузер (ADR-002).
7. Отзывы и пересчёт рейтинга.
8. Интерфейс kk / ru (казахские тексты требуют вычитки носителем языка).
9. ИИ: автокатегоризация заказа (локальная модель / baseline) и прозрачный подбор дизайнеров (ADR-003).

**Итерация 4 (после MVP, QLM-21…28):** загрузка работ в портфолио с описанием кейса; избранное; уведомления; шаблоны ТЗ; фильтр по городу и «срочные»; профиль заказчика с оценками; чат в реальном времени по WebSocket (ADR-004); тёмная тема и палитра «фиолетовый + коралл». Фото обложек — Unsplash License.

**Итерация 5 (QLM-29…32, ADR-005):** пакеты услуг «Базовый / Стандарт / Премиум» с прямым заказом без биржи; лимит правок по пакету; уровни дизайнера и статистика (заказы, % в срок, время ответа); разбивка рейтинга по звёздам и «Вы недавно смотрели».

## Стек

React + Vite + TypeScript + Tailwind · FastAPI + SQLAlchemy + SQLite · pytest, Playwright, k6 · Docker Compose · GitHub Actions (Trivy, OSV-Scanner, gitleaks) · Ollama · Streamlit. Только бесплатное и открытое ПО.

## Команда (группа АЖ-43)

| Участник | Роль |
|---|---|
| Зият Нұркен Еркінұлы | Project Manager / Product Owner, UI/UX, фронтенд |
| Бекмағанбет Әлібек | Tech Lead / Backend, DevOps |

## Структура

```
app/backend     — FastAPI (qalam/), тесты (tests/)
app/frontend    — React + Vite, e2e (e2e/)
dashboard/      — дашборд проекта (Streamlit, ЛЗ 14)
docs/adr        — ADR-001…004 (MADR)
docs/wiki       — соглашения, сквозные данные, инструкция ИИ-ассистента
labs/ЛЗ-NN_*    — артефакты и отчёты .docx лабораторных 1–15
portfolio/      — итоговое портфолио (15 артефактов)
scripts/        — сборка отчётов, финмодель, DORA, метрики потока, ассистент PM, настройка GitHub
tests/load      — нагрузочный тест k6
```

## Статус

Черновики всех 15 лабораторных и MVP готовы (релиз `v0.1.0`). Места, где нужны реальные данные команды (интервью, покер планирования, спринты, UAT, защита), отмечены честным статусом «не выполнено на 10.12.2026; требуется: …». Найти их:

```powershell
Select-String -Path labs\*\*.md,docs\**\*.md -Pattern "не выполнено на" | Group-Object Path | Select-Object Count, Name
```

Код MVP и черновики документов подготовлены с помощью ИИ-ассистента Claude Code. Это раскрыто в разделе «Использование ИИ» каждого отчёта.

## Лицензия

Код — [Apache License 2.0](LICENSE). Copyright 2026 команда Qalam: Зият Нұркен Еркінұлы, Бекмағанбет Әлібек.
