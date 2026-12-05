"""브레인 펄스 60 — 토스 상단 캡슐(··· | X) 겹침 검증.

- 390x844 / 360x780 두 뷰포트에서 홈·인게임·결과·보너스·리더보드 화면을 캡처
- 실제 토스 캡슐 크기(폭 81px, 높이 32px, 우측 여백 10px)를 오버레이로 그려 시각 검수
- 우측 상단 예약 영역(108 x 44px)과 교차하는 텍스트/버튼/아이콘을 수치로 검출
"""
import json
import sys
import time

from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:5193/'
OUT = '/workspace/projects/toss-brain-challenge/screenshots'

CAPSULE_JS = """
() => {
  const old = document.getElementById('__toss_capsule_sim');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = '__toss_capsule_sim';
  wrap.style.cssText =
    'position:fixed;top:0;right:10px;width:81px;height:32px;border-radius:16px;' +
    'background:rgba(16,20,28,.94);border:1px solid rgba(255,255,255,.07);' +
    'z-index:99999;display:flex;align-items:center;justify-content:space-evenly;' +
    'pointer-events:none;box-shadow:0 8px 20px -10px #000';
  wrap.innerHTML =
    '<span style="color:#e7ecf5;font-size:14px;letter-spacing:2px;line-height:1">···</span>' +
    '<span style="width:1px;height:13px;background:rgba(255,255,255,.22)"></span>' +
    '<span style="color:#fff;font-size:14px;line-height:1">&#10005;</span>';
  document.body.appendChild(wrap);
}
"""

SCAN_JS = """
() => {
  const W = window.innerWidth;
  const R = { l: W - 108, t: 0, r: W, b: 44 };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('#__toss_capsule_sim')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right <= R.l || r.left >= R.r || r.bottom <= R.t || r.top >= R.b) continue;
    // 배경·컨테이너(큰 박스)는 제외
    if (r.width > 260 && r.height > 120) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const hasText = [...el.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent.trim().length > 0,
    );
    const tag = el.tagName.toLowerCase();
    if (!hasText && tag !== 'svg' && tag !== 'button' && tag !== 'a' && tag !== 'img') continue;
    let cls = '';
    if (typeof el.className === 'string') cls = el.className;
    else if (el.className && el.className.baseVal) cls = el.className.baseVal;
    out.push({
      tag,
      cls: cls.slice(0, 48),
      text: (el.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 24),
      box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
    });
  }
  return out;
}
"""

RIGHT_EDGE_JS = """
() => {
  const W = window.innerWidth;
  const rows = [];
  const sel = [
    ['home.topbar', '.home > .topbar'],
    ['home.actions', '.home .topbar-actions'],
    ['play.hud-row', '.play .hud-row'],
    ['play.hud-meta', '.play .hud-meta'],
    ['play.stage', '.play .hud-stage'],
    ['result.topbar', '.result > .topbar'],
    ['result.actions', '.result .topbar-actions'],
    ['bonus.headTop', '.bonus .bonus-head-top'],
  ];
  for (const [name, q] of sel) {
    const el = document.querySelector(q);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    rows.push({ name, right: Math.round(r.right), limit: W - 108, ok: r.right <= W - 108 + 0.5 });
  }
  return rows;
}
"""


def scan(page, label, log):
    page.evaluate(CAPSULE_JS)
    page.wait_for_timeout(120)
    hits = page.evaluate(SCAN_JS)
    edges = page.evaluate(RIGHT_EDGE_JS)
    issues = [e for e in edges if not e['ok']]
    log[label] = {'overlaps': hits, 'rows': edges, 'row_violations': issues}
    print(f"[{label}] overlap={len(hits)} row_violation={len(issues)}")
    for h in hits:
        print('   OVERLAP', h)
    for e in edges:
        print('   row', e)


def run(w, h, tag):
    suffix = '' if (w, h) == (390, 844) else f'_{w}'
    log = {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(
            viewport={'width': w, 'height': h},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
            locale='ko-KR',
        )
        page = ctx.new_page()
        errors = []
        page.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))

        page.goto(URL, wait_until='domcontentloaded')
        page.wait_for_selector('h1', timeout=15000)
        page.wait_for_timeout(900)
        page.evaluate(CAPSULE_JS)
        page.wait_for_timeout(150)
        page.screenshot(path=f'{OUT}/toss_home{suffix}.png')
        scan(page, f'home{suffix}', log)

        # 홈 스크롤 아래쪽도 확인 (스크롤 컨테이너가 캡슐 자리를 침범하지 않는지)
        page.evaluate("() => document.querySelector('.home-scroll')?.scrollTo(0, 99999)")
        page.wait_for_timeout(350)
        page.screenshot(path=f'{OUT}/toss_home_scrolled{suffix}.png')
        scan(page, f'home_scrolled{suffix}', log)
        page.evaluate("() => document.querySelector('.home-scroll')?.scrollTo(0, 0)")
        page.wait_for_timeout(200)

        page.click('text=60초 챌린지 시작')
        page.wait_for_timeout(600)
        page.evaluate(CAPSULE_JS)
        page.screenshot(path=f'{OUT}/toss_countdown{suffix}.png')
        scan(page, f'countdown{suffix}', log)

        page.wait_for_timeout(1400)  # STAGE 1 배너
        page.evaluate(CAPSULE_JS)
        page.screenshot(path=f'{OUT}/toss_stage_banner{suffix}.png')
        scan(page, f'stage_banner{suffix}', log)

        page.wait_for_timeout(1500)
        page.evaluate(CAPSULE_JS)
        page.screenshot(path=f'{OUT}/toss_play{suffix}.png')
        scan(page, f'play{suffix}', log)
        log[f'arena{suffix}'] = page.evaluate(
            "() => { const a=document.querySelector('.arena'); const r=a.getBoundingClientRect();"
            " return {h: Math.round(r.height), scroll: a.scrollHeight, client: a.clientHeight}; }"
        )

        # 60초를 그대로 흘려보내 결과 화면으로
        page.wait_for_selector('.analysis', timeout=90000)
        page.wait_for_timeout(1400)
        page.evaluate(CAPSULE_JS)
        page.screenshot(path=f'{OUT}/toss_result{suffix}.png')
        scan(page, f'result{suffix}', log)

        # 보너스 타임 (웹 폴백 광고 시뮬레이션)
        if page.locator('text=15초 보너스 타임').count():
            page.click('text=15초 보너스 타임')
            page.wait_for_selector('.bonus-tally', timeout=15000)
            page.wait_for_timeout(600)
            page.evaluate(CAPSULE_JS)
            page.screenshot(path=f'{OUT}/toss_bonus{suffix}.png')
            scan(page, f'bonus{suffix}', log)
            page.wait_for_selector('.analysis', timeout=30000)
            page.wait_for_timeout(900)

        # 리더보드 시트
        page.locator('.leaderboard-teaser').click()
        page.wait_for_selector('.lb-list', timeout=8000)
        page.wait_for_timeout(400)
        page.evaluate(CAPSULE_JS)
        page.screenshot(path=f'{OUT}/toss_leaderboard{suffix}.png')
        scan(page, f'leaderboard{suffix}', log)
        page.locator('.sheet-head .icon-btn').click()
        page.wait_for_timeout(300)

        log[f'console_errors{suffix}'] = errors
        browser.close()
    return log


if __name__ == '__main__':
    size = sys.argv[1] if len(sys.argv) > 1 else '390'
    if size == '360':
        out = run(360, 780, '360')
    else:
        out = run(390, 844, '390')
    print(json.dumps(out, ensure_ascii=False, indent=1))
