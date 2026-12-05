"""스토어 자산(앱 로고 600x600, 썸네일 1932x828)을 HTML → Playwright → PNG로 렌더링."""
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = '/workspace/projects/toss-brain-challenge'
JOBS = [
    ('logo_600x600.html', 600, 600, 'logo_600x600.png'),
    ('thumbnail_1932x828.html', 1932, 828, 'thumbnail_1932x828.png'),
]


def render(name, w, h, out):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(
            viewport={'width': w, 'height': h},
            device_scale_factor=2,
            locale='ko-KR',
        )
        page = ctx.new_page()
        page.goto(f'file://{ROOT}/store-assets/{name}', wait_until='load')
        page.wait_for_timeout(700)
        tmp = f'{ROOT}/store-assets/_raw_{out}'
        page.screenshot(path=tmp)
        browser.close()
    im = Image.open(tmp)
    print(name, 'raw', im.size)
    im = im.convert('RGB').resize((w, h), Image.LANCZOS)
    im.save(f'{ROOT}/store-assets/{out}', optimize=True)
    return f'{ROOT}/store-assets/{out}'


if __name__ == '__main__':
    for job in JOBS:
        if len(sys.argv) > 1 and sys.argv[1] not in job[0]:
            continue
        print(render(*job))
