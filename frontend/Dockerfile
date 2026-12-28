# Multi-stage build — production-образ содержит только собранный .next/standalone
# (сервер `node server.js` с нужными модулями), не dev-зависимости и не исходники TypeScript.
# 10.11.2026: раньше комментарий это обещал, но runner копировал ВЕСЬ .next и ВЕСЬ node_modules
# (с dev-зависимостями) и запускал `npm start` — образ был в разы тяжелее. Теперь на самом деле standalone:
# включается переменной NEXT_OUTPUT на этапе builder (см. next.config.js). Статика (.next/static) и public/
# в standalone НЕ входят — копируются отдельно, так задумано Next.js.

FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* встраиваются в бандл НА ЭТАПЕ СБОРКИ (Next.js ограничение —
# они попадают в клиентский JS как строковые константы, не читаются заново
# в рантайме контейнера) — ОБЯЗАТЕЛЬНО передавать реальный публичный адрес
# backend через --build-arg, например:
#   docker build --build-arg NEXT_PUBLIC_API_URL=https://api.madeinmoda.uz/api/v1 .
# Раньше здесь был запасной адрес http://localhost:8000/api/v1 — сборка
# без --build-arg молча "проходила", но у любого постороннего посетителя
# (включая телефон) localhost указывает на его собственное устройство, а
# не на сервер, и сайт выглядел полностью нерабочим. Теперь при отсутствии
# --build-arg сборка (next.config.js) намеренно упадёт с понятным
# сообщением вместо того, чтобы тихо собраться неработающей.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_REPO_MODE=api
# 2026-08-01: серверный (не NEXT_PUBLIC_) адрес backend для generateStaticParams
# и т.п., вызываемых при сборке — см. подробное объяснение в httpClient.ts.
# Опционально: если не задан, сервер использует NEXT_PUBLIC_API_URL (как и
# было раньше) — ничего не меняется для запуска без Docker.
ARG INTERNAL_API_URL=
ENV INTERNAL_API_URL=${INTERNAL_API_URL}
# 2026-07-31: остальные NEXT_PUBLIC_* переменные (аналитика, кнопка связи,
# Google-вход) раньше не были объявлены как ARG вовсе — они всё равно
# попадали в сборку, но ТОЛЬКО если в контексте сборки случайно оказывался
# заполненный frontend/.env.local (COPY . . копирует всё). Для единого
# корневого docker-compose.yml (см. корень проекта) это ненадёжно — теперь
# передаются явно через --build-arg / docker-compose.yml build.args.
ARG NEXT_PUBLIC_GA_MEASUREMENT_ID=
ARG NEXT_PUBLIC_YANDEX_METRIKA_ID=
ARG NEXT_PUBLIC_WHATSAPP_PHONE=
ARG NEXT_PUBLIC_TELEGRAM_CONTACT_USERNAME=
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID=
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_REPO_MODE=${NEXT_PUBLIC_REPO_MODE}
ENV NEXT_PUBLIC_GA_MEASUREMENT_ID=${NEXT_PUBLIC_GA_MEASUREMENT_ID}
ENV NEXT_PUBLIC_YANDEX_METRIKA_ID=${NEXT_PUBLIC_YANDEX_METRIKA_ID}
ENV NEXT_PUBLIC_WHATSAPP_PHONE=${NEXT_PUBLIC_WHATSAPP_PHONE}
ENV NEXT_PUBLIC_TELEGRAM_CONTACT_USERNAME=${NEXT_PUBLIC_TELEGRAM_CONTACT_USERNAME}
ENV NEXT_PUBLIC_GOOGLE_CLIENT_ID=${NEXT_PUBLIC_GOOGLE_CLIENT_ID}
ENV NEXT_OUTPUT=standalone
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Непривилегированный пользователь — тот же принцип, что и в backend/Dockerfile
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# standalone-сервер слушает HOSTNAME:PORT (без HOSTNAME внутри контейнера он привязался бы к имени хоста
# контейнера и не принял бы запросы снаружи/healthcheck по localhost).
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
# .next/cache (оптимизированные картинки) — запись от имени app, поэтому chown всего каталога.
RUN chown -R app:app /app
USER app
EXPOSE 3000
CMD ["node", "server.js"]
