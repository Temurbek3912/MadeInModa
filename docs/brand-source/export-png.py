"""Пересобирает растровые файлы сайта из векторных логотипов `frontend/public/brand/*.svg`.

Нужно, если логотип заменили (новые SVG в `frontend/public/brand/`): растровые копии сами не обновятся.
Требует: `rsvg-convert` (пакет librsvg2-bin) и Python с Pillow (`pip install pillow`).
Запуск из любой папки: `python3 docs/brand-source/export-png.py`

Что пишет:
  frontend/src/app/icon.svg            значок вкладки (знак «IN-сумка», розовый на прозрачном)
  frontend/src/app/favicon.ico         то же, 16/32/48 px — для старых браузеров
  frontend/src/app/apple-icon.png      180×180, иконка на экране «Домой» iPhone (розовый знак на чёрном)
  frontend/public/og-default.png       1200×630, превью ссылки в мессенджерах (логотип с девушкой на светлом фоне)
  frontend/public/logo.png             512×512 на белом, для разметки Organization.logo (JSON-LD, поисковики)
"""
import os, shutil, subprocess, tempfile
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
B = f'{ROOT}/frontend/public/brand'
APP = f'{ROOT}/frontend/src/app'
PUB = f'{ROOT}/frontend/public'
T = tempfile.mkdtemp()


def render(svg, w, name):
    out = f'{T}/{name}.png'
    subprocess.run(['rsvg-convert', '-w', str(w), svg, '-o', out], check=True)
    return Image.open(out).convert('RGBA')


shutil.copy(f'{B}/logo-mark.svg', f'{APP}/icon.svg')

render(f'{B}/logo-mark.svg', 256, 'mark256').save(f'{APP}/favicon.ico', format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])

mk = render(f'{B}/logo-mark.svg', 124, 'mark124')
ap = Image.new('RGBA', (180, 180), (10, 10, 10, 255))
ap.alpha_composite(mk, ((180 - mk.width) // 2, (180 - mk.height) // 2))
ap.convert('RGB').save(f'{APP}/apple-icon.png', optimize=True)

lk = render(f'{B}/logo-lockup.svg', 900, 'lockup900')
og = Image.new('RGBA', (1200, 630), (246, 242, 246, 255))
og.alpha_composite(lk, ((1200 - lk.width) // 2, (630 - lk.height) // 2))
og.convert('RGB').save(f'{PUB}/og-default.png', optimize=True)

lg = render(f'{B}/logo-lockup.svg', 456, 'lockup456')
sq = Image.new('RGBA', (512, 512), (255, 255, 255, 255))
sq.alpha_composite(lg, ((512 - lg.width) // 2, (512 - lg.height) // 2))
sq.convert('RGB').save(f'{PUB}/logo.png', optimize=True)
print('готово')
