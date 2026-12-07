/**
 * 3D 코드(three, R3F) 미리 받기. 첫 화면 묶음에는 섞지 않고, 층 지도가 다 뜬 뒤 쉬는 틈에 받아 둔다.
 * 방 보기를 열면 이미 받아 둔 코드를 바로 쓰므로 3D가 빨리 뜬다. 받은 파일은 브라우저가 오래 보관한다 (public/_headers).
 * 이 파일은 three를 가져오지 않는다.
 */

type SceneHostModule = typeof import('./scene-host');

let pending: Promise<SceneHostModule> | null = null;

/** 3D 캔버스 코드를 받는다. 여러 번 불러도 한 번만 받는다 */
export function loadSceneHost(): Promise<SceneHostModule> {
  pending ??= import('./scene-host');
  return pending;
}

/** 데이터 절약 모드는 손님이 고를 때까지, WebGL2가 없으면 아예 받지 않는다 */
export function shouldPreloadScene(env: { hasWebgl2: boolean; saveData: boolean }): boolean {
  return env.hasWebgl2 && !env.saveData;
}

/** 쉬는 틈이 없는 브라우저(사파리)에서 기다리는 시간 */
const IDLE_FALLBACK_MS = 1_500;

function isPreloadWanted(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return shouldPreloadScene({
    hasWebgl2: typeof WebGL2RenderingContext !== 'undefined',
    saveData: nav.connection?.saveData === true,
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

/** 화면이 쉬는 틈에 3D 코드를 받아 둔다 (층 지도). 돌려주는 함수로 취소한다 */
export function preloadSceneWhenIdle(): () => void {
  if (pending || !isPreloadWanted()) return () => {};
  const preload = () => preloadScene();
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(preload, { timeout: IDLE_FALLBACK_MS * 2 });
    return () => cancelIdleCallback(id);
  }
  const timer = setTimeout(preload, IDLE_FALLBACK_MS);
  return () => clearTimeout(timer);
}
