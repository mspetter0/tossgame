import { defineConfig } from '@apps-in-toss/web-framework/config';

/**
 * 앱인토스(Apps in Toss) WebView 번들 설정 — SDK 3.x 규격
 * `appName`은 콘솔에 등록한 앱 이름과 글자 단위로 같아야 업로드된다.
 */
export default defineConfig({
  appName: 'brain-pulse-60',
  webView: {},
  permissions: [],
  webBundleDir: 'dist',
});
