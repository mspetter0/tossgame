"""브레인 펄스 60 — 모바일 뷰포트(390x844) E2E 검증 스크립트 (v2)."""
import json
import re
import time
from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

OUT = '/workspace/projects/toss-brain-challenge/screenshots'
URL = 'http://127.0.0.1:5193/'
log = {}


def note(key, value):
    log[key] = value
    print(f'[{key}] {value}')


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


def run():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(
            viewport={'width': 390, 'height': 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
            locale='ko-KR',
        )
        page = ctx.new_page()
        console_errors = []
        page.on('console', lambda m: console_errors.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: console_errors.append(f'pageerror: {e}'))

        t0 = time.time()
        page.goto(URL, wait_until='domcontentloaded')
        page.wait_for_selector('h1', timeout=10000)
        note('first_paint_s', round(time.time() - t0, 2))
        page.wait_for_timeout(900)
        page.screenshot(path=f'{OUT}/home.png')
        note('home_fits', page.evaluate("() => { const el=document.querySelector('.home-scroll'); return el.scrollHeight - el.clientHeight; }"))

        # 사운드 토글
        page.click('button[aria-label="사운드 끄기"]')
        page.wait_for_timeout(200)
        note('sound_off', page.locator('button[aria-label="사운드 켜기"]').count() == 1)
        page.click('button[aria-label="사운드 켜기"]')
        page.wait_for_timeout(150)

        # 리워드 광고(쉴드)
        page.click('.shield-strip')
        page.wait_for_selector('.ad-stage', timeout=4000)
        page.wait_for_timeout(500)
        page.screenshot(path=f'{OUT}/ad_simulation.png')
        page.wait_for_selector('.toast', timeout=8000)
        note('shield_toast', page.locator('.toast').inner_text())
        page.wait_for_timeout(300)
        note('shield_ready', '준비 완료' in page.locator('.shield-strip').inner_text())
        page.screenshot(path=f'{OUT}/home_shield.png')

        # 게임 시작
        page.click('text=60초 챌린지 시작')
        page.wait_for_timeout(1100)
        page.screenshot(path=f'{OUT}/countdown.png')

        page.wait_for_selector('.hud-row', timeout=8000)
        page.wait_for_timeout(2400)
        page.click('.play .icon-btn')
        page.wait_for_selector('.dialog', timeout=3000)
        page.wait_for_timeout(420)
        page.screenshot(path=f'{OUT}/exit_dialog.png')
        note('exit_dialog', page.locator('.dialog').inner_text().replace('\n', ' | '))
        page.click('text=계속하기')

        # ---- STAGE 1: 반응 ----
        page.wait_for_selector('.reflex-arena', timeout=8000)
        box = page.locator('.reflex-arena').bounding_box()
        cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        hits, shots = 0, 0
        clocks = set()
        deadline = time.time() + 16
        while time.time() < deadline:
            clocks.add(page.locator('.hud-clock').inner_text())
            cls = page.evaluate("() => document.querySelector('.reflex-arena')?.className || ''")
            if 'is-go' in cls:
                if shots < 1:
                    page.screenshot(path=f'{OUT}/gameplay.png')
                    shots += 1
                page.mouse.click(cx, cy)
                hits += 1
                page.wait_for_timeout(500)
            else:
                page.wait_for_timeout(60)
        note('reflex_hits', hits)
        note('clock_samples', sorted(clocks)[:6])

        # ---- STAGE 2: 색깔 ----
        try:
            page.wait_for_selector('.stroop-word', timeout=7000)
            page.wait_for_timeout(700)
            page.screenshot(path=f'{OUT}/stage_stroop.png')
            deadline = time.time() + 15
            correct = 0
            while time.time() < deadline:
                if page.locator('.stroop-word').count() and click_stroop_answer(page):
                    correct += 1
                page.wait_for_timeout(240)
            note('stroop_correct', correct)
        except PWTimeout:
            note('stroop', 'timeout')

        # ---- STAGE 3: 기억 ----
        try:
            page.wait_for_selector('.mem-grid', timeout=7000)
            deadline = time.time() + 15
            seq, last, solved, snapped = [], None, 0, False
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
                            page.wait_for_timeout(80)
                        if not snapped:
                            page.wait_for_timeout(120)
                            page.screenshot(path=f'{OUT}/stage_memory.png')
                            snapped = True
                        seq = []
                        solved += 1
                        last = None
                        page.wait_for_timeout(150)
                    else:
                        page.wait_for_timeout(80)
                else:
                    if st['lit'] is not None and st['lit'] >= 0 and st['lit'] != last:
                        seq.append(st['lit'])
                        last = st['lit']
                    elif st['lit'] is None or st['lit'] < 0:
                        pass
                    page.wait_for_timeout(40)
            note('memory_solved', solved)
        except PWTimeout:
            note('memory', 'timeout')

        # ---- STAGE 4: 암산 ----
        try:
            page.wait_for_selector('.math-q', timeout=7000)
            page.wait_for_timeout(800)
            page.screenshot(path=f'{OUT}/stage_math.png')
            deadline = time.time() + 14
            solved = 0
            while time.time() < deadline:
                if page.locator('.math-q').count() and click_math_answer(page):
                    solved += 1
                page.wait_for_timeout(250)
            note('math_solved', solved)
        except PWTimeout:
            note('math', 'timeout')

        # ---- 결과 ----
        page.wait_for_selector('.analysis', timeout=15000)
        page.wait_for_timeout(1300)
        page.screenshot(path=f'{OUT}/result.png')
        note('score', page.locator('.score-value').inner_text())
        note('grade', page.locator('.grade-letter').inner_text())
        note('percentile', page.locator('.percentile-pill').inner_text().replace('\n', ' '))
        note('bars', page.locator('.bars').inner_text().replace('\n', ' '))
        note('result_fit', page.evaluate("() => { const el=document.querySelector('.result-scroll'); return [el.scrollHeight, el.clientHeight]; }"))

        # 보너스
        if page.locator('text=15초 보너스 타임').count():
            page.click('text=15초 보너스 타임')
            page.wait_for_selector('.ad-stage', timeout=4000)
            page.wait_for_selector('.bonus-tally', timeout=9000)
            page.wait_for_timeout(500)
            page.screenshot(path=f'{OUT}/bonus.png')
            deadline = time.time() + 15
            while time.time() < deadline:
                if page.locator('.math-q').count():
                    click_math_answer(page)
                    page.wait_for_timeout(240)
                elif page.locator('.stroop-word').count():
                    click_stroop_answer(page)
                    page.wait_for_timeout(240)
                else:
                    page.wait_for_timeout(120)
            page.wait_for_selector('.analysis', timeout=8000)
            page.wait_for_timeout(1100)
            page.screenshot(path=f'{OUT}/result_bonus.png')
            note('bonus_score', page.locator('.score-value').inner_text())
            note('bonus_tags', page.locator('.result-tags').inner_text().replace('\n', ' '))
            note('bonus_button_left', page.locator('text=15초 보너스 타임').count())

        # 공유
        page.click('button[aria-label="공유 카드"]')
        page.wait_for_selector('.share-preview img', timeout=12000)
        page.wait_for_timeout(700)
        page.screenshot(path=f'{OUT}/share_sheet.png')
        note('share_image', page.evaluate("() => document.querySelector('.share-preview img')?.src?.slice(0, 22)"))
        page.locator('.share-preview img').screenshot(path=f'{OUT}/share_card.png')
        page.locator('.sheet-head .icon-btn').click()
        page.wait_for_timeout(300)

        # 리더보드
        page.locator('.leaderboard-teaser').click()
        page.wait_for_selector('.lb-list', timeout=5000)
        page.wait_for_timeout(400)
        page.screenshot(path=f'{OUT}/leaderboard.png')
        note('leaderboard_rows', page.locator('.lb-row').count())
        note('leaderboard_me', page.locator('.lb-row.is-me').inner_text().replace('\n', ' '))
        page.locator('.sheet-head .icon-btn').click()

        # 홈 복귀 + 저장 확인
        page.wait_for_timeout(300)
        page.click('button[aria-label="홈으로"]')
        page.wait_for_timeout(700)
        page.screenshot(path=f'{OUT}/home_after.png')
        note('home_stats', page.locator('.stats').inner_text().replace('\n', ' '))
        page.reload(wait_until='domcontentloaded')
        page.wait_for_timeout(1200)
        note('persisted_stats', page.locator('.stats').inner_text().replace('\n', ' '))

        note('console_errors', console_errors)
        browser.close()


run()
print(json.dumps(log, ensure_ascii=False, indent=1))
