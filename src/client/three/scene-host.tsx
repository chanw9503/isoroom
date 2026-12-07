import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TOUCH } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import { useSceneStore, type SceneRoom } from '../stores/scene-store';
import { CAMERA_FOV, ORBIT_LIMITS, cameraFit, orbitPosition } from './camera-fit';
import { capDprForSize, renderSettings } from './device-tier';
import { createFrameMeter, nextDpr, type FrameMeter } from './frame-meter';
import { introSwayAzimuth } from './intro-sway';
import { SCENE_BACKGROUND } from './materials';
import { buildPlayer } from './player-model';
import { PLAYER_FPS, choosePlayer, poseWeights, shouldAnimate } from './player-pose';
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
  const isOccupied = useSceneStore((s) => s.isOccupied);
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
      {room && isOccupied && <Player key={room.roomId} room={room} />}
      <FrameProbe meter={meter} />
      <DprGovernor meter={meter} />
      <DprSizeCap />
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

/** 이번 방문에 처음 뜰 때 흔들기를 했는지 (방을 옮겨 다녀도 한 번만) */
let hasSwayed = false;
/** 3D가 나타난 뒤 흔들기를 시작하기까지 (ms) */
const SWAY_DELAY_MS = 400;

/**
 * 돌려 보기. 폰은 한 손가락을 옆으로 밀면 돌고, 위아래로 밀면 페이지가 스크롤된다 (`touch-action: pan-y`).
 * 폰에서는 위아래 각도를 고정해서, 스크롤하려고 민 손가락이 방을 기울이지 않게 한다. 두 손가락은 당겨 보기.
 * PC는 끌어서 돌리고, 3D 위에서 휠을 굴리면 당겨 본다 (3D 밖에서는 페이지 스크롤).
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
    const isTouch = matchMedia('(pointer: coarse)').matches;
    orbit.minPolarAngle = isTouch ? ORBIT_LIMITS.polar : ORBIT_LIMITS.minPolar;
    orbit.maxPolarAngle = isTouch ? ORBIT_LIMITS.polar : ORBIT_LIMITS.maxPolar;
    orbit.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE };
    // OrbitControls가 'none'으로 바꾸므로 세로 스크롤을 다시 허용한다
    element.style.touchAction = 'pan-y';
    const redraw = () => invalidate();
    orbit.addEventListener('change', redraw);
    controlsRef.current = orbit;
    return () => {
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

  // 처음 뜰 때 방을 좌우로 한 번 흔든다 (사진이 아니라 3D라는 표시). 손님이 만지거나 방이 바뀌면 바로 멈춘다
  useEffect(() => {
    const orbit = controlsRef.current;
    if (!orbit || hasSwayed) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    hasSwayed = true;
    const { camera, invalidate } = getState();
    const polar = orbit.getPolarAngle();
    const base = orbit.getAzimuthalAngle();
    let startedAt = 0;
    let frame = 0;
    // 매 장 카메라 자리만 옮긴다 (새 객체를 만들지 않음). 거리는 그 순간 값을 쓴다 (화면 비율이 바뀌어도 맞게)
    const place = (azimuth: number) => {
      const distance = camera.position.distanceTo(orbit.target);
      camera.position.setFromSphericalCoords(distance, polar, azimuth).add(orbit.target);
      orbit.update();
      invalidate();
    };
    const step = () => {
      const azimuth = introSwayAzimuth(base, performance.now() - startedAt);
      const isLive = !document.hidden && !getState().gl.getContext().isContextLost();
      if (azimuth === null || !isLive) return place(base);
      place(azimuth);
      frame = requestAnimationFrame(step);
    };
    // 3D가 나타나는 전환(--duration-panel)과 첫 그리기가 끝난 뒤 시작해서 흔들기가 다 보이게 한다
    const timer = setTimeout(() => {
      startedAt = performance.now();
      frame = requestAnimationFrame(step);
    }, SWAY_DELAY_MS);
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    orbit.addEventListener('start', stop);
    return () => {
      stop();
      orbit.removeEventListener('start', stop);
    };
  }, [getState, roomId]);

  return null;
}

/**
 * 연주하는 사람 (고른 시간에 방이 차 있을 때). 15fps로 10초만 움직이고 멈춘다.
 * 고사양만 계속, 동작 줄이기·숨긴 화면·깨진 3D면 멈춘다. 그리는 것은 invalidate로만.
 */
function Player({ room }: { room: SceneRoom }) {
  const getState = useThree((s) => s.get);
  const tier = useSceneStore((s) => s.tier) ?? 'low';
  const { scene } = room;

  useEffect(() => {
    const placement = choosePlayer(scene);
    if (!placement) return;
    const { scene: root, invalidate } = getState();
    const player = buildPlayer(placement);
    root.add(player.group);
    invalidate();

    const startedAt = performance.now();
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let timer: ReturnType<typeof setInterval> | null = null;
    const canMove = () =>
      shouldAnimate({
        elapsedMs: performance.now() - startedAt,
        tier,
        reducedMotion: reducedMotion.matches,
        hidden: document.hidden,
        contextLost: getState().gl.getContext().isContextLost(),
      });
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    const tick = () => {
      if (!canMove()) return stop();
      const [first, second] = poseWeights(performance.now() - startedAt);
      for (const mesh of player.meshes) {
        const influences = mesh.morphTargetInfluences;
        if (!influences) continue;
        influences[0] = first;
        influences[1] = second;
      }
      getState().invalidate();
    };
    const start = () => {
      if (timer === null && canMove()) timer = setInterval(tick, 1000 / PLAYER_FPS);
    };
    const handleVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', handleVisibility);
    start();

    return () => {
      stop();
      document.removeEventListener('visibilitychange', handleVisibility);
      root.remove(player.group);
      disposeRoom(player.group);
      getState().invalidate();
    };
  }, [getState, scene, tier]);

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
      const summary = meter.summary();
      if (summary.samples > 0) useSceneStore.getState().setFrameP90(summary.p90);
      const next = nextDpr(current, summary);
      if (next < current) {
        setDpr(next);
        meter.reset();
      }
    }, DPR_CHECK_MS);
    return () => clearInterval(timer);
  }, [meter, setDpr, getState]);

  return null;
}

/** 캔버스가 넓어지면(가로 폰, 태블릿) 그리는 점 수 상한에 맞춰 배율을 낮춘다. 다시 올리지 않는다 (ADR 35) */
function DprSizeCap() {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const setDpr = useThree((s) => s.setDpr);
  const getState = useThree((s) => s.get);

  useEffect(() => {
    const current = getState().viewport.dpr;
    const capped = capDprForSize(current, width, height);
    if (capped < current) setDpr(capped);
  }, [width, height, setDpr, getState]);

  return null;
}
