"""반응 라운드 단독 검증: 신호가 몇 번 오고, 탭이 어떻게 반영되는지 기록."""
import time
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:5193/'
with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(URL, wait_until='domcontentloaded')
    page.wait_for_selector('h1')
    page.wait_for_timeout(500)
    page.click('text=60초 챌린지 시작')
    page.wait_for_selector('.reflex-arena', timeout=12000)
    box = page.locator('.reflex-arena').bounding_box()
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    print('arena', box)
    last = ''
    hits = 0
    t0 = time.time()
    while time.time() - t0 < 16:
        cls = page.evaluate("() => document.querySelector('.reflex-arena')?.className || 'gone'")
        phase = 'go' if 'is-go' in cls else 'trap' if 'is-trap' in cls else 'other'
        if phase != last:
            print(f'{time.time()-t0:5.2f} {phase} | score={page.locator(".hud-score").inner_text()}')
            last = phase
        if phase == 'go':
            page.mouse.click(cx, cy)
            hits += 1
            page.wait_for_timeout(120)
        page.wait_for_timeout(50)
    print('hits', hits, 'score', page.locator('.hud-score').inner_text())
    print('errors', errs)
    browser.close()
