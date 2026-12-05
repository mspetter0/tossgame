import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 앱인토스(.ait) 번들은 정적 CSR 결과물을 그대로 사용한다.
// base를 './'로 두면 토스 도메인 하위 경로는 물론 GitHub Pages 같은
// 서브패스 배포에서도 asset 경로가 깨지지 않는다.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2019',
    cssCodeSplit: false,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5191,
    strictPort: true,
  },
});
