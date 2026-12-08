import { Menu } from '@base-ui/react/menu';
import { Ellipsis } from 'lucide-react';

import { photoVariantOf } from '@shared/constants/room-photos';
import type { AdminRoomPhoto } from '@shared/schemas/room-photo';

import { buttonVariants } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';

/** 칸의 ⋯ 메뉴로 하는 일 */
export type PhotoAction = 'cover' | 'forward' | 'back' | 'caption' | 'delete';

export type PhotoTileProps = {
  photo: AdminRoomPhoto;
  /** 0이 대표 */
  index: number;
  count: number;
  /** 순서 바꾸기를 보내는 중이면 순서 항목을 막는다 (메뉴 버튼은 그대로 둬 포커스가 빠지지 않게) */
  isBusy: boolean;
  onAction: (action: PhotoAction, photo: AdminRoomPhoto) => void;
};

const ITEM_CLASS =
  'flex h-touch-min cursor-default items-center px-4 text-body outline-none select-none data-disabled:text-ink-muted data-highlighted:bg-surface';

/** 방 사진 한 칸: 사진, "대표" 또는 번호, ⋯ 메뉴, 아래에 설명 */
export function PhotoTile({ photo, index, count, isBusy, onAction }: PhotoTileProps) {
  const isCover = index === 0;
  const isLast = index === count - 1;
  const captionText = photo.caption ?? '설명 없음';
  const label = isCover ? '대표 사진' : `사진 ${index + 1}`;

  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <span className="sr-only">{label}</span>
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface">
        <img
          src={photoVariantOf(photo.src, 640)}
          alt=""
          width={640}
          height={480}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
        <span
          aria-hidden
          className={cn(
            'absolute top-2 left-2 rounded-full bg-ink/85 text-caption font-bold text-on-ink',
            isCover ? 'px-2 py-0.5' : 'flex size-6 items-center justify-center',
          )}
        >
          {isCover ? '대표' : index + 1}
        </span>
        <Menu.Root>
          <Menu.Trigger
            aria-label={`${label} 메뉴`}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'icon' }),
              'absolute top-0 right-0 rounded-full border-transparent bg-transparent hover:bg-transparent',
            )}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-card/95 shadow-sm">
              <Ellipsis aria-hidden className="size-4.5 text-ink" />
            </span>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner align="end" sideOffset={4} className="z-(--z-sheet)">
              <Menu.Popup className="min-w-44 overflow-hidden rounded-xl border border-rule bg-card py-1 shadow-pop outline-none">
                {!isCover && (
                  <Menu.Item
                    className={ITEM_CLASS}
                    disabled={isBusy}
                    onClick={() => onAction('cover', photo)}
                  >
                    대표로 하기
                  </Menu.Item>
                )}
                {!isCover && (
                  <Menu.Item
                    className={ITEM_CLASS}
                    disabled={isBusy}
                    onClick={() => onAction('forward', photo)}
                  >
                    한 칸 앞으로
                  </Menu.Item>
                )}
                {!isLast && (
                  <Menu.Item
                    className={ITEM_CLASS}
                    disabled={isBusy}
                    onClick={() => onAction('back', photo)}
                  >
                    한 칸 뒤로
                  </Menu.Item>
                )}
                <Menu.Item className={ITEM_CLASS} onClick={() => onAction('caption', photo)}>
                  설명 고치기
                </Menu.Item>
                <Menu.Separator className="my-1 h-px bg-rule" />
                <Menu.Item
                  className={cn(ITEM_CLASS, 'text-danger')}
                  onClick={() => onAction('delete', photo)}
                >
                  지우기
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      <p className={cn('truncate text-small', photo.caption ? 'text-ink-sub' : 'text-ink-muted')}>
        {captionText}
      </p>
    </li>
  );
}
