import { AlertDialog } from '@base-ui/react/alert-dialog';
import { LoaderCircle } from 'lucide-react';
import { useRef, type RefObject } from 'react';

import type { AdminRoomPhoto } from '@shared/schemas/room-photo';

import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { buttonVariants } from '@client/shared/ui/button';

import { useDeletePhoto } from '../api/photo-mutations';
import { BACKDROP_CLASS, sheetClass } from '@client/shared/lib/sheet-class';

export type DeletePhotoDialogProps = {
  roomId: string;
  /** 지울 사진. null이면 닫혀 있다 */
  photo: AdminRoomPhoto | null;
  /** 이 방의 마지막 사진이면 예시 이미지가 다시 보인다고 알린다 */
  isLast: boolean;
  /** 지운 뒤 초점을 둘 곳 (메뉴 버튼이 사진과 함께 사라지므로) */
  focusAfterDelete: RefObject<HTMLElement | null>;
  onClose: () => void;
};

/** 사진 지우기 확인. 지우면 손님 화면에서 바로 사라진다 */
export function DeletePhotoDialog({
  roomId,
  photo,
  isLast,
  focusAfterDelete,
  onClose,
}: DeletePhotoDialogProps) {
  const isDesktop = useIsDesktop();
  const remove = useDeletePhoto(roomId);
  // 지우고 닫혔으면 초점을 제목으로, "그대로 두기"면 원래 메뉴 버튼으로
  const deleted = useRef(false);

  function handleDelete() {
    if (!photo || remove.isPending) return;
    remove.mutate(photo.id, {
      onSuccess: () => {
        deleted.current = true;
      },
      onSettled: onClose,
    });
  }

  return (
    <AlertDialog.Root
      open={photo !== null}
      onOpenChange={(open) => {
        if (!open && !remove.isPending) onClose();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={BACKDROP_CLASS} />
        <AlertDialog.Popup
          className={sheetClass(isDesktop)}
          finalFocus={() => {
            const done = deleted.current;
            deleted.current = false;
            return done ? focusAfterDelete.current : true;
          }}
        >
          <AlertDialog.Title className="text-page-title font-bold">
            이 사진을 지울까요?
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sub text-ink-sub">
            손님 화면에서 바로 사라져요.
            {isLast && ' 마지막 사진이라 지우면 예시 이미지가 다시 보여요.'}
          </AlertDialog.Description>
          <div className="mt-1 flex gap-2.5">
            <AlertDialog.Close
              disabled={remove.isPending}
              className={buttonVariants({ variant: 'outline', className: 'flex-1' })}
            >
              그대로 두기
            </AlertDialog.Close>
            <button
              type="button"
              onClick={handleDelete}
              disabled={remove.isPending}
              aria-busy={remove.isPending}
              className={buttonVariants({ variant: 'destructive', className: 'flex-1' })}
            >
              {remove.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
              지우기
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
