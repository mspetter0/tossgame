"""PWA / Microsoft Store 아이콘 생성.

store-assets/logo_600x600.png(원본 600×600)를 기준으로 public/icons/ 에
manifest용 아이콘과 maskable 아이콘, apple-touch-icon을 만든다.
실행: python3 tools/make_pwa_icons.py
"""
import os

from PIL import Image

ROOT = '/workspace/projects/toss-brain-challenge'
SRC = f'{ROOT}/store-assets/logo_600x600.png'
OUT = f'{ROOT}/public/icons'
BG = (7, 11, 20, 255)  # --bg #070B14

os.makedirs(OUT, exist_ok=True)
src = Image.open(SRC).convert('RGBA')
print('source', src.size, src.mode)


def flat(size: int) -> Image.Image:
    return src.resize((size, size), Image.LANCZOS)


def maskable(size: int, ratio: float = 0.78) -> Image.Image:
    """중심 안전 영역(지름 80%) 안에 로고를 넣은 maskable 아이콘."""
    canvas = Image.new('RGBA', (size, size), BG)
    inner = int(size * ratio)
    logo = src.resize((inner, inner), Image.LANCZOS)
    off = (size - inner) // 2
    canvas.paste(logo, (off, off), logo)
    return canvas


targets = [
    ('icon-192.png', flat(192)),
    ('icon-512.png', flat(512)),
    ('icon-maskable-192.png', maskable(192)),
    ('icon-maskable-512.png', maskable(512)),
    ('apple-touch-icon-180.png', flat(180)),
]

for name, img in targets:
    path = f'{OUT}/{name}'
    img.save(path, 'PNG', optimize=True)
    print(name, img.size, f'{os.path.getsize(path) / 1024:.1f}KB')
