# Запуск всего проекта одной командой

```bash
cp .env.example .env
# заполните .env — особенно JWT_SECRET_KEY и NEXT_PUBLIC_API_URL (см. комментарии в файле)

docker compose up -d --build
```

Поднимает: PostgreSQL, Redis, применяет миграции (`migrate`), создаёт
владельца (`seed`), затем backend, worker и frontend — в правильном порядке,
дожидаясь готовности каждого предыдущего шага (`depends_on` +
`condition: service_healthy` / `service_completed_successfully`).

- Сайт: http://localhost:3000
- API: http://localhost:8000/api/v1/health
- Swagger: http://localhost:8000/docs

```bash
docker compose logs -f          # логи всех сервисов
docker compose logs -f backend  # логи одного сервиса
docker compose down             # остановить (данные в volume сохраняются)
docker compose up -d --build    # запустить снова — миграции/seed идемпотентны,
                                 # повторно ничего не сломают и не продублируют
```

## Чем это отличается от `backend/docker-compose.yml`

Тот файл остаётся для сценария "backend в Docker, frontend отдельно через
`npm run dev`" (см. `HOW-TO-RUN-LOCALLY.md`) — полезно при активной разработке
frontend с горячей перезагрузкой. Этот, корневой файл — для запуска ВСЕГО
проекта как есть, одной командой (личное использование, стейджинг, сервер).

## `NEXT_PUBLIC_API_URL` и `INTERNAL_API_URL` — зачем два адреса backend

Раньше это был один и тот же адрес — и это была проблема: Next.js встраивает
`NEXT_PUBLIC_API_URL` в код сайта на этапе сборки, а сборка frontend сама
обращается к backend (генерация страниц категорий/товаров), при этом то же
самое значение потом использует браузер каждого посетителя. Внутри
Docker-сети backend виден только по имени сервиса (`backend`) — а браузеру
это имя ничего не говорит.

Решение — развести два адреса:

- **`NEXT_PUBLIC_API_URL`** — то, что видит браузер посетителя. По умолчанию
  `http://localhost:8000/api/v1` (для случая "сайт и Docker на одной
  машине"). Для реального сервера — замените на `https://api.ваш-домен.uz/api/v1`
  и выполните `docker compose up -d --build` заново.
- **`INTERNAL_API_URL`** — то, чем сборка и сервер frontend обращаются к
  backend НАПРЯМУЮ внутри Docker-сети (`http://backend:8000/api/v1`) — не
  нужно менять, браузер посетителя это значение никогда не видит.

Это не архитектурное изменение и не изменение API — `INTERNAL_API_URL` это
обычная (не `NEXT_PUBLIC_`) переменная, Next.js никогда не вшивает такие в
клиентский код, поэтому её можно безопасно задать только для сервера. Если
её не задать вовсе — всё работает как раньше (сервер тоже использует
`NEXT_PUBLIC_API_URL`), это полностью необязательная переменная.
