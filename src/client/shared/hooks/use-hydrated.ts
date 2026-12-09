import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * 브라우저가 화면을 이어받은 뒤면 true. 빌드 때 미리 그릴 때와 이어받는 첫 그리기에서는 false라서,
 * 지금 시각·받아 온 데이터처럼 그때그때 다른 값을 그 동안 비워 두면 두 화면이 같아진다 (ADR 42).
 * 미리 그리지 않은 페이지(보통 그리기)에서는 처음부터 true다.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
