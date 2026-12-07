import { materials } from './materials';

export const WALL_HEIGHT = 2.6;
const WALL_THICKNESS = 0.12;
const FLOOR_THICKNESS = 0.06;
const PLINTH_MARGIN = 0.15;

export type RoomShellProps = { width: number; depth: number };

/**
 * 방의 바닥과 뒤쪽·왼쪽 벽. 카메라 쪽(앞·오른쪽) 두 벽은 만들지 않아 방 안이 보인다.
 * 방 왼쪽 뒤 모서리가 (0, 0)이고 x는 오른쪽, z는 앞쪽이다 (미터).
 * 가구·벽 장식·합치기는 방 만들기(PR 2)에서 더한다.
 */
export function RoomShell({ width, depth }: RoomShellProps) {
  const t = WALL_THICKNESS;
  const h = WALL_HEIGHT;
  return (
    <group>
      <mesh material={materials.floor} position={[width / 2, -FLOOR_THICKNESS / 2, depth / 2]}>
        <boxGeometry args={[width, FLOOR_THICKNESS, depth]} />
      </mesh>
      <mesh
        material={materials.plinth}
        position={[width / 2 - t / 2, -FLOOR_THICKNESS - 0.09, depth / 2 - t / 2]}
      >
        <boxGeometry args={[width + PLINTH_MARGIN * 2, 0.18, depth + PLINTH_MARGIN * 2]} />
      </mesh>
      <mesh material={materials.wall} position={[width / 2 - t / 2, h / 2, -t / 2]}>
        <boxGeometry args={[width + t, h, t]} />
      </mesh>
      <mesh material={materials.wallCap} position={[width / 2 - t / 2, h + 0.01, -t / 2]}>
        <boxGeometry args={[width + t, 0.02, t]} />
      </mesh>
      <mesh material={materials.wall} position={[-t / 2, h / 2, depth / 2]}>
        <boxGeometry args={[t, h, depth]} />
      </mesh>
      <mesh material={materials.wallCap} position={[-t / 2, h + 0.01, depth / 2]}>
        <boxGeometry args={[t, 0.02, depth]} />
      </mesh>
    </group>
  );
}
