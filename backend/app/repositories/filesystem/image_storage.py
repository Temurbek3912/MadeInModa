"""
Реализация `IImageStorage` на локальном диске.

Ограничение (честно зафиксировано, не скрыто): при горизонтальном
масштабировании (требование 8) несколько реплик `api`-контейнера должны
писать в ОБЩИЙ том (shared volume, например NFS/EFS) или за хранилищем
должен стоять общий file storage — иначе загруженное на одну реплику фото
будет недоступно с другой. `docker-compose.yml` монтирует именованный том
(`moda_media_data`) для персистентности между перезапусками контейнера, но
это НЕ решает проблему множественных реплик автоматически. Для реального
горизонтального масштабирования — переключиться на S3-совместимую
реализацию `IImageStorage` (объектное хранилище изначально shared по
природе), что не требует изменений в `ImageUploadService`/роутере.
"""

from __future__ import annotations

import asyncio
from pathlib import Path

from app.core.config import settings


class LocalDiskImageStorage:
    """Реализует протокол `IImageStorage` (app/repositories/interfaces)."""

    def __init__(self, media_root: str | None = None, media_base_url: str | None = None) -> None:
        self._media_root = Path(media_root or settings.MEDIA_ROOT)
        # 29.09.2026: раньше здесь был `(media_base_url or settings.MEDIA_BASE_URL)`,
        # и save() возвращал АБСОЛЮТНЫЙ URL с этим хостом зашитым внутрь —
        # то есть прямо в БД навсегда сохранялось то, что настройщик указал
        # в MEDIA_BASE_URL В МОМЕНТ ЗАГРУЗКИ КОНКРЕТНОГО ФАЙЛА (по умолчанию
        # `http://localhost:8000/media`, см. core/config.py). У backend и
        # frontend в этом проекте разные origin (разные порты, никакого
        # nginx/общего домена перед ними — см. docker-compose.yml), и
        # "localhost" означает разное устройство в зависимости от того, кто
        # смотрит: на той же машине, где крутится backend, — она и есть; с
        # телефона в той же Wi-Fi сети, с другого компьютера, через
        # demo-ссылку — это уже ДРУГОЕ устройство, на котором localhost:8000
        # ничего не поднимает. Итог: реальное загруженное фото было видно
        # только с одной конкретной машины — именно на это владелец
        # пожаловался ("фото которое я загружаю не видно").
        #
        # Теперь здесь только ОТНОСИТЕЛЬНЫЙ путь — без какого-либо хоста
        # вообще. Достраивание до абсолютного URL переехало на фронтенд
        # (frontend/src/lib/media.ts, resolveMediaUrl()) и использует
        # NEXT_PUBLIC_API_URL — адрес, под которым ЭТОТ конкретный билд
        # фронтенда публично видит backend, известный именно в момент
        # ПОКАЗА фото, а не тот, что был актуален в момент загрузки файла.
        # media_base_url/settings.MEDIA_BASE_URL оставлены в сигнатуре и
        # конфиге ради обратной совместимости (на случай кастомного кода,
        # который их передаёт), но больше не участвуют в построении URL —
        # S3ImageStorage (app/repositories/s3/image_storage.py) эта правка
        # не касается: у S3/CDN объективно единый публичный адрес, туда
        # localhost-ловушка структурно не может закрасться.
        del media_base_url
        self._media_root.mkdir(parents=True, exist_ok=True)

    async def save(self, filename: str, content: bytes, content_type: str) -> str:
        del content_type  # не нужен для локального диска — используется в S3-подобных реализациях
        path = self._media_root / filename
        await asyncio.to_thread(path.write_bytes, content)
        return f"/media/{filename}"
