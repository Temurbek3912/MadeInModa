"""
Реализация `IImageStorage` на S3-совместимом объектном хранилище (волна 2,
п.2.2 техаудита от 2026-07-06).

БЫЛО: единственная реализация — `LocalDiskImageStorage`, которая честно
документирует свою границу (см. её докстринг): несколько реплик `api` без
общего тома пишут в РАЗНЫЕ файловые системы, поэтому фото, загруженное на
одну реплику, недоступно с другой — блокер для горизонтального
масштабирования (раздел 13 аудита, "Миллионы изображений").

СТАЛО: `S3ImageStorage` реализует ТОТ ЖЕ протокол `IImageStorage` (см.
`app/repositories/interfaces/image_storage.py`) — `ImageUploadService` и
роутер загрузки изображений НЕ ЗНАЮТ, какая реализация активна, и не
требуют изменений при переключении (`IMAGE_STORAGE_BACKEND=s3` в `.env`).
Объектное хранилище by design shared между всеми репликами — сама причина
существования блокера исчезает, а не "чинится" ad hoc.

Работает с любым S3-совместимым провайдером (не только AWS): достаточно
указать `S3_ENDPOINT_URL` — MinIO/DigitalOcean Spaces/Cloudflare R2/Yandex
Object Storage используют тот же протокол. `S3_PUBLIC_BASE_URL` — отдельный
публичный домен (обычно CDN перед бакетом, например CloudFront/Cloudflare)
— если не задан, используется прямой virtual-hosted URL самого бакета.

`boto3` не имеет официального async-клиента — вызов синхронного клиента
обёрнут в `asyncio.to_thread(...)`, тот же паттерн, что уже используется в
`LocalDiskImageStorage` для `path.write_bytes(...)`.
"""

import asyncio
from functools import cached_property
from typing import Any

import boto3

from app.core.config import settings


class S3ImageStorage:
    """Реализует протокол `IImageStorage` (app/repositories/interfaces)."""

    def __init__(
        self,
        *,
        bucket: str | None = None,
        region: str | None = None,
        endpoint_url: str | None = None,
        access_key_id: str | None = None,
        secret_access_key: str | None = None,
        public_base_url: str | None = None,
        acl: str | None = None,
    ) -> None:
        self._bucket = bucket or settings.S3_BUCKET
        self._region = region or settings.S3_REGION
        self._endpoint_url = endpoint_url or settings.S3_ENDPOINT_URL or None
        self._access_key_id = access_key_id or settings.S3_ACCESS_KEY_ID or None
        self._secret_access_key = secret_access_key or settings.S3_SECRET_ACCESS_KEY or None
        self._public_base_url = (public_base_url or settings.S3_PUBLIC_BASE_URL or "").rstrip(
            "/"
        ) or None
        # НЕ ставим ACL по умолчанию: начиная с апреля 2023 у новых бакетов
        # AWS S3 Object Ownership по умолчанию — "Bucket owner enforced"
        # (ACL отключены), и `PutObject` с любым `ACL` на таком бакете упадёт
        # с `AccessControlListNotSupported`. Публичный доступ на чтение для
        # современных бакетов настраивается bucket policy или через
        # CloudFront Origin Access Control — вне области ответственности
        # клиента загрузки. `acl`/`S3_ACL` — опция для провайдеров, где ACL
        # всё ещё стандартный путь (MinIO, старые бакеты с ACL включённым).
        self._acl = acl or settings.S3_ACL or None

        if not self._bucket:
            raise ValueError(
                "S3_BUCKET не задан — обязателен при IMAGE_STORAGE_BACKEND=s3 (см. .env.example)"
            )

    @cached_property
    def _client(self) -> Any:
        # Ленивая инициализация: если явные ключи не заданы, boto3 сам
        # использует стандартную цепочку поиска учётных данных (переменные
        # окружения AWS_*, ~/.aws/credentials, IAM-роль инстанса/задачи) —
        # это то, что ожидается при реальном деплое в облаке (не хардкодить
        # ключи, если инстанс уже имеет IAM-роль с нужными правами).
        kwargs: dict[str, Any] = {"region_name": self._region}
        if self._endpoint_url:
            kwargs["endpoint_url"] = self._endpoint_url
        if self._access_key_id and self._secret_access_key:
            kwargs["aws_access_key_id"] = self._access_key_id
            kwargs["aws_secret_access_key"] = self._secret_access_key
        return boto3.client("s3", **kwargs)

    async def save(self, filename: str, content: bytes, content_type: str) -> str:
        put_kwargs: dict[str, Any] = {
            "Bucket": self._bucket,
            "Key": filename,
            "Body": content,
            "ContentType": content_type,
        }
        if self._acl:
            put_kwargs["ACL"] = self._acl
        await asyncio.to_thread(self._client.put_object, **put_kwargs)
        return f"{self._public_url_base}/{filename}"

    @property
    def _public_url_base(self) -> str:
        if self._public_base_url:
            return self._public_base_url
        if self._endpoint_url:
            # MinIO/совместимые: path-style URL (endpoint/bucket/key).
            return f"{self._endpoint_url.rstrip('/')}/{self._bucket}"
        # Настоящий AWS S3: стандартный virtual-hosted URL.
        return f"https://{self._bucket}.s3.{self._region}.amazonaws.com"
