import { Dialog } from '@base-ui/react/dialog';
import { CircleAlert, LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import type { AdminInquiry } from '@shared/schemas/admin';

import { ApiError } from '@client/api/api-client';
import { Button, buttonVariants } from '@client/shared/ui/button';
import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { cn } from '@client/shared/lib/cn';

import { useRejectInquiry } from '../hooks/use-inquiry-decision';

/** 자주 쓰는 거절 이유. 누르면 이유 칸에 들어간다 */
const COMMON_REASONS = ['그날 이미 예약이 있어요', '인원이 너무 많아요', '장비를 준비할 수 없어요'];

export type InquiryRejectDialogProps = {
  inquiry: AdminInquiry;
  isOpen: boolean;
  onClose: () => void;
  onRejected: () => void;
};

/**
 * 거절 확인 창 (시안 4-14). 이유가 있어야 보낼 수 있다.
 * 지금은 손님에게 자동으로 알리지 않는다는 것을 먼저 보여 준다 (이유는 M5부터 메일에 들어감).
 * 포커스는 창 안에 갇히고, 닫으면 거절 버튼으로 돌아간다 (Base UI Dialog).
 */
export function InquiryRejectDialog({
  inquiry,
  isOpen,
  onClose,
  onRejected,
}: InquiryRejectDialogProps) {
  const isDesktop = useIsDesktop();
  const hintId = useId();
  const reject = useRejectInquiry();
  const [reason, setReason] = useState('');
  const [isGone, setIsGone] = useState(false);
  const trimmed = reason.trim();
  const name = inquiry.customerName ?? '손님';

  function handleReject() {
    if (!trimmed || reject.isPending) return;
    reject.mutate(
      { id: inquiry.id, reason: trimmed },
      {
        onSuccess: () => {
          toast.success(`${name} 님 문의를 거절했어요`);
          onRejected();
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'INVALID_STATE') setIsGone(true);
        },
      },
    );
  }

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !reject.isPending) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-(--z-sheet) bg-ink/30" />
        <Dialog.Popup
          className={cn(
            'fixed z-(--z-sheet) flex flex-col gap-3.5 bg-card px-5 pt-6',
            isDesktop
              ? 'top-1/2 left-1/2 w-120 -translate-x-1/2 -translate-y-1/2 rounded-2xl px-7 pt-7 pb-7 shadow-pop'
              : 'inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto rounded-t-2xl pb-[calc(24px+env(safe-area-inset-bottom))] shadow-sheet',
          )}
        >
          <Dialog.Title className="text-page-title leading-snug font-bold">
            {name} 님 문의를 거절할까요?
          </Dialog.Title>
          <Dialog.Description className="text-sub text-ink-sub">
            <b className="block text-ink">
              지금은 손님에게 자동으로 가지 않아요. 직접 연락해 주세요.
            </b>
            적은 이유는 다음 업데이트부터 거절 메일에 들어가요.
          </Dialog.Description>
          {isGone && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-status-held-bg px-3.5 py-3 text-sub font-semibold text-status-held-ink"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              이미 처리됐거나 개인정보가 지워진 문의예요. 목록을 새로 받았어요.
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {COMMON_REASONS.map((common) => (
              <button
                key={common}
                type="button"
                onClick={() => setReason(common)}
                className={buttonVariants({
                  variant: 'outline',
                  size: 'pill',
                  className: 'font-semibold',
                })}
              >
                {common}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="text-caption text-ink-muted">거절 이유 (필수)</span>
            <textarea
              required
              aria-describedby={hintId}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="예: 그날은 다른 공연 준비로 쓸 수 없어요. 다른 날짜로 다시 문의해 주세요."
              className="mt-1 block w-full resize-none rounded-lg border border-field-border bg-card px-3.5 py-3 text-body text-ink placeholder:text-ink-muted focus:border-2 focus:border-ink focus:outline-none"
            />
          </label>
          <p id={hintId} className="-mt-2 text-small text-ink-muted">
            {trimmed ? '이 이유로 거절해요.' : '이유를 적거나 위에서 고르면 거절할 수 있어요.'}
          </p>
          <div className="mt-1 flex gap-2.5">
            <Dialog.Close
              disabled={reject.isPending}
              className={buttonVariants({ variant: 'outline', className: 'h-cta flex-1' })}
            >
              아니요
            </Dialog.Close>
            <Button
              disabled={!trimmed || reject.isPending || isGone}
              aria-busy={reject.isPending}
              onClick={handleReject}
              className="h-cta flex-[1.8] bg-danger text-on-ink hover:bg-danger/90"
            >
              {reject.isPending && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
              거절
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
