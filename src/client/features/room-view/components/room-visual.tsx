import { useState, type ReactNode } from 'react';
import { Box, Image as ImageIcon } from 'lucide-react';

import type { RoomDetail } from '@shared/schemas/room';

import { Button } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';
import { SceneSlot } from '@client/three/scene-slot';

import {
  PHOTO_SIZE,
  PHOTO_SIZES,
  photoSrcSet,
  displayPhotos,
  type RoomPhoto,
} from '@client/shared/lib/room-photos';
import { PhotoPlaceholder } from './photo-placeholder';
import { RoomPhotos } from './room-photos';

export type RoomVisualProps = {
  room: RoomDetail;
  /** 방 사진 (첫 장이 대표). 기본은 방 id로 찾은 목록 */
  photos?: readonly RoomPhoto[];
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
 * 방이 바뀌면 처음(사진 첫 장)부터 다시 보여 준다.
 */
export function RoomVisual(props: RoomVisualProps) {
  return <RoomVisualView key={props.room.id} {...props} />;
}

function RoomVisualView({
  room,
  photos = displayPhotos(room),
  overlay,
  isOccupied,
  className,
}: RoomVisualProps) {
  const hasPhotos = photos.length > 0;
  const scene3d = room.scene3d;
  const [wants3d, setWants3d] = useState(false);
  const isShowing3d = !hasPhotos || wants3d;
  const canToggle = hasPhotos && scene3d !== null;
  const firstPhoto = photos[0];

  let content: ReactNode;
  if (!isShowing3d) {
    content = <RoomPhotos roomName={room.name} photos={photos} className="size-full" />;
  } else if (scene3d) {
    content = (
      <SceneSlot
        room={{
          roomId: room.id,
          name: room.name,
          width: room.layout3d.width,
          depth: room.layout3d.depth,
          scene: scene3d,
        }}
        fallback={
          firstPhoto ? (
            <img
              src={firstPhoto.src}
              srcSet={photoSrcSet(firstPhoto.src)}
              sizes={PHOTO_SIZES}
              alt=""
              width={PHOTO_SIZE.width}
              height={PHOTO_SIZE.height}
              className="object-cover"
            />
          ) : (
            <PhotoPlaceholder />
          )
        }
        isOccupied={isOccupied}
        className="size-full"
      />
    );
  } else {
    content = <PhotoPlaceholder className="size-full" />;
  }

  return (
    <div className={cn('relative overflow-hidden', className)}>
      {content}
      {canToggle && (
        // 사진 ↔ 3D를 바꿔도 같은 버튼이 남아 포커스를 잃지 않는다
        <Button
          variant="outline"
          size="sm"
          onClick={() => setWants3d((value) => !value)}
          className="absolute top-3 right-3 rounded-full bg-card/95 shadow-sm"
        >
          {isShowing3d ? (
            <>
              <ImageIcon aria-hidden />
              사진
            </>
          ) : (
            // 좁은 폰에서는 "3D"만 보여 위쪽 가운데 장수 표시와 겹치지 않게 한다 (읽는 이름은 그대로)
            <>
              <Box aria-hidden />
              <span>
                3D <span className="max-[399px]:sr-only">배치</span>
              </span>
            </>
          )}
        </Button>
      )}
      {overlay}
    </div>
  );
}
