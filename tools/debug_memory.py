"""기억 라운드 단독 검증: 반짝임 시퀀스를 기록한 뒤 그대로 눌러 점수를 확인한다."""
import time
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:5193/'
with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR')
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(URL, wait_until='domcontentloaded')
    page.wait_for_selector('h1')
    page.wait_for_timeout(600)
    page.click('text=60초 챌린지 시작')
    page.wait_for_function(
        "() => document.querySelector('.hud-index')?.textContent?.includes('STAGE 3')",
        timeout=45000,
    )
    print('stage3 reached')
    page.wait_for_selector('.mem-grid', timeout=8000)
    seq, last = [], None
    clicked = 0
    solved = 0
    t_end = time.time() + 15
    log = []
    while time.time() < t_end:
        st = page.evaluate(
            """() => {
                const tiles=[...document.querySelectorAll('.mem-tile')];
                const lit=tiles.findIndex(t=>t.classList.contains('is-lit'));
                const status=document.querySelector('.mem-status')?.textContent||'';
                const dots=[...document.querySelectorAll('.mem-dot')].length;
                return {lit,status,dots};
            }"""
        )
        if st['lit'] != last:
            log.append((round(time.time() % 100, 2), 'lit', st['lit'], st['status']))
        last = st['lit']
        if '따라' in st['status']:
            if seq:
                log.append((round(time.time() % 100, 2), 'click-seq', seq[:], st['status']))
                tiles = page.locator('.mem-tile')
                for i in seq:
                    try:
                        tiles.nth(i).click(force=True, timeout=1000)
                        clicked += 1
                    except Exception as e:
                        log.append(('click-fail', str(e)[:60]))
                        break
                    page.wait_for_timeout(70)
                seq = []
                solved += 1
                last = None
                page.wait_for_timeout(200)
            else:
                page.wait_for_timeout(60)
        else:
            if st['lit'] is not None and st['lit'] >= 0:
                if not seq or seq[-1] != st['lit']:
                    seq.append(st['lit'])
            page.wait_for_timeout(40)
    page.screenshot(path='/workspace/projects/toss-brain-challenge/screenshots/debug_memory.png')
    print('solved', solved, 'clicks', clicked)
    print('score', page.locator('.hud-score').inner_text())
    for row in log[:40]:
        print(row)
    print('errors', errs)
    browser.close()
