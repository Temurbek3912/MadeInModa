#!/usr/bin/env python3
"""
Генератор demo-фото товаров.

Запуск (из любой директории):
    python backend/scripts/generate_demo_images.py

Зачем это вообще нужно, а не просто ссылки на Unsplash/etc:
  - нет гарантии, что конкретные внешние photo-id будут живы после
    docker rebuild у владельца — сеть может быть недоступна/заблокирована
    на его машине, а хотлинк на внешний домен как раз и даёт ту самую
    "пустую рамку вместо фото" (раздел 4 ТЗ от 28.08.2026);
  - раздел 4 ТЗ прямо разрешает "надёжные placeholder/demo изображения"
    — локально сгенерированные и закоммиченные в репозиторий картинки
    100% работают офлайн, без внешней сетевой зависимости.

Каждый товар получает 2 уникальных JPG (primary + secondary — чтобы
работал hover-свап в ProductCard.tsx) — диагональный градиент в
фирменных цветах ЕГО категории (те же color_from/color_to, что и у
карточки категории на сайте, см. seed_data.DEMO_CATEGORIES — визуально
согласовано), с названием бренда/товара и водяным знаком магазина.

Список товаров/категорий берётся из app.db.seed_data — того же модуля,
что использует seed.py при заполнении БД. Это НЕ импортирует app.db.seed
или app.core.config напрямую (не тянет за собой настроенный .env с БД/JWT
секретами) — только чистые данные.

Выход: frontend/public/demo-products/<slug>-{1,2}.jpg — отдаётся
Next.js как статика, next/image не требует remotePatterns (путь
относительный).

Когда перезапускать: только если меняется список товаров/категорий в
seed_data.py (новый demo-товар, смена цветов категории и т.п.) —
для обычной работы `docker compose up` эти файлы уже лежат в репозитории
и никакой генерации на старте не требуют.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.db.seed_data import DEMO_CATEGORIES, DEMO_PRODUCTS  # noqa: E402

OUT_DIR = BACKEND_ROOT.parent / "frontend" / "public" / "demo-products"
OUT_DIR.mkdir(parents=True, exist_ok=True)

W, H = 900, 1200  # 3:4, совпадает с aspect-[3/4] карточек/страницы товара

FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
F_SERIF = FONT_DIR / "DejaVuSerif.ttf"
F_SANS = FONT_DIR / "DejaVuSans.ttf"
F_SANS_BOLD = FONT_DIR / "DejaVuSans-Bold.ttf"


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def diagonal_gradient(
    size: tuple[int, int], c_from: tuple[int, int, int], c_to: tuple[int, int, int], reverse: bool = False
) -> Image.Image:
    w, h = size
    x = np.linspace(0.0, 1.0, w)
    y = np.linspace(0.0, 1.0, h)
    xv, yv = np.meshgrid(x, y)
    t = (xv + yv) / 2.0
    if reverse:
        t = 1.0 - t
    c_from_a = np.array(c_from, dtype=np.float32)
    c_to_a = np.array(c_to, dtype=np.float32)
    grad = c_from_a[None, None, :] + (c_to_a - c_from_a)[None, None, :] * t[:, :, None]
    return Image.fromarray(grad.astype(np.uint8), mode="RGB")


def add_vignette(img: Image.Image, strength: float = 0.35) -> Image.Image:
    w, h = img.size
    yv, xv = np.mgrid[0:h, 0:w]
    cx, cy = w / 2, h / 2
    dist = np.sqrt(((xv - cx) / (w / 2)) ** 2 + ((yv - cy) / (h / 2)) ** 2)
    dist = np.clip(dist, 0, 1)
    mult = 1.0 - strength * (dist**2)
    arr = np.asarray(img).astype(np.float32)
    arr = arr * mult[:, :, None]
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")


def add_grain(img: Image.Image, seed: int, amount: float = 4.5) -> Image.Image:
    arr = np.asarray(img).astype(np.float32)
    noise = np.random.default_rng(seed).normal(0, amount, arr.shape)
    arr = np.clip(arr + noise, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode="RGB")


def fit_font(
    draw: ImageDraw.ImageDraw, text: str, font_path: Path, max_width: int, start_size: int, min_size: int = 26
) -> ImageFont.FreeTypeFont:
    size = start_size
    while size > min_size:
        font = ImageFont.truetype(str(font_path), size)
        bbox = draw.textbbox((0, 0), text, font=font)
        if bbox[2] - bbox[0] <= max_width:
            return font
        size -= 2
    return ImageFont.truetype(str(font_path), min_size)


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for word in words:
        trial = f"{cur} {word}".strip()
        bbox = draw.textbbox((0, 0), trial, font=font)
        if bbox[2] - bbox[0] <= max_width or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def draw_centered_text(
    draw: ImageDraw.ImageDraw, lines: list[str], font: ImageFont.FreeTypeFont, center_y: int, fill, tracking: int = 0
):
    heights = [draw.textbbox((0, 0), line, font=font)[3] - draw.textbbox((0, 0), line, font=font)[1] for line in lines]
    line_gap = int(font.size * 0.35)
    total_h = sum(heights) + line_gap * (len(lines) - 1)
    y = center_y - total_h / 2
    for line, lh in zip(lines, heights):
        if tracking:
            widths = [draw.textbbox((0, 0), ch, font=font)[2] for ch in line]
            total_w = sum(widths) + tracking * (len(line) - 1)
            x = (W - total_w) / 2
            for ch, cw in zip(line, widths):
                draw.text((x, y), ch, font=font, fill=fill)
                x += cw + tracking
        else:
            bbox = draw.textbbox((0, 0), line, font=font)
            lw = bbox[2] - bbox[0]
            draw.text(((W - lw) / 2, y), line, font=font, fill=fill)
        y += lh + line_gap


def luminance(rgb: tuple[int, int, int]) -> float:
    r, g, b = (c / 255.0 for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def make_image(
    path: Path,
    c_from: tuple[int, int, int],
    c_to: tuple[int, int, int],
    category_label: str,
    brand: str,
    name: str,
    variant: int,
    seed: int,
):
    reverse = variant == 2
    base = diagonal_gradient((W, H), c_from, c_to, reverse=reverse)
    base = add_vignette(base, strength=0.30 if variant == 1 else 0.42)
    base = add_grain(base, seed=seed, amount=4.5)
    base = base.filter(ImageFilter.GaussianBlur(0.4))

    draw = ImageDraw.Draw(base, "RGBA")

    avg = tuple(int((a + b) / 2) for a, b in zip(c_from, c_to))
    light_text = luminance(avg) < 0.55
    text_color = (250, 248, 245, 255) if light_text else (30, 26, 24, 255)
    muted = (250, 248, 245, 160) if light_text else (30, 26, 24, 150)

    # Тонкая рамка-паспарту — ощущение карточки каталога, а не случайного фона
    inset = 26
    draw.rectangle([inset, inset, W - inset, H - inset], outline=(*text_color[:3], 90), width=2)

    # Категория — маленькая капсула в углу
    cat_font = ImageFont.truetype(str(F_SANS_BOLD), 22)
    cat_text = category_label.upper()
    cbbox = draw.textbbox((0, 0), cat_text, font=cat_font)
    cw, ch = cbbox[2] - cbbox[0], cbbox[3] - cbbox[1]
    pad_x, pad_y = 18, 10
    cx0, cy0 = 46, 46
    draw.rounded_rectangle(
        [cx0, cy0, cx0 + cw + pad_x * 2, cy0 + ch + pad_y * 2], radius=999, fill=(*text_color[:3], 36)
    )
    draw.text((cx0 + pad_x, cy0 + pad_y - cbbox[1]), cat_text, font=cat_font, fill=text_color)

    # Бренд — трекинг (буквы вразрядку) над названием
    brand_font = ImageFont.truetype(str(F_SANS), 26)
    brand_y = H * 0.44 if variant == 1 else H * 0.62
    draw_centered_text(draw, [brand.upper()], brand_font, int(brand_y), fill=muted, tracking=6)

    # Название товара — крупный сериф, по центру, с автоподбором размера и переносом
    name_font = fit_font(draw, name, F_SERIF, max_width=W - 180, start_size=64, min_size=34)
    lines = wrap_text(draw, name, name_font, max_width=W - 160)
    if len(lines) > 3:
        lines = lines[:3]
    name_y = H * 0.52 if variant == 1 else H * 0.70
    draw_centered_text(draw, lines, name_font, int(name_y), fill=text_color)

    # Водяной знак магазина внизу
    wm_font = ImageFont.truetype(str(F_SANS), 20)
    draw_centered_text(draw, ["MADE IN MODA"], wm_font, H - 64, fill=muted, tracking=5)

    base.convert("RGB").save(path, "JPEG", quality=84, optimize=True)


def main() -> None:
    categories = {c[0]: (hex_to_rgb(c[2]), hex_to_rgb(c[3]), c[5]) for c in DEMO_CATEGORIES}
    made = 0
    for i, (slug, name, brand, *_rest) in enumerate(DEMO_PRODUCTS):
        category_slug = _rest[2]  # (price, compare_at, category_slug, is_new, ...)
        c_from, c_to, cat_label = categories[category_slug]
        for variant in (1, 2):
            out_path = OUT_DIR / f"{slug}-{variant}.jpg"
            make_image(out_path, c_from, c_to, cat_label, brand, name, variant, seed=i * 2 + variant)
            made += 1
    print(f"[generate_demo_images] Готово: {made} файлов → {OUT_DIR}")


if __name__ == "__main__":
    main()
