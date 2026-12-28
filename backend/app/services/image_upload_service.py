"""
Зеркало `ImageUploadService.ts`.

TS-комментарий сам описывает переход: "TODO BACKEND: когда подключится
FastAPI, эта функция превратится в реальную загрузку на Cloudinary/S3 —
uploadImage() станет делать multipart/form-data POST и возвращать
настоящий URL вместо data:". Это и есть та реализация — тот же контракт
(`UploadedImage { url, alt, width, height }`), то же ограничение типов
(jpeg/png/webp) и размера (15 МБ на входе), тот же ресайз до 1200px и
JPEG-качество 0.82 — только пересчитано на сервере через Pillow вместо
браузерного `<canvas>`.

Одно необходимое серверное дополнение, которого не было и не могло быть
у клиента: `ImageOps.exif_transpose()`. Браузер при рисовании File в
canvas сам учитывает EXIF-ориентацию (комментарий в оригинале это прямо
отмечает), Pillow — нет по умолчанию. Без явного transpose фото,
снятые на телефон в портретной ориентации, оказались бы повёрнуты после
серверной обработки — это была бы регрессия, а не нейтральный перенос.

Волна 3, п.C.3 техаудита от 2026-07-06: адаптивные изображения. `url`/
`width`/`height` — по-прежнему единственный, самый крупный (до 1200px)
JPEG-вариант (обратная совместимость — старые клиенты, ещё не знающие про
`srcset`, продолжают работать без изменений). Дополнительно генерируются
и загружаются варианты по 400/800/1200px в JPEG И WebP (WebP — заметно
меньше при сравнимом качестве, но не все клиенты пока умеют его
рендерить — оба формата на каждую ширину, выбор за `<picture>`/`srcset`
на фронтенде). Размеры больше исходного изображения не генерируются
(апскейл не добавляет качества, только вес).
"""

from __future__ import annotations

import io
import uuid

from PIL import Image, ImageOps

from app.core.exceptions import ValidationAppError
from app.repositories.interfaces.image_storage import IImageStorage
from app.schemas.image import ImageSrcsetEntry, UploadedImageDTO

_ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
_MAX_INPUT_BYTES = 15 * 1024 * 1024  # 15 МБ — 1:1 с validateFile() на фронте
_MAX_DIMENSION = 1200
_JPEG_QUALITY = 82  # 0.82 * 100 — Pillow использует шкалу 0-100
_WEBP_QUALITY = 80
_SRCSET_WIDTHS = (400, 800, 1200)  # волна 3, п.C.3 — типичные брейкпоинты витрины


def _resize_within(image: Image.Image, max_dimension: int) -> Image.Image:
    """Вписывает в квадрат `max_dimension`×`max_dimension`, сохраняя пропорции. Не апскейлит."""
    width, height = image.size
    scale = min(1.0, max_dimension / max(width, height))
    if scale >= 1.0:
        return image
    new_size = (round(width * scale), round(height * scale))
    return image.resize(new_size, Image.Resampling.LANCZOS)


def _encode_jpeg(image: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=_JPEG_QUALITY)
    return buffer.getvalue()


def _encode_webp(image: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=_WEBP_QUALITY)
    return buffer.getvalue()


class ImageUploadService:
    def __init__(self, storage: IImageStorage) -> None:
        self._storage = storage

    async def upload(self, *, filename: str, content: bytes) -> UploadedImageDTO:
        if len(content) > _MAX_INPUT_BYTES:
            raise ValidationAppError("Файл слишком большой (максимум 15 МБ)")

        try:
            probe = Image.open(io.BytesIO(content))
            probe.verify()
            # verify() делает объект непригодным для дальнейшей работы — переоткрываем.
            image: Image.Image = Image.open(io.BytesIO(content))
        except Exception as exc:
            raise ValidationAppError("Не удалось прочитать изображение") from exc

        mime = Image.MIME.get(image.format or "")
        if mime not in _ALLOWED_CONTENT_TYPES:
            raise ValidationAppError("Поддерживаются только файлы JPG, PNG и WEBP")

        image = ImageOps.exif_transpose(image) or image
        image = image.convert(
            "RGB"
        )  # PNG/WEBP могут быть с альфа-каналом — JPEG её не поддерживает

        # --- Основной вариант (обратная совместимость: url/width/height) -----
        primary = _resize_within(image, _MAX_DIMENSION)
        primary_width, primary_height = primary.size
        primary_filename = f"{uuid.uuid4().hex}.jpg"
        primary_url = await self._storage.save(
            primary_filename, _encode_jpeg(primary), "image/jpeg"
        )

        # --- Дополнительные размеры для srcset (волна 3, п.C.3) ---------------
        srcset: list[ImageSrcsetEntry] = []
        for target_width in _SRCSET_WIDTHS:
            if target_width >= primary_width:
                # >= primary_width — уже покрыто основным вариантом ниже
                # (иначе получили бы два раза один и тот же размер: 1200px
                # брейкпоинт из _SRCSET_WIDTHS дублировал бы _MAX_DIMENSION).
                continue
            variant = _resize_within(image, target_width)
            variant_width = variant.size[0]
            jpeg_url = await self._storage.save(
                f"{uuid.uuid4().hex}-{variant_width}w.jpg", _encode_jpeg(variant), "image/jpeg"
            )
            webp_url = await self._storage.save(
                f"{uuid.uuid4().hex}-{variant_width}w.webp", _encode_webp(variant), "image/webp"
            )
            srcset.append(ImageSrcsetEntry(width=variant_width, url=jpeg_url, url_webp=webp_url))

        # Основной вариант тоже получает WebP-эквивалент в srcset — иначе
        # самый крупный (и чаще всего показываемый на десктопе) размер не
        # получил бы преимущества WebP вообще.
        primary_webp_url = await self._storage.save(
            f"{uuid.uuid4().hex}-{primary_width}w.webp", _encode_webp(primary), "image/webp"
        )
        srcset.append(
            ImageSrcsetEntry(width=primary_width, url=primary_url, url_webp=primary_webp_url)
        )
        srcset.sort(key=lambda entry: entry.width)

        alt = filename.rsplit(".", 1)[0] if "." in filename else filename

        return UploadedImageDTO(
            url=primary_url,
            alt=alt,
            width=primary_width,
            height=primary_height,
            srcset=srcset,
        )
