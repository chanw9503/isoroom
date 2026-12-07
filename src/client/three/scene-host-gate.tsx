import { lazy, Suspense } from 'react';

import { useSceneStore } from '../stores/scene-store';
import { SceneErrorBoundary } from './scene-error-boundary';

// 3D 코드(three, R3F)는 방 보기에서 3D 자리가 처음 열릴 때 따로 받는다 (첫 화면·관리자 묶음에 섞이지 않게)
const SceneHost = lazy(() => import('./scene-host'));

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
