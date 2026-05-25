# Журнал работ на строительном объекте

Небольшое full-stack приложение для ежедневного учёта выполненных строительных
работ. Прораб может создать запись, просмотреть журнал, отфильтровать или
отсортировать его по дате, отредактировать запись и удалить её.

## Реализовано

- таблица записей с датой, видом работ, объёмом, единицей измерения и исполнителем;
- фильтрация по конкретной дате и сортировка по дате;
- добавление записи с проверкой обязательных полей на клиенте и сервере;
- хранение данных в PostgreSQL;
- удаление записи с подтверждением;
- редактирование записи;
- справочник видов работ с начальными значениями в базе данных.

## Стек и выбор технологий

- **Frontend:** React 18, TypeScript, Vite. React удобен для формы и обновляемого
  списка, TypeScript снижает риск несоответствия API, а Vite даёт простой и
  быстрый запуск без лишней конфигурации.
- **Backend:** Node.js, Express, TypeScript, Zod. Express достаточен для
  компактного CRUD API, а Zod выполняет серверную валидацию данных.
- **База данных:** PostgreSQL 16. Это надёжная реляционная БД, подходящая для
  хранения журналов и дальнейшего расширения модели проекта.
- **Запуск:** Docker Compose. Он поднимает БД, API и готовый frontend одной
  командой и не требует локальной настройки PostgreSQL.

При старте API автоматически создаёт таблицы, индекс по дате и заполняет
справочник видов работ начальными значениями.

## Быстрый запуск через Docker

Понадобится установленный Docker Desktop или Docker Engine с Compose.

```bash
docker compose up --build
```

После сборки приложение доступно по адресу:

- интерфейс: [http://localhost:8080](http://localhost:8080)
- API health-check: [http://localhost:3001/api/health](http://localhost:3001/api/health)

Остановка:

```bash
docker compose down
```

Чтобы также удалить сохранённые в PostgreSQL данные:

```bash
docker compose down -v
```

## Локальная разработка

Понадобятся Node.js 20+ и запущенный PostgreSQL. Базу можно поднять отдельно:

```bash
docker compose up -d db
npm install
```

Создайте файл `server/.env` на основе `server/.env.example` или задайте
переменные окружения:

```env
DATABASE_URL=postgresql://worklog:worklog@localhost:5432/worklog
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
```

В двух терминалах запустите:

```bash
npm run dev:server
npm run dev:client
```

Frontend будет доступен по адресу [http://localhost:5173](http://localhost:5173).

## Проверка сборки

```bash
npm install
npm run typecheck
npm run build
```

## API

| Метод | URL | Назначение |
| --- | --- | --- |
| `GET` | `/api/health` | Проверка подключения к БД |
| `GET` | `/api/work-types` | Справочник видов работ |
| `GET` | `/api/entries?date=YYYY-MM-DD&sort=desc` | Получение журнала с фильтром и сортировкой |
| `POST` | `/api/entries` | Создание записи |
| `PUT` | `/api/entries/:id` | Редактирование записи |
| `DELETE` | `/api/entries/:id` | Удаление записи |

Пример тела запроса на создание или изменение записи:

```json
{
  "date": "2026-05-25",
  "workTypeId": 1,
  "volume": 24,
  "unit": "м³",
  "performer": "Иванов Иван Иванович"
}
```

## Структура проекта

```text
client/              React + TypeScript frontend
server/              Express + TypeScript REST API и инициализация PostgreSQL
docker-compose.yml   Оркестрация БД, API и frontend
README.md            Документация по проекту
```

