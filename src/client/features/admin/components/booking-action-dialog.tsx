import { AlertDialog } from '@base-ui/react/alert-dialog';
import { LoaderCircle } from 'lucide-react';

import type { AdminBooking } from '@shared/schemas/admin';

import { buttonVariants } from '@client/shared/ui/button';
import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { cn } from '@client/shared/lib/cn';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { useBookingAction, type BookingActionKind } from '../hooks/use-booking-action';
import { nameLabel, payerLabel } from '../utils/format';

export type BookingActionDialogProps = {
  /** 열 대상. null이면 닫혀 있다 */
  booking: AdminBooking | null;
  kind: BookingActionKind;
  onClose: () => void;
};

/**
 * 입금 확인·예약 취소 확인 창. 폰은 아래에서 올라오고 PC는 가운데에 뜬다.
 * 서버 결과를 받을 때까지 버튼을 막고, 끝나면(성공·실패 모두) 닫는다. 결과 안내는 토스트.
 */
export function BookingActionDialog({ booking, kind, onClose }: BookingActionDialogProps) {
  const isDesktop = useIsDesktop();
  const action = useBookingAction(kind);

  function handleConfirm() {
    if (!booking || action.isPending) return;
    action.mutate(booking, { onSettled: onClose });
  }

  return (
    <AlertDialog.Root
      open={booking !== null}
      onOpenChange={(open) => {
        if (!open && !action.isPending) onClose();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-(--z-sheet) bg-ink/30" />
        <AlertDialog.Popup
          className={cn(
            'fixed z-(--z-sheet) flex flex-col gap-3 bg-card px-5 pt-6 pb-6',
            isDesktop
              ? 'top-1/2 left-1/2 w-110 -translate-x-1/2 -translate-y-1/2 rounded-2xl px-7 pt-7 shadow-pop'
              : 'inset-x-0 bottom-0 rounded-t-2xl pb-[calc(24px+env(safe-area-inset-bottom))] shadow-sheet',
          )}
        >
          {booking && (
            <>
              <AlertDialog.Title className="text-page-title leading-snug font-bold">
                {kind === 'confirm' ? (
                  <>
                    {payerLabel(booking)} · {formatWon(booking.amount)}{' '}
                    <span className="block">입금을 확인했나요?</span>
                  </>
                ) : (
                  <>{nameLabel(booking)} 님 예약을 취소할까요?</>
                )}
              </AlertDialog.Title>
              <AlertDialog.Description className="text-sub text-ink-sub">
                {kind === 'confirm'
                  ? '확인하면 예약이 확정되고, 손님 화면에 출입 안내가 보여요.'
                  : '취소하면 이 시간이 바로 비고, 되돌릴 수 없어요.'}
              </AlertDialog.Description>
              <p className="rounded-lg bg-surface px-3.5 py-3 text-sub">
                {booking.roomName} · {dateLabel(booking.date)} {hourLabel(booking.startHour)}~
                {hourLabel(booking.endHour)}
              </p>
              <div className="mt-1 flex gap-2.5">
                <AlertDialog.Close
                  disabled={action.isPending}
                  className={buttonVariants({ variant: 'outline', className: 'flex-1' })}
                >
                  아니요
                </AlertDialog.Close>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={action.isPending}
                  aria-busy={action.isPending}
                  className={buttonVariants({
                    variant: kind === 'confirm' ? 'default' : 'destructive',
                    className: 'flex-[1.8]',
                  })}
                >
                  {action.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
                  {kind === 'confirm' ? '입금 확인' : '예약 취소'}
                </button>
              </div>
            </>
          )}
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
