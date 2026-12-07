import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { useSceneStore, type SceneRoom } from '../stores/scene-store';
import { renderSettings } from './device-tier';
import { createFrameMeter, nextDpr, type FrameMeter } from './frame-meter';
import { SCENE_BACKGROUND } from './materials';
import { RoomShell, WALL_HEIGHT } from './room-shell';

const FOV = 35;
const DPR_CHECK_MS = 3_000;
/** "비스듬히" 카메라 (M3 시안에서 고름): 방 앞 오른쪽 위에서 내려다본다 */
const CAMERA_AZIMUTH = 0.78;
const CAMERA_POLAR = 1.0;
const TARGET_HEIGHT = 0.95;

/**
 * 앱에 하나뿐인 3D 캔버스. 손님 레이아웃이 lazy()로 부른다 (scene-host-gate.tsx).
 * 캔버스는 다시 만들지 않고, 지금 열린 SceneSlot으로 옮겨 가서 그린다 (iOS 메모리 누수 방지).
 * 자리가 없으면 화면에서 떼어 두고 그리지 않는다.
 */
export default function SceneHost() {
  const slot = useSceneStore((s) => s.slot);
  const room = useSceneStore((s) => s.room);
  const phase = useSceneStore((s) => s.status.phase);
  const tier = useSceneStore((s) => s.tier);
  const dispatch = useSceneStore((s) => s.dispatch);
  const [holder] = useState(() => {
    const div = document.createElement('div');
    div.style.cssText = 'position:absolute;inset:0';
    return div;
  });
  // 화질은 캔버스를 만들 때 한 번 정한다. 실행 중에는 낮추기만 한다
  const [settings] = useState(() => renderSettings(tier ?? 'low', window.devicePixelRatio));
  const [meter] = useState(createFrameMeter);

  useLayoutEffect(() => {
    if (slot) slot.append(holder);
    else holder.remove();
  }, [slot, holder]);

  const isActive = slot !== null && (phase === 'loading' || phase === 'ready');

  function handleCreated(state: RootState) {
    const canvas = state.gl.domElement;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault(); // 복구될 수 있게
      dispatch({ type: 'contextLost' });
    });
    canvas.addEventListener('webglcontextrestored', () => {
      dispatch({ type: 'contextRestored' });
      state.invalidate();
    });
    dispatch({ type: 'ready' });
  }

  return createPortal(
    <Canvas
      frameloop={isActive ? 'demand' : 'never'}
      dpr={settings.dpr}
      gl={{ antialias: settings.antialias, powerPreference: 'low-power' }}
      camera={{ fov: FOV, near: 0.1, far: 100 }}
      onCreated={handleCreated}
      style={{ touchAction: 'pan-y' }}
    >
      <color attach="background" args={[SCENE_BACKGROUND]} />
      <hemisphereLight args={['#fffaf2', '#9a8f80', 2.1]} />
      <directionalLight color="#fff1dc" intensity={2.2} position={[6, 10, 8]} />
      {room && <RoomShell key={room.roomId} width={room.width} depth={room.depth} />}
      {room && <CameraRig room={room} />}
      <FrameProbe meter={meter} />
      <DprGovernor meter={meter} />
    </Canvas>,
    holder,
  );
}

/** 방 크기에 맞춰 방 전체가 보이게 카메라를 놓는다 */
function CameraRig({ room }: { room: SceneRoom }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const invalidate = useThree((s) => s.invalidate);
  const { width, depth } = room;

  useLayoutEffect(() => {
    const radius = 0.5 * Math.hypot(width, depth, WALL_HEIGHT);
    const fit = aspect < 1.2 ? 1.12 : 1;
    const distance = (radius / Math.sin(((FOV / 2) * Math.PI) / 180)) * fit;
    const [cx, cz] = [width / 2, depth / 2];
    camera.position.set(
      cx + distance * Math.sin(CAMERA_POLAR) * Math.sin(CAMERA_AZIMUTH),
      TARGET_HEIGHT + distance * Math.cos(CAMERA_POLAR),
      cz + distance * Math.sin(CAMERA_POLAR) * Math.cos(CAMERA_AZIMUTH),
    );
    camera.lookAt(cx, TARGET_HEIGHT, cz);
    invalidate();
  }, [camera, aspect, width, depth, invalidate]);

  return null;
}

/** 그린 장마다 시각을 적는다 (새 객체를 만들지 않음) */
function FrameProbe({ meter }: { meter: FrameMeter }) {
  useFrame(() => meter.record(performance.now()));
  return null;
}

/** 느리면 해상도 배율을 낮춘다. 다시 올리지 않는다 */
function DprGovernor({ meter }: { meter: FrameMeter }) {
  const setDpr = useThree((s) => s.setDpr);
  const getState = useThree((s) => s.get);

  useEffect(() => {
    const timer = setInterval(() => {
      const current = getState().viewport.dpr;
      const next = nextDpr(current, meter.summary());
      if (next < current) {
        setDpr(next);
        meter.reset();
      }
    }, DPR_CHECK_MS);
    return () => clearInterval(timer);
  }, [meter, setDpr, getState]);

  return null;
}
