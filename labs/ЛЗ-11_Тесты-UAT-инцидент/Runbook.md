# Runbook: «Демо-стенд Qalam недоступен» и восстановление БД из бэкапа

**Когда применять:** Uptime Kuma красный > 2 минут; `/api/health` не отвечает; пользователи UAT сообщают, что сайт не открывается.
**Кто:** дежурный — Әлібек, резерв — Зият. **Цель:** восстановить за ≤ 15 минут (RTO 2 ч, NFR-9).

## 1. Диагностика (2 мин)
```powershell
docker info --format "{{.ServerVersion}}"        # демон жив?
docker compose ps                                  # контейнеры healthy?
curl.exe -s http://localhost:8080/api/health       # ответ {"status":"ok"}?
docker compose logs --tail 50 backend              # ошибки backend
```
| Симптом | Переход |
|---|---|
| `failed to connect to the docker API` | шаг 2 |
| backend `unhealthy` / `Exited` | шаг 3 |
| health ok, но данные испорчены/пропали | шаг 4 |
| frontend отдаёт 502 | `docker compose restart frontend`, затем шаг 3 |

## 2. Docker не запущен (1 мин)
```powershell
Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
# подождать, пока `docker info` ответит (обычно 10–30 с)
docker compose up -d
```

## 3. Backend не здоров (5 мин)
```powershell
docker compose logs --tail 200 backend > backend-incident.log
docker compose up -d --force-recreate backend
```
Если не помогло и проблема появилась после релиза — **откат** по `labs/ЛЗ-10_CI-CD-и-DORA/Релизный_план_и_откат.md`.

## 4. Восстановление БД из бэкапа (10 мин)
Бэкап (ежедневно и перед каждым релизом):
```powershell
New-Item -ItemType Directory -Force backup | Out-Null
docker compose cp backend:/data/qalam.db "backup/qalam-$(Get-Date -Format yyyyMMdd-HHmm).db"
```
Восстановление:
```powershell
docker compose stop backend
docker compose cp backup/<файл>.db backend:/data/qalam.db
docker compose start backend
curl.exe -s http://localhost:8080/api/health
```
Проверка: вход демо-заказчиком, в «Мои заказы» — ожидаемые заказы.

## 5. После восстановления
1. Issue с меткой `incident`: время обнаружения, время восстановления, что сделали.
2. Если простой > 15 мин или потеря данных — postmortem по шаблону `Postmortem_стенд_недоступен.md`.
3. Сообщить в чат команды и, если идёт UAT, — тестирующей команде.

**Проверка runbook:** шаги 1–3 выполнены вживую 02.12.2026 (перезапуск Docker, `docker compose up -d`, health ok). Шаг 4 (восстановление БД) выполнен вживую 10.12.2026 на локальном стенде (`docker compose`, Docker 29.8.2) командами из раздела 4 без изменений: бэкап — **0,5 с** (файл 148 КБ); остановка backend → копирование → запуск → `/api/health` = ok — **8 с**. Проверка: до и после — 9 дизайнеров в каталоге; вход демо-заказчиком `customer1@qalam.demo`, в «Мои заказы» — 2 заказа, как до восстановления. Время замерено скриптом (Stopwatch) и не включает действия человека: поиск нужного файла бэкапа и решение о восстановлении. Норматив 10 мин выполняется с запасом. Бэкап лежит в `backup/` и в git не попадает (`*.db` в `.gitignore`).
