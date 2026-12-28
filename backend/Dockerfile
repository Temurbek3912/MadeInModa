# syntax=docker/dockerfile:1

# ---- builder: ставим зависимости в отдельный слой для кэширования ----
FROM python:3.12-slim AS builder

WORKDIR /app

RUN pip install --no-cache-dir --upgrade pip

COPY requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

# ---- runtime: минимальный образ без build-инструментов ----
FROM python:3.12-slim AS runtime

# Непривилегированный пользователь — не запускаем процесс как root
RUN groupadd -r app && useradd -r -g app app

WORKDIR /app

COPY --from=builder /root/.local /usr/local
COPY ./app ./app
COPY ./alembic ./alembic
COPY ./alembic.ini .

# Директория для загруженных изображений (см. app/repositories/filesystem/
# image_storage.py) создаётся здесь заранее — если её монтирует named volume
# (docker-compose.yml: moda_media_data), Docker инициализирует volume
# содержимым/правами этой директории из образа при первом запуске.
RUN mkdir -p /app/media && chown -R app:app /app
USER app

EXPOSE 8000

# WEB_CONCURRENCY читается из .env — количество воркеров на инстанс контейнера.
# Горизонтальное масштабирование (несколько реплик этого контейнера за балансировщиком)
# управляется оркестратором (docker-compose --scale / Kubernetes / ECS), а не этим файлом —
# приложение не хранит локального состояния между запросами (см. app/db/base.py).
ENV WEB_CONCURRENCY=2

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers ${WEB_CONCURRENCY}"]
