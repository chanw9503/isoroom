import { lazy, Suspense } from 'react';

import { useSceneStore } from '../stores/scene-store';
import { loadSceneHost } from './preload-scene';
import { SceneErrorBoundary } from './scene-error-boundary';

// 3D 코드(three, R3F)는 첫 화면·관리자 묶음에 섞지 않는다. 층 지도에서 미리 받아 두었으면 그것을 쓴다 (preload-scene.ts)
const SceneHost = lazy(loadSceneHost);

/** 손님 레이아웃에 두는 3D 캔버스 자리. 한 번 불러온 캔버스는 방문이 끝날 때까지 다시 만들지 않는다. */
export function SceneHostGate() {
  const wasRequested = useSceneStore((s) => s.wasRequested);
  const status = useSceneStore((s) => s.status);
  const dispatch = useSceneStore((s) => s.dispatch);

  const isWaitingForGuest = status.phase === 'idle' || status.phase === 'manual';
  const isUnsupported = status.reason === 'unsupported';
  if (!wasRequested || isWaitingForGuest || isUnsupported) return null;

  return (
    <SceneErrorBoundary onError={() => dispatch({ type: 'error' })}>
      <Suspense fallback={null}>
        <SceneHost />
      </Suspense>
    </SceneErrorBoundary>
  );
}
