import { Dialog } from '@base-ui/react/dialog';
import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';

import type { AdminRoomPhoto } from '@shared/schemas/room-photo';

import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { buttonVariants } from '@client/shared/ui/button';

import { useUpdateCaption } from '../api/photo-mutations';
import { BACKDROP_CLASS, sheetClass } from '@client/shared/lib/sheet-class';
import { CaptionField } from './caption-field';

export type CaptionDialogProps = {
  roomId: string;
  /** 고칠 사진과 그 자리 이름 ("피아노 1 사진 3"). null이면 닫혀 있다 */
  target: { photo: AdminRoomPhoto; fallback: string } | null;
  onClose: () => void;
};

/** 사진 설명 고치기. 저장이 끝나면 닫는다 (실패 안내는 토스트) */
export function CaptionDialog({ roomId, target, onClose }: CaptionDialogProps) {
  const isDesktop = useIsDesktop();
  const update = useUpdateCaption(roomId);

  return (
    <Dialog.Root
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !update.isPending) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={BACKDROP_CLASS} />
        <Dialog.Popup className={sheetClass(isDesktop)}>
          <Dialog.Title className="text-page-title font-bold">사진 설명</Dialog.Title>
          {target && (
            <CaptionForm
              key={target.photo.id}
              initial={target.photo.caption ?? ''}
              fallback={target.fallback}
              isPending={update.isPending}
              onSave={(caption) =>
                update.mutate(
                  { photoId: target.photo.id, caption: caption.trim() || null },
                  { onSuccess: onClose },
                )
              }
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CaptionForm({
  initial,
  fallback,
  isPending,
  onSave,
}: {
  initial: string;
  fallback: string;
  isPending: boolean;
  onSave: (caption: string) => void;
}) {
  const [caption, setCaption] = useState(initial);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isPending) onSave(caption);
      }}
    >
      <CaptionField value={caption} onChange={setCaption} fallback={fallback} />
      <div className="flex gap-2.5">
        <Dialog.Close
          disabled={isPending}
          className={buttonVariants({ variant: 'outline', className: 'flex-1' })}
        >
          닫기
        </Dialog.Close>
        <button
          type="submit"
          disabled={isPending}
          aria-busy={isPending}
          className={buttonVariants({ className: 'flex-[1.8]' })}
        >
          {isPending && <LoaderCircle aria-hidden className="animate-spin" />}
          저장
        </button>
      </div>
    </form>
  );
}
