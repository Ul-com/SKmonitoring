# SKmonitoring

Централизованная система мониторинга и управления удалённой инженерной инфраструктурой
узлов связи: NetPing, кондиционеры, обогреватели, генераторы, IP-камеры, датчики, реле —
через единый веб-интерфейс. Разворачивается в локальной сети.

Схема системы, потоки данных и структура репозитория подробно расписаны в
**[ARCHITECTURE.md](./ARCHITECTURE.md)** — начните оттуда, если нужно понять, как связаны
backend, frontend, Postgres, Redis и драйверы оборудования.

## Стек

- **Backend**: Node.js 22, TypeScript, NestJS, PostgreSQL + Prisma, Redis, Socket.IO,
  BullMQ, JWT + Refresh Token, Swagger.
- **Frontend**: React 19, TypeScript, Vite, TailwindCSS, shadcn/ui, TanStack Query,
  React Router, Zustand, Recharts, Leaflet.

## Быстрый старт на новой машине

### Вариант A — Docker Compose (рекомендуется)

Нужен только Docker; Postgres, Redis, backend и frontend поднимаются сразу все вместе.

```bash
git clone <URL_РЕПОЗИТОРИЯ>
cd SKmonitoring

cp .env.example .env
# отредактируйте .env: как минимум задайте JWT_ACCESS_SECRET и JWT_REFRESH_SECRET
# (пароли Postgres тоже стоит сменить перед реальным использованием)

docker compose up -d --build
# backend сам применит миграции при старте контейнера (prisma migrate deploy)

docker compose exec backend npx prisma db seed
# заполняет права/роли/типы устройств/драйверы — выполняется один раз после первого старта
```

- Frontend: http://localhost:8080
- Backend API + Swagger: http://localhost:3000/api/docs

Первый пользователь создаётся через `POST /api/auth/register` (см. ниже "Первый вход") —
он автоматически становится администратором.

### Вариант B — без Docker (если Docker недоступен)

Нужны собственные Postgres 16+ и Redis 7+, запущенные локально или удалённо.

```bash
git clone <URL_РЕПОЗИТОРИЯ>
cd SKmonitoring

cp .env.example .env
cp frontend/.env.example frontend/.env
# в .env пропишите DATABASE_URL / REDIS_HOST / REDIS_PORT под ваш локальный Postgres/Redis

npm install                       # установит зависимости backend и frontend (npm workspaces)

npm run prisma:migrate            # применить миграции (создаст первую миграцию при первом запуске)
npm run --workspace backend prisma:seed   # права доступа, роли, типы устройств, драйверы

npm run dev:backend               # http://localhost:3000/api (Swagger: /api/docs)
npm run dev:frontend              # http://localhost:5173
```

Если на машине нет ни Postgres, ни Redis, но есть Homebrew (macOS):

```bash
brew install postgresql@16 redis
brew services start postgresql@16
brew services start redis

createuser -s skmon              # или через psql: CREATE ROLE skmon LOGIN PASSWORD '...' CREATEDB;
createdb -O skmon skmonitoring
```

Дальше по DATABASE_URL в `.env` должно быть `postgresql://skmon:<пароль>@localhost:5432/skmonitoring?schema=public`.

### Первый вход

Регистрация — **invite-only**: `POST /api/auth/register` работает только один раз, для
самого первого пользователя системы (он становится администратором, `isSuperAdmin`).
После этого эндпоинт возвращает 403, и новых пользователей заводит только администратор
через страницу «Пользователи» (или `POST /api/users`).

```bash
curl -X POST http://localhost:3000/api/auth/login  # ошибка — пользователей ещё нет

curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"пароль-минимум-8-символов","fullName":"Администратор"}'
```

Дальше просто входите в веб-интерфейсе под этим email/паролем.

## Реализовано

- Универсальная модель `Node → Device → Driver` с реестром драйверов: **NetPing** (HTTP),
  **ONVIF** (камеры, SOAP + WS-Security по открытому стандарту), **Datakom** (генераторы,
  Modbus TCP, карта регистров задаётся вручную под конкретную модель контроллера), и
  **Simulator** — генерирует правдоподобные показания для любого типа устройства, пока не
  подключён реальный драйвер (используется для демонстрации/тестирования дашборда и аварий).
- Аутентификация: JWT access + refresh (httpOnly cookie, ротация токенов), invite-only
  регистрация.
- Ролевая модель прав (Role → Permission) + точечный доступ пользователя к узлам
  (`NodeAccess`, `canView`/`canControl`), роли Administrator/Operator/Viewer из коробки.
- **Страница «Пользователи»**: создание, редактирование, роли, точечное назначение доступа
  к узлам, деактивация/удаление.
- CRUD узлов, устройств; шаг "Проверить соединение" для драйверов.
- **Конфигуратор-мастер** (`/nodes/new`): узел → схема помещения (опционально) → добавление
  оборудования (тип → драйвер, отфильтрованный по типу → форма подключения из
  `driver.configSchema` → "Проверить соединение" → сохранение).
- **Интерактивная схема помещения**: drag-and-drop устройств из палитры на план, перемещение
  уже размещённых иконок, карточка устройства по клику с "Открепить от схемы".
- **Модуль аварий**: пороги (`AlertRule`) на уровне типа устройства с переопределением на
  конкретном устройстве. Заведение/закрытие аварий автоматическое (по факту опроса),
  пересчёт агрегированного статуса узла, realtime `alert:triggered`/`alert:resolved`.
  Страница `/alerts` + диалог «Пороги» на карточке устройства.
- **Фоновый опрос телеметрии (BullMQ)** — repeatable job (`TELEMETRY_POLL_INTERVAL_MS`,
  по умолчанию 30с) опрашивает все устройства через их драйверы; ошибка одного устройства
  не прерывает опрос остальных, устройство помечается `OFFLINE`.
- **Живая телеметрия на дашборде** — выбор узла из списка, метрики его устройств
  обновляются в реальном времени через WebSocket (глобальная комната `global` + комнаты
  по узлам).
- **Карта объектов** (Leaflet): размещение узла на карте кликом (кнопка «Разместить узел
  на карте» → клик по точке → выбор узла из списка), клик по метке переключает выбранный
  узел на дашборде (общий Zustand-стор между страницами).
- WebSocket-шлюз (Socket.IO) с комнатами по узлам + общей комнатой для дашборда/ленты аварий.

## Что предстоит доделать

- Отправка уведомлений во внешние каналы (модели `NotificationChannel`/`NotificationRule`
  в схеме есть, интеграция с Telegram/email/webhook — нет; сейчас доставка только внутри
  приложения через WebSocket).
- Драйверы кондиционеров (Midea/Gree/Aux) — не реализованы: используют разные закрытые
  протоколы конкретных производителей (в отличие от ONVIF, единого открытого стандарта
  для кондиционеров нет), включая шифрование сессии у некоторых линеек — надёжнее
  разбирать по одному бренду за раз, начиная с того, что реально есть на объектах.
  Автоопределение модели устройства (`Driver.discover`) тоже пока не реализовано.
- Журнал действий пользователей — таблица `AuditLog` пишется при управлении устройством,
  UI для просмотра ещё не сделан.
- Графики истории метрик (Recharts подключён в зависимостях, но пока не используется —
  `DeviceMetric` историю уже пишет).
