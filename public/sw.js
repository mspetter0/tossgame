/* ============================================================
   브레인 펄스 60 — 서비스 워커 (PWA / Microsoft Store MSIX 오프라인 셸)
   - 앱 셸(index.html·manifest·아이콘)은 설치 시 미리 저장
   - 화면 이동(navigation)은 네트워크 우선 → 실패 시 캐시된 셸
   - 해시가 붙은 JS/CSS/폰트는 stale-while-revalidate
   - 앱인토스(.ait) 웹뷰에서는 등록하지 않는다(src/lib/pwa.ts)
   ============================================================ */
const VERSION = 'bp60-v2';
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const SHELL_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // 1) 앱 셀 — 하나가 실패해도 나머지는 저장한다.
      await Promise.all(SHELL_URLS.map((url) => cache.add(url).catch(() => null)));

      // 2) 빌드마다 해시가 바뀌는 JS/CSS/폰트를 index.html에서 찾아 함께 저장한다.
      //    (오프라인에서도 첫 화면이 실제로 그려지려면 자산까지 있어야 한다.)
      try {
        const res = (await cache.match('./index.html')) || (await fetch('./index.html'));
        const html = await res.clone().text();
        const assets = [...html.matchAll(/(?:src|href)="(?:\.\/)?((?:assets|icons|screenshots)\/[^"]+)"/g)].map(
          (m) => `./${m[1]}`,
        );
        await Promise.all([...new Set(assets)].map((url) => cache.add(url).catch(() => null)));

        // 3) CSS가 참조하는 폰트(woff2)까지 저장
        const cssUrls = [...new Set(assets)].filter((url) => url.endsWith('.css'));
        for (const cssUrl of cssUrls) {
          const cssRes = await cache.match(cssUrl);
          if (!cssRes) continue;
          const css = await cssRes.clone().text();
          const refs = [...css.matchAll(/url\((?:'|")?([^'")]+)(?:'|")?\)/g)]
            .map((m) => m[1])
            .filter((u) => u.startsWith('./') || u.startsWith('assets/'))
            .map((u) => (u.startsWith('./') ? u : `./${u}`));
          await Promise.all([...new Set(refs)].map((url) => cache.add(url).catch(() => null)));
        }
      } catch {
        /* 자산 목록을 못 만들면 셸만으로 동작한다 */
      }

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isCacheable(response) {
  return response && response.status === 200 && response.type === 'basic';
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  // 화면 이동: 네트워크 우선(항상 최신 빌드) → 오프라인이면 캐시된 셸
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (
            (await cache.match('./index.html')) ||
            (await cache.match('./')) ||
            new Response('<h1>오프라인</h1>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
          );
        }),
    );
    return;
  }

  // 정적 자산: 캐시 우선(stale-while-revalidate)
  event.respondWith(
    caches.open(RUNTIME_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (isCacheable(response)) cache.put(request, response.clone());
          return response;
        })
        .catch(() => null);
      return cached || (await network) || Response.error();
    }),
  );
});
