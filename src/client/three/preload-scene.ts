/**
 * 3D 코드(three, R3F) 미리 받기. 첫 화면 묶음에는 섞지 않고, 첫 화면을 다 받은 뒤 쉬는 틈에 받아 둔다.
 * 방 보기를 열면 이미 받아 둔 코드를 바로 쓰므로 3D가 빨리 뜬다. 받은 파일은 브라우저가 오래 보관한다 (public/_headers).
 * 이 파일은 three를 가져오지 않는다.
 */

import { readConnection } from './device-tier';

type SceneHostModule = typeof import('./scene-host');

let pending: Promise<SceneHostModule> | null = null;

/** 3D 캔버스 코드를 받는다. 여러 번 불러도 한 번만 받는다 */
export function loadSceneHost(): Promise<SceneHostModule> {
  pending ??= import('./scene-host');
  return pending;
}

/** 첫 화면 사진·글꼴과 회선을 나눠 쓰면 안 되는 느린 회선 (`navigator.connection.effectiveType`) */
const SLOW_CONNECTIONS = new Set(['slow-2g', '2g', '3g']);

/**
 * 데이터 절약 모드는 손님이 고를 때까지, 느린 회선은 방 보기를 열 때까지 미루고, WebGL2가 없으면 아예 받지 않는다.
 * 회선 정보를 주지 않는 브라우저(사파리)는 받는다.
 */
export function shouldPreloadScene(env: {
  hasWebgl2: boolean;
  saveData: boolean;
  effectiveType: string | undefined;
}): boolean {
  const isSlow = env.effectiveType !== undefined && SLOW_CONNECTIONS.has(env.effectiveType);
  return env.hasWebgl2 && !env.saveData && !isSlow;
}

/** 쉬는 틈을 이만큼까지만 기다린다 (사파리는 쉬는 틈을 알려 주지 않아 이만큼 뒤에) */
const IDLE_FALLBACK_MS = 1_500;

function isPreloadWanted(): boolean {
  return shouldPreloadScene({
    hasWebgl2: typeof WebGL2RenderingContext !== 'undefined',
    ...readConnection(),
  });
}

/** 지금 바로 3D 코드를 받기 시작한다 (방 보기 주소로 바로 들어왔거나 방을 누르려 할 때) */
export function preloadScene(): void {
  if (pending || !isPreloadWanted()) return;
  void loadSceneHost().catch(() => {
    // 실패하면 3D 자리가 열릴 때 다시 받는다 (그때 실패하면 2D로)
    pending = null;
  });
}

/** 화면이 쉬는 틈에 한 번 부른다 (쉬는 틈을 알려 주지 않는 사파리는 잠시 뒤). 돌려주는 함수로 취소한다 */
function onIdle(callback: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(callback, { timeout: IDLE_FALLBACK_MS });
    return () => cancelIdleCallback(id);
  }
  const timer = setTimeout(callback, IDLE_FALLBACK_MS);
  return () => clearTimeout(timer);
}

/**
 * 첫 화면(사진·글꼴)을 다 받은 뒤(`load`) 쉬는 틈에 3D 코드를 받아 둔다 (층 지도).
 * 첫 화면과 회선을 나눠 쓰지 않게 한다. 돌려주는 함수로 취소한다.
 */
export function preloadSceneWhenIdle(): () => void {
  if (document.readyState === 'complete') return onIdle(preloadScene);
  let cancelIdle = () => {};
  const handleLoad = () => (cancelIdle = onIdle(preloadScene));
  window.addEventListener('load', handleLoad, { once: true });
  return () => {
    window.removeEventListener('load', handleLoad);
    cancelIdle();
  };
}
