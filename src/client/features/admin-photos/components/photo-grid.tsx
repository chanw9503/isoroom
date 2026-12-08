import { MAX_PHOTOS_PER_ROOM } from '@shared/constants/room-photos';
import type { AdminRoomPhoto } from '@shared/schemas/room-photo';

import { PhotoPicker } from './photo-picker';
import { PhotoTile, type PhotoAction } from './photo-tile';

export type PhotoGridProps = {
  roomName: string;
  photos: readonly AdminRoomPhoto[];
  isBusy: boolean;
  onAction: (action: PhotoAction, photo: AdminRoomPhoto) => void;
  onPick: (file: File) => void;
};

export const PHOTO_LIMIT_TEXT = `사진은 방마다 ${MAX_PHOTOS_PER_ROOM}장까지예요. 지운 뒤 올려 주세요.`;

/** 맨 위 요약 줄: 몇 장인지, 다 찼으면 다음에 할 일 */
export function photoSummaryOf(count: number): string {
  return count >= MAX_PHOTOS_PER_ROOM
    ? `${MAX_PHOTOS_PER_ROOM}장이 다 찼어요. 지운 뒤 올려 주세요.`
    : `사진 ${count}장 · 최대 ${MAX_PHOTOS_PER_ROOM}장 · 4:3 가로 사진이 잘 맞아요`;
}

/**
 * 방 사진 칸들 (폰 2열, PC 4열). 첫 칸이 대표. 마지막 칸은 "사진 올리기" 하나뿐이고,
 * 다 차면 그 자리에 안내가 온다. 사진이 없으면 예시 이미지가 보인다는 안내와 "첫 사진 올리기".
 */
export function PhotoGrid({ roomName, photos, isBusy, onAction, onPick }: PhotoGridProps) {
  const isEmpty = photos.length === 0;
  const isFull = photos.length >= MAX_PHOTOS_PER_ROOM;

  if (isEmpty) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-lg bg-surface px-4 py-3 text-sub text-ink-sub">
          아직 실사진이 없어서 손님 화면에 예시 이미지가 보여요. 사진을 올리면 예시는 사라져요.
        </p>
        <PhotoPicker label="첫 사진 올리기" onPick={onPick} className="w-1/2 lg:w-1/4" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul
        aria-label={`${roomName} 사진`}
        className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4"
      >
        {photos.map((photo, index) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            index={index}
            count={photos.length}
            isBusy={isBusy}
            onAction={onAction}
          />
        ))}
        {/* 사진이 아닌 칸: 올리기 또는 다 찼다는 안내 */}
        <li>
          {isFull ? (
            <p className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-rule px-4 text-center text-small text-ink-sub">
              {PHOTO_LIMIT_TEXT}
            </p>
          ) : (
            <PhotoPicker label="사진 올리기" onPick={onPick} />
          )}
        </li>
      </ul>
      <p className="text-small text-ink-muted">방 전체가 보이는 사진이 대표로 좋아요</p>
    </div>
  );
}
