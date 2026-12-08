import { Link } from '@tanstack/react-router';

import type { AdminPhotoRoom } from '@shared/schemas/room-photo';

import { cn } from '@client/shared/lib/cn';
import { buttonVariants } from '@client/shared/ui/button';

export type PhotoRoomChipsProps = {
  rooms: readonly AdminPhotoRoom[];
};

/** PC 사진 화면 위의 방 이름 버튼 줄. 지금 방은 진하게 */
export function PhotoRoomChips({ rooms }: PhotoRoomChipsProps) {
  return (
    <nav aria-label="방 고르기" className="flex flex-wrap gap-2">
      {rooms.map((room) => (
        <Link
          key={room.roomId}
          to="/admin/photos/$roomId"
          params={{ roomId: room.roomId }}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'pill' }),
            'data-[status=active]:border-ink data-[status=active]:bg-ink data-[status=active]:text-on-ink',
          )}
        >
          {room.name}
        </Link>
      ))}
    </nav>
  );
}
