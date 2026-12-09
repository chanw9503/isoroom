import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

import { App, router } from './app';
import { isPrerendered, startModeFor } from './shared/lib/prerendered-root';
import './styles/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root 요소가 없습니다');

const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

/**
 * 빌드 때 미리 그린 랜딩이면(ADR 42) 라우터가 갈 곳을 먼저 정한 뒤, 랜딩이면 그 화면을 이어받는다.
 * 맨 위 수준 await를 쓰지 않는다: 쓰면 묶음이 수십 개 파일로 잘게 나뉜다.
 */
async function start(container: HTMLElement) {
  if (isPrerendered(container)) await router.load();
  if (startModeFor(container, router.state.location.pathname) === 'hydrate') {
    hydrateRoot(container, app);
  } else {
    container.replaceChildren();
    createRoot(container).render(app);
  }
}

void start(root);
