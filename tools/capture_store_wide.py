"""Microsoft Store용 스크린샷 캡처 — 한 판을 실제로 플레이해서 뽑는다.

스토어 규격(2026-12 기준):
  - Desktop 스크린샷: PNG, 1366×768 이상, 가로/세로 모두 허용, 최대 10장
출력
  - store-assets/ms-appwindow/store-{W}x{H}-{screen}.png  : 업로드용 원본(PNG)
  - public/screenshots/store-{W}x{H}-{screen}.jpg         : PWA manifest용(압축)

해상도 3종
  1920×1080 (가로, 권장) · 1366×768 (가로, 최소 규격) · 540×960 @2x → 1080×1920 (세로, 폰 비율)

사전: python3 -m http.server 5199 -d dist
실행: python3 tools/capture_store_wide.py
"""
import json
import os
import re
import time

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = '/workspace/projects/toss-brain-challenge'
PNG_DIR = f'{ROOT}/store-assets/ms-appwindow'
JPG_DIR = f'{ROOT}/public/screenshots'
URL = os.environ.get('STORE_SHOT_URL', 'http://127.0.0.1:5199/')

for d in (PNG_DIR, JPG_DIR):
    os.makedirs(d, exist_ok=True)

log = {}

# (viewport width, height, device_scale_factor, 태그)
PASSES = [
    (1920, 1080, 1, 'store-1920x1080', True),
    (1366, 768, 1, 'store-1366x768', True),
    (540, 960, 2, 'store-1080x1920', False),
]


def note(k, v):
    log[k] = v
    print(f'[{k}] {v}')


def shoot(page, tag, screen, with_jpg):
    png = f'{PNG_DIR}/{tag}-{screen}.png'
    page.screenshot(path=png)
    im = Image.open(png).convert('RGB')
    if with_jpg:
        im.save(f'{JPG_DIR}/{tag}-{screen}.jpg', 'JPEG', quality=88, optimize=True, progressive=True)
    log[f'{tag}-{screen}'] = f'{im.size[0]}x{im.size[1]}'


def click_math_answer(page):
    text = page.locator('.math-q').first.inner_text()
    m = re.match(r'\s*(\d+)\s*([+\-−×])\s*(\d+)', text)
    if not m:
        return False
    a, op, b = int(m.group(1)), m.group(2), int(m.group(3))
    ans = a + b if op == '+' else a - b if op in '-−' else a * b
    btns = page.locator('.option-grid .opt-btn')
    for i in range(btns.count()):
        if btns.nth(i).inner_text().strip() == str(ans):
            btns.nth(i).click(force=True, timeout=1500)
            return True
    return False


def click_stroop_answer(page):
    idx = page.evaluate(
        """() => {
            const word = document.querySelector('.stroop-word');
            if (!word) return -1;
            const ink = getComputedStyle(word).color;
            const btns = [...document.querySelectorAll('.option-grid .opt-btn')];
            for (let i=0;i<btns.length;i++) {
                const dot = btns[i].querySelector('.opt-dot');
                if (dot && getComputedStyle(dot).backgroundColor === ink) return i;
            }
            return -1;
        }"""
    )
    if idx >= 0:
        page.locator('.option-grid .opt-btn').nth(idx).click(force=True, timeout=1500)
        return True
    return False


def play_round(browser, w, h, dsf, tag, with_jpg):
    ctx = browser.new_context(
        viewport={'width': w, 'height': h},
        device_scale_factor=dsf,
        locale='ko-KR',
        timezone_id='Asia/Seoul',
    )
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

    page.goto(URL, wait_until='domcontentloaded')
    page.wait_for_selector('h1', timeout=20000)
    page.evaluate("() => localStorage.clear()")
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('h1', timeout=20000)
    page.wait_for_timeout(1500)
    shoot(page, tag, 'home', with_jpg)

    page.click('text=60초 챌린지 시작')
    page.wait_for_selector('.hud-row', timeout=15000)
    page.wait_for_timeout(2600)

    # STAGE 1 — 반응 (사람 수준 300ms)
    page.wait_for_selector('.reflex-arena', timeout=10000)
    box = page.locator('.reflex-arena').bounding_box()
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    hits = 0
    deadline = time.time() + 16
    while time.time() < deadline:
        cls = page.evaluate("() => document.querySelector('.reflex-arena')?.className || ''")
        if 'is-go' in cls:
            page.wait_for_timeout(300)
            page.mouse.click(cx, cy)
            hits += 1
            page.wait_for_timeout(470)
        else:
            page.wait_for_timeout(40)

    # STAGE 2 — 색깔 함정
    page.wait_for_selector('.stroop-word', timeout=8000)
    correct = 0
    captured = 0
    deadline = time.time() + 14
    while time.time() < deadline:
        if page.locator('.stroop-word').count() and click_stroop_answer(page):
            correct += 1
            page.wait_for_timeout(185)
            if correct == 5 and captured == 0:
                for _ in range(20):
                    if page.locator('.float-score').count() == 0:
                        break
                    page.wait_for_timeout(60)
                page.wait_for_timeout(80)
                shoot(page, tag, 'play', with_jpg)
                captured += 1
        else:
            page.wait_for_timeout(50)

    # STAGE 3 — 순간 기억
    page.wait_for_selector('.mem-grid', timeout=8000)
    seq, last, solved = [], None, 0
    deadline = time.time() + 15
    while time.time() < deadline:
        st = page.evaluate(
            """() => {
                const tiles=[...document.querySelectorAll('.mem-tile')];
                const lit=tiles.findIndex(t=>t.classList.contains('is-lit'));
                const status=document.querySelector('.mem-status')?.textContent||'';
                return {lit,status};
            }"""
        )
        if '따라' in st['status']:
            need = 0
            mm = re.search(r'/(\d+)', st['status'])
            if mm:
                need = int(mm.group(1))
            if seq and len(seq) >= need > 0:
                tiles = page.locator('.mem-tile')
                for i in seq:
                    try:
                        tiles.nth(i).click(force=True, timeout=1000)
                    except Exception:
                        break
                    page.wait_for_timeout(60)
                seq = []
                solved += 1
                last = None
                page.wait_for_timeout(140)
            else:
                page.wait_for_timeout(50)
        else:
            if st['lit'] is not None and st['lit'] >= 0 and st['lit'] != last:
                seq.append(st['lit'])
                last = st['lit']
            page.wait_for_timeout(30)

    # STAGE 4 — 암산
    page.wait_for_selector('.math-q', timeout=8000)
    solved_math = 0
    deadline = time.time() + 14
    while time.time() < deadline:
        if page.locator('.math-q').count():
            if click_math_answer(page):
                solved_math += 1
            page.wait_for_timeout(200)
        else:
            page.wait_for_timeout(90)

    # RESULT
    page.wait_for_selector('.analysis', timeout=20000)
    page.wait_for_timeout(1600)
    shoot(page, tag, 'result', with_jpg)
    note(f'{tag}_score', page.locator('.score-value').inner_text() + ' / ' + page.locator('.grade-letter').inner_text())
    note(f'{tag}_stage', f'reflex {hits} · stroop {correct} · memory {solved} · math {solved_math}')
    note(f'{tag}_errors', errors)
    ctx.close()


def run():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for w, h, dsf, tag, with_jpg in PASSES:
            play_round(browser, w, h, dsf, tag, with_jpg)
        browser.close()


run()
print(json.dumps(log, ensure_ascii=False, indent=1))
