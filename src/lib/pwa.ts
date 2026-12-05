/**
 * 설치형 앱(MSIX·PWA) 판별 — 화면·문구 분기에 쓴다.
 * 서비스 워커 등록은 index.html의 짧은 스크립트가 맡는다
 * (번들 로딩이 실패해도, PWABuilder 같은 분석기가 HTML에서 바로 확인할 수 있게).
 */
export function isInstalledApp(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return ['standalone', 'window-controls-overlay', 'minimal-ui'].some((mode) =>
    window.matchMedia(`(display-mode: ${mode})`).matches,
  );
}
