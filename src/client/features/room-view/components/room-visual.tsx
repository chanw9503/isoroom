import type { RoomSummary } from '@shared/schemas/room';

import { SceneSlot } from '@client/three/scene-slot';

import { PhotoPlaceholder } from './photo-placeholder';

export type RoomVisualProps = { room: RoomSummary; className?: string };

/** 방 보기 위쪽 그림 자리: 3D 방. 3D를 불러오는 동안과 못 쓸 때는 사진 자리 (M3) */
export function RoomVisual({ room, className }: RoomVisualProps) {
  return (
    <SceneSlot
      room={{
        roomId: room.id,
        name: room.name,
        width: room.layout3d.width,
        depth: room.layout3d.depth,
      }}
      fallback={<PhotoPlaceholder />}
      className={className}
    />
  );
}
