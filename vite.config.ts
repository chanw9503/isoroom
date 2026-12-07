import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { localDevWorkerConfig } from './scripts/local-dev-worker';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // 로컬 개발 서버에서만 사장님 API를 열고 인증 건너뛰기 자리를 둔다. 빌드(배포) 결과에는 들어가지 않는다
    cloudflare(command === 'serve' ? { config: localDevWorkerConfig } : {}),
  ],
  resolve: {
    alias: {
      '@shared': fromRoot('./src/shared'),
      '@worker': fromRoot('./src/worker'),
      '@client': fromRoot('./src/client'),
    },
  },
}));
