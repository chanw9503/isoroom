import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { useEffect } from 'react';

import { buttonVariants } from '@client/components/ui/button';
import { useIsDesktop } from '@client/hooks/use-is-desktop';
import { cn } from '@client/lib/cn';

import { useQuickBookingStore } from '../stores/quick-booking-store';
import { QuickBookingForm } from './quick-booking-form';

/**
 * 빠른 입력 창. 폰은 아래에서 올라오는 시트, PC는 가운데 대화상자.
 * 사장님 틀에 하나만 두고, 메뉴·주간 표 빈 칸·예약 화면 버튼이 열림 상태(store)로 연다.
 * 닫으면 연 버튼으로 포커스가 돌아간다.
 */
export function QuickBookingDialog() {
  const isDesktop = useIsDesktop();
  const preset = useQuickBookingStore((s) => s.preset);
  const session = useQuickBookingStore((s) => s.session);
  const close = useQuickBookingStore((s) => s.close);
  // 사장님 화면을 떠나면 창도 닫는다 (다시 들어왔을 때 열린 채로 남지 않게)
  useEffect(() => close, [close]);

  return (
    <Dialog.Root
      open={preset !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-(--z-sheet) bg-ink/30" />
        <Dialog.Popup
          className={cn(
            'fixed z-(--z-sheet) flex flex-col bg-card',
            isDesktop
              ? 'top-1/2 left-1/2 max-h-[90dvh] w-140 -translate-x-1/2 -translate-y-1/2 rounded-2xl shadow-pop'
              : 'inset-x-0 top-9 bottom-0 rounded-t-2xl shadow-sheet',
          )}
        >
          <div className="flex shrink-0 items-center justify-between px-5 pt-3.5 pb-1 lg:px-7 lg:pt-5.5">
            <Dialog.Title className="text-[22px] leading-7.5 font-bold tracking-tight">
              빠른 입력
            </Dialog.Title>
            <Dialog.Close
              aria-label="닫기"
              className={buttonVariants({
                variant: 'ghost',
                size: 'icon',
                className: '-mr-2.5 text-ink',
              })}
            >
              <X aria-hidden className="size-5.5" />
            </Dialog.Close>
          </div>
          {preset && <QuickBookingForm key={session} preset={preset} onDone={close} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
