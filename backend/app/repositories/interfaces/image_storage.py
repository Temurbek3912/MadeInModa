"""
Абстракция хранилища изображений.

Не имеет прямого TS-аналога (на фронте это был localStorage напрямую) —
но следует той же дисциплине, что и остальные `repositories/interfaces/*`:
Service-слой (`ImageUploadService`) зависит только от этого протокола, не
от конкретной реализации. Сейчас есть только `LocalDiskImageStorage`
(`app/repositories/filesystem/image_storage.py`) — локальный диск,
подходит для разработки и однонодового деплоя. Реальное объектное
хранилище (S3/Cloudinary), упомянутое в `PROJECT_HANDOFF.md` как ещё не
реализованное, подключается новым классом, реализующим этот же протокол,
без изменения `ImageUploadService` или роутера.
"""

from typing import Protocol


class IImageStorage(Protocol):
    async def save(self, filename: str, content: bytes, content_type: str) -> str:
        """Сохраняет файл, возвращает публичный URL, по которому он будет доступен."""
        ...
