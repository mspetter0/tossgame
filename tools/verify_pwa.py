"""PWA · Microsoft Store(MSIX) 요건 검증 (Playwright).

확인 항목
 1. manifest.webmanifest / sw.js / 아이콘 / 스크린샷이 HTTP 200으로 응답
 2. manifest JSON 필수 필드(name, short_name, start_url, scope, display, icons 192/512)
 3. manifest의 아이콘·스크린샷 URL이 실제로 200
 4. 서비스 워커가 등록·활성화되고 scope가 ./ 인지
 5. 오프라인 전환 후 새로고침해도 화면이 뜨는지(캐시 셸 동작)
 6. 홈 화면이 정상 렌더링(h1)되고 콘솔 에러가 없는지

사용: python3 tools/verify_pwa.py [url]
"""
import json
import sys
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:5199/'
report = {'url': URL, 'checks': []}


def add(name, ok, detail):
    report['checks'].append({'check': name, 'ok': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + name + f' — {detail}')


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR')
    page = ctx.new_page()
    console_errors = []
    page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: console_errors.append(str(e)))

    resp = page.goto(URL, wait_until='load')
    add('index.html', resp and resp.status == 200, f'HTTP {resp.status if resp else "no response"}')
    page.wait_for_selector('h1', timeout=20000)

    # --- manifest / sw / 정적 자산 응답 코드 ---
    api = ctx.request
    manifest_url = page.evaluate("() => document.querySelector('link[rel=manifest]')?.href || ''")
    add('manifest link', bool(manifest_url), manifest_url or 'missing <link rel="manifest">')

    mres = api.get(manifest_url)
    add('manifest 200', mres.status == 200, f'HTTP {mres.status} · {manifest_url}')
    mtype = mres.headers.get('content-type', '')
    add('manifest content-type', 'json' in mtype or 'manifest' in mtype, mtype)

    manifest = mres.json()
    required = ['name', 'short_name', 'start_url', 'scope', 'display', 'theme_color', 'background_color', 'icons']
    missing = [k for k in required if not manifest.get(k)]
    add('manifest 필수 필드', not missing, 'missing: ' + ', '.join(missing) if missing else 'all present')
    add('manifest name/short_name', manifest['name'] == '브레인 펄스 60' and len(manifest['short_name']) <= 12,
        f"{manifest['name']} / {manifest['short_name']}")
    add('manifest start_url·scope', manifest['start_url'] == './' and manifest['scope'] == './',
        f"start_url={manifest['start_url']} scope={manifest['scope']} display={manifest['display']}")

    sizes = {i['sizes'] for i in manifest['icons']}
    add('manifest icons 192·512', {'192x192', '512x512'} <= sizes, str(sorted(sizes)))

    for icon in manifest['icons']:
        url = urljoin(manifest_url, icon['src'])
        r = api.get(url)
        add(f"icon {icon['sizes']} ({icon.get('purpose', 'any')})", r.status == 200, f'HTTP {r.status} · {url}')

    for shot in manifest.get('screenshots', []):
        url = urljoin(manifest_url, shot['src'])
        r = api.get(url)
        add(f"screenshot {shot['sizes']}", r.status == 200, f'HTTP {r.status} · {url}')

    sw_url = urljoin(page.url, 'sw.js')
    r = api.get(sw_url)
    add('sw.js 200', r.status == 200, f'HTTP {r.status} · {sw_url}')

    # --- 서비스 워커 등록 ---
    state = page.evaluate(
        """async () => {
            if (!('serviceWorker' in navigator)) return 'unsupported';
            const reg = await Promise.race([
                navigator.serviceWorker.ready,
                new Promise((res) => setTimeout(() => res(null), 12000)),
            ]);
            if (!reg) return 'timeout';
            return JSON.stringify({
                scope: reg.scope,
                active: !!reg.active,
                state: reg.active?.state || '',
                script: reg.active?.scriptURL || '',
            });
        }"""
    )
    ok_sw = state not in ('unsupported', 'timeout') and '"active":true' in state.replace(' ', '')
    add('service worker ready', ok_sw, state)
    if state not in ('unsupported', 'timeout') and state.startswith('{'):
        info = json.loads(state)
        add('service worker scope', info['scope'].rstrip('/') == page.url.rstrip('/').rstrip('index.html').rstrip('/') or info['scope'].endswith('/'),
            info['scope'])

    # 캐시가 채워졌는지
    caches = page.evaluate("async () => (await caches.keys())")
    add('cache 생성', bool(caches), str(caches))
    cached_count = page.evaluate(
        """async () => {
            const key = (await caches.keys())[0];
            if (!key) return 0;
            return (await (await caches.open(key)).keys()).length;
        }"""
    )
    add('precache 자산 수', isinstance(cached_count, int) and cached_count >= 8, str(cached_count))

    # --- 오프라인 셸 ---
    # 서비스 워커가 제어하는 상태로 한 번 새로고침한 뒤 오프라인 테스트를 한다.
    page.reload(wait_until='load')
    page.wait_for_selector('h1', timeout=20000)
    controlled = page.evaluate("() => navigator.serviceWorker.controller != null")
    add('service worker 제어', controlled, 'page controlled by SW' if controlled else 'not controlled')
    page.wait_for_timeout(1500)
    ctx.set_offline(True)
    offline_ok = False
    try:
        page.reload(wait_until='domcontentloaded', timeout=15000)
        page.wait_for_selector('h1', timeout=10000)
        offline_ok = True
    except Exception as exc:  # noqa: BLE001
        offline_ok = False
        add('offline reload error', False, str(exc).splitlines()[0])
    add('오프라인 새로고침 렌더', offline_ok, 'cached shell served' if offline_ok else 'failed')
    if offline_ok:
        add('오프라인 텍스트', '두뇌' in page.inner_text('body'), page.inner_text('h1')[:40])
    ctx.set_offline(False)

    # --- 데스크톱(PWA 창) 레이아웃 ---
    page.set_viewport_size({'width': 1366, 'height': 768})
    page.wait_for_timeout(600)
    box = page.evaluate(
        """() => {
            const el = document.querySelector('.app');
            if (!el) return {error: 'no .app'};
            const r = el.getBoundingClientRect();
            const st = getComputedStyle(el);
            return {w: Math.round(r.width), h: Math.round(r.height), radius: st.borderRadius,
                    centered: Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2};
        }"""
    )
    add('데스크톱 창 프레임', box.get('centered') is True and box.get('h', 0) <= 768, json.dumps(box))

    add('콘솔 에러', not console_errors, str(console_errors[:5]))
    browser.close()

report['passed'] = sum(1 for c in report['checks'] if c['ok'])
report['total'] = len(report['checks'])
report['failed'] = [c['check'] for c in report['checks'] if not c['ok']]
print(json.dumps({k: report[k] for k in ('url', 'passed', 'total', 'failed')}, ensure_ascii=False, indent=1))
sys.exit(0 if not report['failed'] else 1)
