import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TOUCH } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import { useSceneStore, type SceneRoom } from '../stores/scene-store';
import { CAMERA_FOV, ORBIT_LIMITS, cameraFit, orbitPosition } from './camera-fit';
import { renderSettings } from './device-tier';
import { createFrameMeter, nextDpr, type FrameMeter } from './frame-meter';
import { SCENE_BACKGROUND } from './materials';
import { buildRoom, disposeRoom } from './room-builder';

const DPR_CHECK_MS = 3_000;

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
      camera={{ fov: CAMERA_FOV, near: 0.1, far: 100 }}
      onCreated={handleCreated}
      style={{ touchAction: 'pan-y' }}
    >
      <color attach="background" args={[SCENE_BACKGROUND]} />
      <hemisphereLight args={['#fffaf2', '#9a8f80', 2.1]} />
      <directionalLight color="#fff1dc" intensity={2.2} position={[6, 10, 8]} />
      {room && <RoomModel room={room} />}
      {room && <OrbitRig room={room} />}
      <FrameProbe meter={meter} />
      <DprGovernor meter={meter} />
    </Canvas>,
    holder,
  );
}

/** 배치 데이터로 만든 방. 방을 바꾸면 새로 만들고 이전 방의 도형을 지운다 */
function RoomModel({ room }: { room: SceneRoom }) {
  const invalidate = useThree((s) => s.invalidate);
  const { scene, width, depth } = room;
  const model = useMemo(() => buildRoom(scene, { width, depth }), [scene, width, depth]);

  useEffect(() => {
    invalidate();
    return () => disposeRoom(model);
  }, [model, invalidate]);

  return <primitive object={model} />;
}

/**
 * 돌려 보기. 폰은 두 손가락(돌리기·당기기), 한 손가락은 페이지 스크롤에 양보한다.
 * PC는 끌어서 돌리고, 마우스 휠은 페이지 스크롤로 두며 트랙패드 오므리기(ctrl+휠)만 당겨 보기다.
 * 처음 자리는 방 전체가 보이는 "비스듬히" 각도이고, 방을 바꾸면 다시 맞춘다.
 */
function OrbitRig({ room }: { room: SceneRoom }) {
  const getState = useThree((s) => s.get);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const controlsRef = useRef<OrbitControls | null>(null);
  const { roomId, width, depth } = room;

  // 컨트롤을 먼저 만들고(아래 맞추기보다 앞에 있어야 함) 같은 단계에서 자리를 맞춘다
  useLayoutEffect(() => {
    const { camera, gl, invalidate } = getState();
    const element = gl.domElement;
    const orbit = new OrbitControls(camera, element);
    orbit.enablePan = false;
    orbit.enableDamping = false;
    orbit.minAzimuthAngle = ORBIT_LIMITS.minAzimuth;
    orbit.maxAzimuthAngle = ORBIT_LIMITS.maxAzimuth;
    orbit.minPolarAngle = ORBIT_LIMITS.minPolar;
    orbit.maxPolarAngle = ORBIT_LIMITS.maxPolar;
    orbit.touches = { ONE: null, TWO: TOUCH.DOLLY_ROTATE };
    // OrbitControls가 'none'으로 바꾸므로 세로 스크롤을 다시 허용한다
    element.style.touchAction = 'pan-y';
    const redraw = () => invalidate();
    orbit.addEventListener('change', redraw);
    // 휠은 페이지 스크롤에 양보 (캡처 단계에서 컨트롤까지 안 가게 막음)
    const container = element.parentElement;
    const passWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) event.stopPropagation();
    };
    container?.addEventListener('wheel', passWheel, { capture: true });
    controlsRef.current = orbit;
    return () => {
      container?.removeEventListener('wheel', passWheel, { capture: true });
      orbit.removeEventListener('change', redraw);
      orbit.dispose();
      controlsRef.current = null;
    };
  }, [getState]);

  // 방이 바뀌면 처음 자리로. 화면 비율만 바뀌면(주소창 접힘, 화면 돌림) 손님이 돌려 둔 각도는 두고 범위만 맞춘다
  const fittedRoomRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const orbit = controlsRef.current;
    if (!orbit) return;
    const { camera, invalidate } = getState();
    const fit = cameraFit({ width, depth }, aspect);
    orbit.minDistance = fit.minDistance;
    orbit.maxDistance = fit.maxDistance;
    if (fittedRoomRef.current !== roomId) {
      fittedRoomRef.current = roomId;
      orbit.target.set(...fit.target);
      camera.position.set(
        ...orbitPosition(fit.target, fit.distance, ORBIT_LIMITS.azimuth, ORBIT_LIMITS.polar),
      );
    }
    orbit.update();
    invalidate();
  }, [getState, roomId, width, depth, aspect]);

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
