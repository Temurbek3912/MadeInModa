"""
Зеркало `UploadedImage` из `ImageUploadService.ts`.

Сигнатура (`url`, `alt`, `width`, `height`) намеренно не меняется — сам
TS-комментарий фиксирует это как требование: "Сигнатура (File → Promise
<UploadedImage>) останется прежней, поэтому компоненты (ProductFormModal)
не потребуют изменений". Меняется только СОДЕРЖИМОЕ `url` — раньше
`data:` URL, теперь настоящий `https://.../media/...`.

`srcset` (волна 3, п.C.3 техаудита от 2026-07-06) — НОВОЕ, необязательное
поле, добавленное поверх, а не вместо: `url`/`width`/`height` остаются
единственным источником данных для клиентов, которые ещё не знают про
srcset (обратная совместимость), `srcset` — дополнительные размеры
(JPEG+WebP на каждую ширину) для `<img srcset>` тех клиентов, что уже
умеют его использовать.
"""

from app.schemas.base import CamelModel


class ImageSrcsetEntry(CamelModel):
    width: int
    url: str
    url_webp: str


class UploadedImageDTO(CamelModel):
    url: str
    alt: str
    width: int
    height: int
    srcset: list[ImageSrcsetEntry] = []
