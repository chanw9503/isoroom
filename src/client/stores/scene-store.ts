import { create } from 'zustand';

import type { RoomScene } from '@shared/schemas/room-scene';

import type { DeviceTier } from '../three/device-tier';
import {
  INITIAL_SCENE_STATUS,
  sceneStatusReducer,
  type SceneEvent,
  type SceneStatus,
} from '../three/scene-fallback';

/** 3D로 그릴 방. 방 크기는 층 평면의 자리(`layout3d`)에서, 배치는 방 보기 API의 `scene3d`에서 온다 (미터). */
export type SceneRoom = {
  roomId: string;
  name: string;
  width: number;
  depth: number;
  scene: RoomScene;
};

type SceneState = {
  /** 캔버스가 들어갈 자리 (방 보기의 SceneSlot). 없으면 캔버스는 숨고 그리지 않는다 */
  slot: HTMLElement | null;
  room: SceneRoom | null;
  status: SceneStatus;
  /** 캔버스를 만들기 전에 정한 기기 등급 */
  tier: DeviceTier | null;
  /** 이번 방문에 3D 자리가 한 번이라도 열렸는지 (3D 코드는 그때 처음 받는다) */
  wasRequested: boolean;
  /** 고른 시간에 방이 차 있는지 (연주하는 사람을 보여 줌) */
  isOccupied: boolean;
  /** 3D가 뜬 동안 잰 90% 프레임 시간 (ms, 성능 기록용). 3초마다 갱신 */
  frameP90: number | null;
  dispatch: (event: SceneEvent) => void;
  setTier: (tier: DeviceTier) => void;
  setOccupied: (isOccupied: boolean) => void;
  setFrameP90: (ms: number) => void;
  attach: (slot: HTMLElement, room: SceneRoom) => void;
  detach: (slot: HTMLElement) => void;
};

const INITIAL = {
  slot: null,
  room: null,
  status: INITIAL_SCENE_STATUS,
  tier: null,
  wasRequested: false,
  isOccupied: false,
  frameP90: null,
};

/** 앱에 하나뿐인 3D 캔버스의 상태. 3D 코드(three)를 가져오지 않는다 (첫 화면 묶음에 섞이지 않게). */
export const useSceneStore = create<SceneState>()((set) => ({
  ...INITIAL,
  dispatch: (event) => set((state) => ({ status: sceneStatusReducer(state.status, event) })),
  setTier: (tier) => set({ tier }),
  setOccupied: (isOccupied) => set({ isOccupied }),
  setFrameP90: (frameP90) => set({ frameP90 }),
  attach: (slot, room) => set({ slot, room, wasRequested: true }),
  // 다음 방의 자리가 먼저 붙었으면 그대로 둔다
  detach: (slot) =>
    set((state) => (state.slot === slot ? { slot: null, room: null, isOccupied: false } : state)),
}));

/** 테스트에서 방문 하나를 새로 시작한다 */
export function resetSceneStore() {
  useSceneStore.setState(INITIAL);
}
