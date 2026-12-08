import { useState, type ReactNode } from 'react';
import { Box, Image as ImageIcon } from 'lucide-react';

import type { RoomDetail } from '@shared/schemas/room';

import { Button } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';
import { SceneSlot } from '@client/three/scene-slot';

import { roomPhotos, type RoomPhoto } from '../utils/room-photos';
import { PhotoPlaceholder } from './photo-placeholder';
import { RoomPhotos } from './room-photos';

export type RoomVisualProps = {
  room: RoomDetail;
  /** 방 사진 (첫 장이 대표). 기본은 방 id로 찾은 목록 */
  photos?: RoomPhoto[];
  /** 그림 위 왼쪽 아래 안내 (고른 시간이 예약됨). 사진이든 3D든 보인다 */
  overlay?: ReactNode;
  /** 고른 시간에 방이 차 있으면 3D에 연주하는 사람을 둔다 */
  isOccupied?: boolean;
  className?: string;
};

/**
 * 방 보기 위쪽 그림 자리 (ADR 37). 사진이 있으면 사진 넘겨 보기가 먼저이고,
 * 3D는 "3D 배치"를 누를 때만 연다 (누르기 전에는 3D 자리를 만들지 않는다).
 * 사진이 없는 방은 3D(배치가 있을 때) 또는 사진 준비 중.
 */
export function RoomVisual({
  room,
  photos = roomPhotos(room.id),
  overlay,
  isOccupied,
  className,
}: RoomVisualProps) {
  const [isShowing3d, setIsShowing3d] = useState(false);
  const hasPhotos = photos.length > 0;
  const scene3d = room.scene3d;

  if (hasPhotos && !isShowing3d) {
    return (
      <div className={cn('relative overflow-hidden', className)}>
        <RoomPhotos
          roomName={room.name}
          photos={photos}
          className="size-full"
          action={
            scene3d && (
              <ViewToggle onClick={() => setIsShowing3d(true)} icon={<Box aria-hidden />}>
                3D 배치
              </ViewToggle>
            )
          }
        />
        {overlay}
      </div>
    );
  }

  if (!scene3d) {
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
        scene: scene3d,
      }}
      fallback={<PhotoPlaceholder />}
      overlay={
        <>
          {hasPhotos && (
            <div className="absolute top-3 right-3">
              <ViewToggle onClick={() => setIsShowing3d(false)} icon={<ImageIcon aria-hidden />}>
                사진
              </ViewToggle>
            </div>
          )}
          {overlay}
        </>
      }
      isOccupied={isOccupied}
      className={className}
    />
  );
}

/** 사진 ↔ 3D 배치 바꾸기 버튼 (그림 위 오른쪽 위) */
function ViewToggle({
  onClick,
  icon,
  children,
}: {
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className="rounded-full bg-card/95 shadow-sm"
    >
      {icon}
      {children}
    </Button>
  );
}
