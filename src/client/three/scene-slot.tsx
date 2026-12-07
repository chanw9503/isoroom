import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

import { Button } from '@client/components/ui/button';
import { cn } from '@client/lib/cn';

import { useSceneStore, type SceneRoom } from '../stores/scene-store';
import { decideTier, probeDevice } from './device-tier';
import { LOAD_TIMEOUT_MS, LOST_RECOVER_MS } from './scene-fallback';

export type SceneSlotProps = {
  room: SceneRoom;
  /** 3D를 불러오는 동안, 그리고 3D가 안 될 때 보이는 자리 (방 사진 또는 사진 준비 중) */
  fallback: ReactNode;
  className?: string;
};

/**
 * 3D 방이 들어갈 자리. 앱에 하나뿐인 캔버스(scene-host)가 이 자리로 옮겨 와서 그린다.
 * 이 파일은 three를 가져오지 않는다: 3D 코드는 자리가 처음 열릴 때 따로 받는다.
 */
export function SceneSlot({ room, fallback, className }: SceneSlotProps) {
  const slotRef = useRef<HTMLElement>(null);
  const phase = useSceneStore((s) => s.status.phase);
  const dispatch = useSceneStore((s) => s.dispatch);

  // 캔버스를 만들기 전에 기기를 재서 등급을 정한다 (방문마다 한 번)
  useLayoutEffect(() => {
    const store = useSceneStore.getState();
    if (store.status.phase !== 'idle') return;
    const { support, info } = probeDevice();
    if (support.webgl2) store.setTier(decideTier(info));
    store.dispatch({ type: 'start', support });
  }, []);

  const { roomId, name, width, depth } = room;
  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const { attach, detach } = useSceneStore.getState();
    attach(slot, { roomId, name, width, depth });
    return () => detach(slot);
  }, [roomId, name, width, depth]);

  useEffect(() => {
    if (phase === 'loading') {
      const timer = setTimeout(() => dispatch({ type: 'loadTimeout' }), LOAD_TIMEOUT_MS);
      return () => clearTimeout(timer);
    }
    if (phase === 'lost') {
      const timer = setTimeout(() => dispatch({ type: 'lostTimeout' }), LOST_RECOVER_MS);
      return () => clearTimeout(timer);
    }
  }, [phase, dispatch]);

  const isShowing3d = phase === 'ready';
  return (
    <div className={cn('relative overflow-hidden', className)}>
      <div aria-hidden={isShowing3d} className="absolute inset-0 [&>*]:size-full">
        {fallback}
      </div>
      {phase === 'manual' && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center">
          <Button variant="outline" onClick={() => dispatch({ type: 'confirm' })}>
            3D로 보기
          </Button>
        </div>
      )}
      <figure
        ref={slotRef}
        aria-hidden={!isShowing3d}
        className={cn(
          'absolute inset-0 m-0 touch-pan-y transition-opacity duration-(--duration-panel)',
          isShowing3d ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <figcaption className="sr-only">{name} 3D 모형</figcaption>
      </figure>
    </div>
  );
}
