import type { ReactNode } from 'react';

import type { RoomDetail } from '@shared/schemas/room';

import { cn } from '@client/shared/lib/cn';
import { SceneSlot } from '@client/three/scene-slot';

import { PhotoPlaceholder } from './photo-placeholder';

export type RoomVisualProps = {
  room: RoomDetail;
  /** 그림 위 왼쪽 아래 안내 (고른 시간이 예약됨). 3D든 사진 자리든 보인다 */
  overlay?: ReactNode;
  /** 고른 시간에 방이 차 있으면 3D에 연주하는 사람을 둔다 */
  isOccupied?: boolean;
  className?: string;
};

/**
 * 방 보기 위쪽 그림 자리: 3D 방 (M3). 3D를 불러오는 동안과 못 쓸 때는 사진 자리.
 * 배치(scene3d)가 없는 방은 3D 코드를 부르지 않고 사진 자리만 보여 준다.
 */
export function RoomVisual({ room, overlay, isOccupied, className }: RoomVisualProps) {
  if (!room.scene3d) {
    return (
      <div className={cn('relative overflow-hidden', className)}>
        <PhotoPlaceholder className="size-full" />
        {overlay}
      </div>
    );
  }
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
      overlay={overlay}
      isOccupied={isOccupied}
      className={className}
    />
  );
}
