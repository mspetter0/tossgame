/**
 * PWA 등록 — Microsoft Store(MSIX) · 브라우저 설치용 서비스 워커.
 * ---------------------------------------------------------------
 * 앱인토스(.ait) 웹뷰 안에서는 서비스 워커를 등록하지 않는다.
 * (웹뷰는 자체 번들 캐시를 쓰고, 등록이 실패하면 콘솔만 어지러워진다.)
 */
export function isInstalledApp(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return ['standalone', 'window-controls-overlay', 'minimal-ui'].some((mode) =>
    window.matchMedia(`(display-mode: ${mode})`).matches,
  );
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  const { protocol, hostname } = window.location;
  const isSecure = protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
  if (!isSecure) return;

  const inTossWebView = (window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView != null;
  if (inTossWebView) return;

  const register = () => {
    const swUrl = new URL('sw.js', document.baseURI).href;
    navigator.serviceWorker.register(swUrl, { scope: './' }).catch(() => {
      /* 오프라인 캐시는 없어도 게임 실행에는 영향이 없다 */
    });
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
