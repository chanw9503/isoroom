import { Link } from '@tanstack/react-router';
import { ChevronRight, ImageIcon } from 'lucide-react';

import { photoVariantOf } from '@shared/constants/room-photos';
import type { AdminPhotoRoom } from '@shared/schemas/room-photo';

export type PhotoRoomListProps = {
  rooms: readonly AdminPhotoRoom[];
};

/** 폰의 사진 메뉴 첫 화면: 방마다 대표 사진, 이름, 장수 */
export function PhotoRoomList({ rooms }: PhotoRoomListProps) {
  return (
    <ul aria-label="방 목록" className="flex flex-col">
      {rooms.map((room) => (
        <li key={room.roomId} className="border-b border-rule last:border-b-0">
          <Link
            to="/admin/photos/$roomId"
            params={{ roomId: room.roomId }}
            className="flex items-center gap-3.5 px-5 py-3 hover:bg-surface"
          >
            <span className="flex aspect-[4/3] w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface">
              {room.coverSrc ? (
                <img
                  src={photoVariantOf(room.coverSrc, 640)}
                  alt=""
                  width={640}
                  height={480}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
              ) : (
                <ImageIcon aria-hidden className="size-5 text-ink-muted" />
              )}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-body font-semibold">{room.name}</span>
              <span className="text-small text-ink-muted">
                {room.photoCount > 0 ? ` 사진 ${room.photoCount}장` : ' 예시 이미지만 있어요'}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
