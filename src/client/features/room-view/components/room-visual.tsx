import type { RoomDetail } from '@shared/schemas/room';

import { SceneSlot } from '@client/three/scene-slot';

import { PhotoPlaceholder } from './photo-placeholder';

export type RoomVisualProps = { room: RoomDetail; className?: string };

/**
 * 방 보기 위쪽 그림 자리: 3D 방 (M3). 3D를 불러오는 동안과 못 쓸 때는 사진 자리.
 * 배치(scene3d)가 없는 방은 3D 코드를 부르지 않고 사진 자리만 보여 준다.
 */
export function RoomVisual({ room, className }: RoomVisualProps) {
  if (!room.scene3d) return <PhotoPlaceholder className={className} />;
  return (
    <SceneSlot
      room={{
        roomId: room.id,
        name: room.name,
        width: room.layout3d.width,
        depth: room.layout3d.depth,
        scene: room.scene3d,
      }}
      fallback={<PhotoPlaceholder />}
      className={className}
    />
  );
}
