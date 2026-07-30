# Архитектура SKmonitoring

Схема системы, потоки данных и назначение каждого компонента — для тех, кто впервые
открывает репозиторий или разворачивает проект на новой машине.

## Компоненты и куда что идёт

```mermaid
flowchart TB
    subgraph Client["Браузер оператора"]
        SPA["React SPA<br/>(Vite, TanStack Query, Zustand)"]
    end

    subgraph Backend["Backend — NestJS (порт 3000)"]
        REST["REST API<br/>/api/*"]
        WS["WebSocket-шлюз<br/>(Socket.IO)"]
        AUTH["Auth<br/>JWT access + refresh"]
        SVC["Сервисы<br/>Nodes / Devices / Alerts / Users"]
        DRV["Реестр драйверов<br/>netping / onvif / datakom / simulator"]
        TEL["TelemetryScheduler<br/>+ TelemetryProcessor (BullMQ)"]
    end

    PG[("PostgreSQL<br/>через Prisma")]
    REDIS[("Redis<br/>очередь BullMQ")]
    HW["Реальное оборудование<br/>HTTP / Modbus TCP / SOAP-ONVIF"]

    SPA -- "HTTPS REST<br/>Bearer access-token" --> REST
    SPA -- "httpOnly cookie<br/>/api/auth/refresh" --> AUTH
    SPA <-- "Socket.IO<br/>device:state, alert:triggered" --> WS

    REST --> SVC
    AUTH --> SVC
    SVC --> PG
    SVC -- "события" --> WS

    TEL -- "repeatable job<br/>каждые N сек" --> REDIS
    REDIS --> TEL
    TEL --> SVC
    SVC --> DRV
    DRV -- "readState / executeCommand" --> HW
```

**Frontend** — React SPA. Все данные получает через REST (`VITE_API_URL`) и подписывается
на события через WebSocket (`VITE_WS_URL`). Сам не хранит бизнес-логику дольше одного
запроса — источник истины всегда backend/БД.

**Backend (NestJS)** — единственная точка входа к данным и оборудованию:
- **REST API** (`/api/*`, Swagger на `/api/docs`) — CRUD узлов/устройств/пользователей,
  конфигуратор, пороги аварий.
- **WebSocket-шлюз** — проталкивает изменения состояния устройств и аварии клиентам без
  поллинга: комната `node:<id>` для конкретного узла, комната `global` — для дашборда и
  ленты аварий, которые не привязаны к одному открытому узлу.
- **Реестр драйверов** — единственное место, которое реально "ходит" во внешний мир
  (HTTP к NetPing, SOAP к ONVIF-камерам, Modbus TCP к генераторам Datakom). Остальной код
  ничего не знает о протоколах конкретных производителей.
- **TelemetryScheduler/Processor** — фоновая задача на BullMQ, раз в
  `TELEMETRY_POLL_INTERVAL_MS` опрашивает все устройства через их драйверы, обновляет
  состояние и прогоняет через пороги аварий (`AlertsService.evaluate`).

**PostgreSQL** — единственное хранилище истины (узлы, устройства, метрики, аварии,
пользователи, права). Доступ только через Prisma из backend.

**Redis** — используется исключительно как транспорт очереди BullMQ для фонового опроса
телеметрии. Не хранит бизнес-данные и не является кэшем перед Postgres.

## Поток авторизации

1. `POST /api/auth/login` → access-token (JWT, короткий TTL, живёт в памяти фронтенда/Zustand)
   + refresh-token (httpOnly cookie, `path=/api/auth`, ротируется при каждом обновлении).
2. Каждый REST-запрос несёт `Authorization: Bearer <access-token>`.
3. При 401 axios-интерцептор фронтенда сам дергает `POST /api/auth/refresh` (cookie
   уходит автоматически) и повторяет исходный запрос — пользователь ничего не замечает.
4. Регистрация — invite-only: `POST /api/auth/register` создаёт пользователя только один
   раз, для самого первого администратора. Дальше пользователей заводит только админ.

## Поток телеметрии → авария

```
TelemetryScheduler (BullMQ repeatable job)
  → TelemetryProcessor.process()
    → для каждого устройства: DevicesService.refreshState()
      → DriverRegistryService.get(device.driver.key) → driver.readState(device.connection)
      → запись Device.state + история DeviceMetric
      → AlertsService.evaluate() — сверка с AlertRule (тип устройства ИЛИ переопределение
        на конкретном устройстве) → создание/закрытие Alert, пересчёт Node.status
      → EventEmitter ('device.state.updated', 'alert.triggered'/'alert.resolved')
        → RealtimeGateway → WebSocket → браузер (без перезагрузки страницы)
```

## Модель оборудования (независимость от производителя)

```
Node (узел связи)
 └─ Device (устройство: кондиционер, генератор, датчик, ...)
     ├─ DeviceType — тип устройства, не зависит от производителя
     └─ Driver — плагин интеграции: netping / onvif / datakom / simulator / ...
```

Новый производитель = новая папка `backend/src/drivers/<key>/` с реализацией интерфейса
`Driver` (`backend/src/drivers/types/driver.interface.ts`) + запись в `prisma/seed.ts`.
Остальной код (nodes/devices/конфигуратор/дашборд) не меняется.

## Права доступа

`User` → (many-to-many) → `Role` → (many-to-many) → `Permission` (глобальные ключи вида
`devices.control.climate`) — плюс точечный `NodeAccess` поверх ролей: доступ конкретного
пользователя к конкретному узлу (`canView` / `canControl`), настраивается на странице
«Пользователи» без изменения кода.

## Структура репозитория

```
backend/
  src/
    auth/          JWT access+refresh, invite-only регистрация
    users/roles/permissions/   пользователи, роли, права, NodeAccess
    nodes/         узлы, схема помещения, позиции устройств на схеме
    devices/       устройства, опрос состояния, команды управления
    drivers/       netping/ onvif/ datakom/ simulator/ + реестр
    alerts/        пороги (AlertRule) и аварии (Alert)
    telemetry/     BullMQ-планировщик фонового опроса
    gateway/       WebSocket-шлюз (Socket.IO)
    database/      PrismaService
  prisma/          schema.prisma, миграции, seed.ts
frontend/
  src/
    pages/         страницы (Dashboard, Nodes, NodeDetail, Alerts, Users, Map, Configurator)
    components/    UI-кит (shadcn-style) + доменные компоненты (layout/alerts/users/configurator)
    services/      обёртки над REST API (axios)
    store/         Zustand: сессия, выбранный узел
docker-compose.yml       полный стек (Postgres, Redis, backend, frontend) для развёртывания
docker-compose.dev.yml   только Postgres+Redis для локальной разработки
```
