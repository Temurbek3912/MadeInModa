"""
Централизованные настройки приложения.

Требование проекта: ВСЕ настройки приходят только из .env (через переменные
окружения), никаких хардкодов конфигурации в коде. Pydantic Settings читает
.env автоматически и валидирует типы при старте — если обязательная
переменная отсутствует, приложение не запустится (fail-fast).
"""

from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # --- Приложение ---
    PROJECT_NAME: str = "Made in Moda API"
    VERSION: str = "0.1.0"
    ENVIRONMENT: str = "local"  # local | staging | production
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # --- База данных ---
    DATABASE_URL: str
    # Волна 3, п.C.2 техаудита от 2026-07-06: готовность к read-реплике НА
    # УРОВНЕ КОДА — пусто по умолчанию означает "реплики пока нет", читающие
    # запросы каталога/поиска идут туда же, куда и раньше (см.
    # `database_url_for_reads` ниже). Задать реальный URL реплики позже —
    # чисто конфигурационное изменение, без правок кода.
    DATABASE_URL_REPLICA: str = ""
    # Волна 3, п.B.2 техаудита от 2026-07-06: значения по умолчанию
    # SQLAlchemy (pool_size=5) рассчитаны на разработку. При нескольких
    # репликах api считать: DB_POOL_SIZE × реплики < max_connections
    # (Postgres, `SHOW max_connections;`).
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 5

    @property
    def database_url_for_reads(self) -> str:
        return self.DATABASE_URL_REPLICA or self.DATABASE_URL

    # --- Redis (нужен для refresh-токенов с revoke, см. Фазу D) ---
    REDIS_URL: str

    # --- JWT / аутентификация ---
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    # Волна 3, п.B.4 техаудита: намеренно короче access-токена — окно между
    # проверкой пароля и вводом TOTP-кода должно быть маленьким.
    MFA_PENDING_TOKEN_EXPIRE_MINUTES: int = 5

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def _validate_jwt_secret_length(cls, value: str) -> str:
        """
        RFC 7518 §3.2 требует минимум 32 байта для HMAC-SHA256 (HS256).
        Короткий секрет ослабляет подпись до уровня, уязвимого к перебору —
        найдено в ходе security-аудита (Фаза D/F), проверяется здесь, а не
        оставляется на усмотрение того, кто заполняет .env.

        2026-08-28: одной длины оказалось недостаточно — плейсхолдер из
        .env.example (`CHANGE_ME_GENERATE_A_RANDOM_64_BYTE_SECRET`) сам по
        себе 42 байта, то есть проходил ЭТУ проверку молча. Это не просто
        "слабый" секрет, а ПУБЛИЧНО ИЗВЕСТНЫЙ — любой, кто видел этот
        репозиторий (а его увидят соавторы, ревьюеры, будущие сессии),
        знает его дословно и может подделать admin JWT. Явно отклоняем
        известные плейсхолдеры отдельной, более понятной ошибкой, а не
        полагаемся на то, что длина случайно не совпадёт с настоящей.
        """
        if len(value.encode("utf-8")) < 32:
            raise ValueError(
                "JWT_SECRET_KEY должен быть не короче 32 байт (RFC 7518). "
                'Сгенерируйте: python -c "import secrets; print(secrets.token_urlsafe(64))"'
            )
        if "CHANGE_ME" in value.upper() or value == "CHANGE_ME_GENERATE_A_RANDOM_64_BYTE_SECRET":
            raise ValueError(
                "JWT_SECRET_KEY оставлен как плейсхолдер из .env.example — это ПУБЛИЧНО "
                "известное значение, а не секрет. Сгенерируйте настоящий и замените в .env: "
                'python -c "import secrets; print(secrets.token_urlsafe(64))"'
            )
        return value

    # --- CORS ---
    CORS_ORIGINS: str = ""

    # Волна 3, п.A.2 техаудита от 2026-07-06: доверенные прокси для
    # X-Forwarded-For/X-Forwarded-Proto. Пусто по умолчанию (secure by
    # default) — заголовкам от кого угодно доверять нельзя: без этой
    # настройки, но за реальным балансировщиком, `request.client.host`
    # (используется rate limiting'ом, волна 1 п.1.4) — это IP самого
    # балансировщика ОДИН на всех посетителей (либо лимит общий на всех,
    # либо, если приложение по ошибке доверяет X-Forwarded-For от кого
    # угодно, лимит обходится подделкой заголовка). Задайте реальные IP
    # балансировщика (через запятую) — и ТОЛЬКО тогда заголовку доверяют.
    # НЕ включать, если приложение не стоит за известным прокси.
    TRUSTED_PROXY_IPS: str = ""

    @property
    def trusted_proxy_ips_list(self) -> list[str]:
        return [ip.strip() for ip in self.TRUSTED_PROXY_IPS.split(",") if ip.strip()]

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    # --- Хранение изображений ---
    # См. app/services/image_storage.py: локальное хранение на диске —
    # реализация по умолчанию, не единственно возможная (интерфейс
    # IImageStorage абстрагирует хранилище; S3/Cloudinary подключаются
    # отдельной реализацией без изменения вызывающего кода).
    MEDIA_ROOT: str = "/app/media"
    MEDIA_BASE_URL: str = "http://localhost:8000/media"

    # --- Хранилище изображений: local | s3 (волна 2, п.2.2 техаудита) ---
    # "local" (по умолчанию) — LocalDiskImageStorage, подходит для
    # разработки/однонодового деплоя. "s3" — S3ImageStorage, обязателен
    # для горизонтального масштабирования (несколько реплик api).
    IMAGE_STORAGE_BACKEND: str = "local"
    S3_BUCKET: str = ""
    S3_REGION: str = "us-east-1"
    S3_ENDPOINT_URL: str = ""  # пусто = настоящий AWS S3; иначе MinIO/R2/Spaces/...
    S3_ACCESS_KEY_ID: str = ""  # пусто = стандартная цепочка учётных данных boto3 (IAM-роль и т.п.)
    S3_SECRET_ACCESS_KEY: str = ""
    S3_PUBLIC_BASE_URL: str = ""  # пусто = прямой URL бакета; обычно домен CDN перед бакетом
    S3_ACL: str = ""  # пусто = не передавать ACL (современные бакеты AWS его не поддерживают)

    # --- Rate limiting (волна 1, п.1.4 техаудита от 2026-07-06) ---
    # БЫЛО: ограничений частоты запросов не было ни на одном эндпоинте.
    # Значения — строки формата библиотеки `limits` ("5/minute",
    # "100/hour" и т.д.). Читаются ДИНАМИЧЕСКИ (см. app/core/rate_limit.py)
    # при каждом запросе, а не один раз при регистрации роута — это даёт
    # тестам возможность подкрутить лимит на лету под конкретный тест, не
    # трогая остальной тестовый набор. Хранилище счётчиков — Redis (тот же
    # REDIS_URL), общее между репликами API, а не per-process.
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_LOGIN: str = "10/minute"  # /auth/login, /auth/owner-login — строже всего
    RATE_LIMIT_REFRESH: str = "30/minute"  # /auth/refresh
    RATE_LIMIT_ORDERS: str = "20/minute"  # POST /orders — гостевой чекаут
    RATE_LIMIT_REVIEWS: str = "10/minute"  # POST /reviews — гостевые отзывы

    # --- Логирование и мониторинг ошибок (волна 2, п.2.1 техаудита) ---
    LOG_LEVEL: str = "INFO"
    SENTRY_DSN: str = ""  # пусто = Sentry не инициализируется (безопасно для dev/тестов)

    # --- Уведомления в Telegram (2026-07, фаза 2 бэклога, п.7; 2026-08-11:
    # разделено на ДВА отдельных бота по запросу владельца — сотрудникам и
    # клиентам) — Bot API бесплатно, без лимитов на такой объём заказов.
    # Пусто = уведомление не отправляется, только логируется — см.
    # app/tasks/notifications.py (тот же принцип, что и у SENTRY_DSN выше).

    # Бот для сотрудников — только отправка, в один общий чат (не лично
    # каждому — так решил владелец). Раньше назывался TELEGRAM_BOT_TOKEN/
    # TELEGRAM_CHAT_ID (до появления клиентского бота differentiation не
    # требовалась) — переименовано, чтобы не путать с клиентским ниже.
    STAFF_TELEGRAM_BOT_TOKEN: str = ""
    STAFF_TELEGRAM_CHAT_ID: str = ""

    # Бот для клиентов — единственный бот в проекте, который ПРИНИМАЕТ
    # сообщения (для привязки аккаунта клиента через /start, см.
    # app/api/v1/routers/telegram_webhook.py), не только отправляет.
    # CUSTOMER_TELEGRAM_WEBHOOK_SECRET — секрет, который Telegram присылает
    # обратно в заголовке X-Telegram-Bot-Api-Secret-Token при каждом
    # вызове вебхука (задаётся один раз при регистрации вебхука через
    # setWebhook) — без проверки этого заголовка кто угодно мог бы слать
    # POST на наш вебхук-эндпоинт, притворяясь Telegram.
    CUSTOMER_TELEGRAM_BOT_TOKEN: str = ""
    CUSTOMER_TELEGRAM_BOT_USERNAME: str = ""  # без @, для сборки диплинка t.me/<username>?start=...
    CUSTOMER_TELEGRAM_WEBHOOK_SECRET: str = ""

    # --- Вход покупателей через Google (2026-07) ---
    # Client ID из Google Cloud Console (OAuth 2.0 Client IDs, тип "Web
    # application") — КРИТИЧНО для безопасности: без проверки claim `aud`
    # против этого значения чужой валидный Google ID-токен (выданный ЛЮБОМУ
    # приложению) прошёл бы нашу проверку подписи. Пусто = вход через Google
    # выключен (эндпоинт вернёт понятную ошибку конфигурации, не 500).
    GOOGLE_OAUTH_CLIENT_ID: str = ""


@lru_cache
def get_settings() -> Settings:
    """Settings создаются один раз за процесс (lru_cache) — дешёвый Depends()."""
    return Settings()


settings = get_settings()
