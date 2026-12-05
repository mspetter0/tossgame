"""Microsoft Store 로고·타일 이미지 생성.

Partner Center [스토어 목록]에 필요한 규격:
- 정사각 로고 300×300 · 150×150 · 71×71 · 44×44 (PNG, 투명 가능)
- 와이드 타일 310×150 (PNG)
원본: store-assets/logo_600x600.png
출력: store-assets/ms-icons/
"""
import os

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = '/workspace/projects/toss-brain-challenge'
SA = f'{ROOT}/store-assets'
OUT = f'{SA}/ms-icons'
SRC = f'{SA}/logo_600x600.png'
FONT = f'{ROOT}/src/assets/fonts'

os.makedirs(OUT, exist_ok=True)
src = Image.open(SRC).convert('RGBA')

for size in (300, 150, 71, 44):
    path = f'{OUT}/ms_logo_{size}x{size}.png'
    src.resize((size, size), Image.LANCZOS).save(path, 'PNG', optimize=True)
    print(os.path.basename(path), size, f'{os.path.getsize(path) / 1024:.1f}KB')

TILE_W, TILE_H, SCALE = 310, 150, 3
html = f"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><style>
@font-face {{ font-family:'Pretendard'; src:url('file://{FONT}/Pretendard-SemiBold.woff2') format('woff2'); font-weight:600; }}
@font-face {{ font-family:'Pretendard'; src:url('file://{FONT}/Pretendard-Bold.woff2') format('woff2'); font-weight:800; }}
* {{ margin:0; padding:0; box-sizing:border-box; }}
html,body {{ width:{TILE_W * SCALE}px; height:{TILE_H * SCALE}px; overflow:hidden; background:#070b14; }}
.tile {{ position:relative; width:100%; height:100%; display:flex; align-items:center; gap:26px; padding:0 34px;
  background:
    radial-gradient(120% 150% at 0% -20%, rgba(49,130,246,.42), transparent 62%),
    radial-gradient(90% 120% at 106% 120%, rgba(160,141,255,.22), transparent 66%),
    linear-gradient(158deg,#0b1426 0%,#070c17 58%,#05080f 100%); }}
.tile::after {{ content:''; position:absolute; inset:0;
  background-image:linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px),
                   linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px);
  background-size:26px 26px; opacity:.5;
  -webkit-mask-image:radial-gradient(70% 80% at 50% 40%, #000 10%, transparent 88%);
  mask-image:radial-gradient(70% 80% at 50% 40%, #000 10%, transparent 88%); }}
.mark {{ position:relative; z-index:2; width:{86 * SCALE}px; height:{86 * SCALE}px; border-radius:{26 * SCALE}px;
  background:linear-gradient(145deg,#6aa8ff,#1b64da); display:grid; place-items:center;
  box-shadow:0 {14 * SCALE}px {30 * SCALE}px -{12 * SCALE}px rgba(49,130,246,.95), inset 0 0 0 1px rgba(255,255,255,.28); }}
.mark i {{ width:{30 * SCALE}px; height:{30 * SCALE}px; border-radius:50%; background:#fff;
  box-shadow:0 0 0 {9 * SCALE}px rgba(255,255,255,.24); }}
.copy {{ position:relative; z-index:2; font-family:'Pretendard',sans-serif; }}
.copy b {{ display:block; font-size:{31 * SCALE}px; font-weight:800; letter-spacing:-{1 * SCALE}px; color:#f5f8ff; line-height:1.05; }}
.copy b em {{ font-style:normal; color:#6aa8ff; margin-left:{3 * SCALE}px; }}
.copy span {{ display:block; margin-top:{10 * SCALE}px; font-size:{15 * SCALE}px; font-weight:600; letter-spacing:-.2px; color:#2ee0a6; }}
</style></head><body>
<div class="tile"><div class="mark"><i></i></div>
  <div class="copy"><b>브레인 펄스<em>60</em></b><span>60초 두뇌·순발력 챌린지</span></div>
</div></body></html>"""

path = f'{SA}/_tile_310x150.html'
with open(path, 'w', encoding='utf-8') as f:
    f.write(html)

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': TILE_W * SCALE, 'height': TILE_H * SCALE}, device_scale_factor=1)
    pg = ctx.new_page()
    pg.goto('file://' + path, wait_until='load')
    pg.evaluate("() => document.fonts.ready")
    pg.wait_for_timeout(400)
    raw = f'{SA}/_raw_ms_tile.png'
    pg.screenshot(path=raw)
    browser.close()

tile = Image.open(raw).convert('RGB').resize((TILE_W, TILE_H), Image.LANCZOS)
tile.save(f'{OUT}/ms_tile_310x150.png', optimize=True)
os.remove(raw)
print('ms_tile_310x150.png', tile.size, f'{os.path.getsize(f"{OUT}/ms_tile_310x150.png") / 1024:.1f}KB')
