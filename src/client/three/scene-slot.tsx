import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';

import { Button } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';

import { useSceneStore, type SceneRoom } from '../stores/scene-store';
import { describeScene } from './describe-scene';
import { decideTier, probeDevice } from './device-tier';
import { LOAD_TIMEOUT_MS, LOST_RECOVER_MS } from './scene-fallback';
import { reportSceneTelemetry, telemetryPayload } from './scene-telemetry';
import { isTap } from './tap';

export type SceneSlotProps = {
  room: SceneRoom;
  /** 3D를 불러오는 동안, 그리고 3D가 안 될 때 보이는 자리 (방 사진 또는 사진 준비 중) */
  fallback: ReactNode;
  /** 3D와 사진 자리 위 왼쪽 아래에 늘 보이는 안내 (예: 고른 시간이 예약됨) */
  overlay?: ReactNode;
  /** 고른 시간에 방이 차 있으면 3D에 연주하는 사람을 둔다 */
  isOccupied?: boolean;
  className?: string;
};

/** 3D가 뜬 뒤 프레임 시간을 이만큼 모은 다음 성능 기록을 보낸다 */
const TELEMETRY_DELAY_MS = 10_000;

/**
 * 3D 방이 들어갈 자리. 앱에 하나뿐인 캔버스(scene-host)가 이 자리로 옮겨 와서 그린다.
 * 이 파일은 three를 가져오지 않는다: 3D 코드는 자리가 처음 열릴 때 따로 받는다.
 */
export function SceneSlot({
  room,
  fallback,
  overlay,
  isOccupied = false,
  className,
}: SceneSlotProps) {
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

  const { roomId, name, width, depth, scene } = room;
  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const { attach, detach } = useSceneStore.getState();
    attach(slot, { roomId, name, width, depth, scene });
    return () => detach(slot);
  }, [roomId, name, width, depth, scene]);

  useLayoutEffect(() => {
    useSceneStore.getState().setOccupied(isOccupied);
  }, [isOccupied]);

  // 성능 기록 (ADR 30): 2D로 끝나면 바로, 3D가 뜨면 프레임 시간을 모은 뒤 (방문당 한 번)
  useEffect(() => {
    if (phase !== 'fallback' && phase !== 'ready') return;
    const report = () => {
      const { status, tier, frameP90 } = useSceneStore.getState();
      const payload = telemetryPayload({
        status,
        tier,
        p90Ms: frameP90,
        viewportWidth: window.innerWidth,
      });
      if (payload) reportSceneTelemetry(payload);
    };
    if (phase === 'fallback') {
      report();
      return;
    }
    const timer = setTimeout(report, TELEMETRY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [phase]);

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
        <figcaption className="sr-only">{describeScene(name, scene)}</figcaption>
      </figure>
      {isShowing3d && <RotateHint target={slotRef} />}
      {overlay}
    </div>
  );
}

/**
 * 돌려 보는 법 안내. 한 번 돌려 보면(끌기, 옆으로 밀기) 사라지고,
 * 폰에서 톡 누르면 다시 보인다 (돌리려던 게 아니라 눌러 본 것이므로).
 */
function RotateHint({ target }: { target: RefObject<HTMLElement | null> }) {
  const [isVisible, setIsVisible] = useState(true);
  const isTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const pointers = new Map<number, { x: number; y: number }>();
    const handleDown = (event: globalThis.PointerEvent) => {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    };
    const handleUp = (event: globalThis.PointerEvent) => {
      const start = pointers.get(event.pointerId);
      pointers.delete(event.pointerId);
      if (!start) return;
      const wasTap = isTap(start, { x: event.clientX, y: event.clientY });
      // 손가락이 위아래로 가서 페이지가 스크롤되면 브라우저가 pointercancel을 보낸다: 그때는 돌린 게 아님
      if (!wasTap && event.type === 'pointerup') setIsVisible(false);
      if (wasTap && event.pointerType === 'touch') setIsVisible(true);
    };
    element.addEventListener('pointerdown', handleDown);
    element.addEventListener('pointerup', handleUp);
    element.addEventListener('pointercancel', handleUp);
    return () => {
      element.removeEventListener('pointerdown', handleDown);
      element.removeEventListener('pointerup', handleUp);
      element.removeEventListener('pointercancel', handleUp);
    };
  }, [target]);

  if (!isVisible) return null;
  return (
    <p className="pointer-events-none absolute right-3 bottom-3 m-0 rounded-full bg-card/90 px-3 py-1.5 text-caption text-ink-sub shadow-sm">
      {isTouch ? '옆으로 밀어 돌려 보세요' : '끌어서 돌려 보세요'}
    </p>
  );
}
