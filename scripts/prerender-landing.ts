/**
 * 빌드 뒤에 랜딩(`/`)을 한 번 그려 dist/client/prerendered/home.html로 저장한다 (ADR 42).
 * Worker는 첫 주소에 이 파일을 내주고, 브라우저는 그 화면을 이어받는다.
 * 실행: pnpm build (vite build 뒤에 이어서 돈다)
 *
 * src는 정적 import하지 않고 Vite의 서버용 모듈 읽기(ssrLoadModule)로 불러온다 (TSX·별칭·CSS import 처리).
 */
import react from '@vitejs/plugin-react';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const fromRoot = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const TEMPLATE = fromRoot('dist/client/index.html');
const OUT_DIR = fromRoot('dist/client/prerendered');

// 라우터는 브라우저용(아래 conditions)으로 그려야 브라우저 첫 그리기와 나무가 같다.
// 브라우저용 라우터가 만들 때 찾는 window·self 자리만 채운다 (그리기만 하고 화면 효과는 돌지 않는다)
Object.assign(globalThis, { window: globalThis, self: globalThis });

const vite = await createServer({
  configFile: false,
  root: fromRoot('.'),
  logLevel: 'warn',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  plugins: [react()],
  // 라우터를 브라우저용으로 불러와 브라우저 첫 그리기와 같은 나무(Suspense 자리 포함)로 그린다.
  // 서버용으로 그리면 Suspense 경계가 달라 이어받기가 실패한다 (hydration mismatch)
  ssr: { noExternal: [/^@tanstack\//], resolve: { conditions: ['browser'] } },
  resolve: {
    alias: {
      '@shared': fromRoot('src/shared'),
      '@worker': fromRoot('src/worker'),
      '@client': fromRoot('src/client'),
    },
  },
});

try {
  const { renderLandingHtml } = await vite.ssrLoadModule('/src/client/prerender.tsx');
  const { injectPrerendered } = await vite.ssrLoadModule(
    '/src/client/shared/lib/prerendered-root.ts',
  );
  const html = injectPrerendered(readFileSync(TEMPLATE, 'utf8'), await renderLandingHtml());
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(`${OUT_DIR}/home.html`, html);
  console.log(
    `랜딩 미리 그림: dist/client/prerendered/home.html (${Math.round(html.length / 1024)}KB)`,
  );
} finally {
  await vite.close();
}
