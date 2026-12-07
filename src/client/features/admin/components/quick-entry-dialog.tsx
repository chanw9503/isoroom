import { Dialog } from '@base-ui/react/dialog';
import { useEffect, useRef, type CSSProperties } from 'react';
import { toast } from 'sonner';

import { useIsDesktop } from '@client/hooks/use-is-desktop';
import { cn } from '@client/lib/cn';

import { useUndoQuickBooking } from '../hooks/use-undo-quick-booking';
import { useQuickBookingStore, type QuickAnchor } from '../stores/quick-booking-store';
import { QuickEntryForm } from './quick-entry-form';

/** 되돌리기를 보여 주는 시간 (ADR 33) */
const UNDO_MS = 6000;
const POPOVER_WIDTH = 384;
const EDGE_GAP = 8;

/**
 * 빠른 입력 창. 사장님 틀에 하나만 두고 store로 연다.
 * - PC 예약판에서 열면 고른 막대 바로 아래에 붙는다. 판은 계속 누를 수 있다 (다른 칸 고르기, Shift로 늘리기).
 * - PC 버튼으로 열면 가운데, 폰은 아래 시트.
 * 저장되면 "되돌리기" 알림을 6초 동안 둔다. 닫으면 처음 칸(또는 연 버튼)으로 초점이 돌아간다.
 */
export function QuickEntryDialog() {
  const isDesktop = useIsDesktop();
  const isOpen = useQuickBookingStore((s) => s.isOpen);
  const session = useQuickBookingStore((s) => s.session);
  const anchor = useQuickBookingStore((s) => s.anchor);
  const returnFocus = useQuickBookingStore((s) => s.returnFocus);
  const close = useQuickBookingStore((s) => s.close);
  const undo = useUndoQuickBooking();
  const popupRef = useRef<HTMLDivElement>(null);
  const isPopover = isDesktop && anchor !== null;

  // 사장님 화면을 떠나면 창도 닫는다 (다시 들어왔을 때 열린 채로 남지 않게)
  useEffect(() => close, [close]);

  // 판에 붙은 창: 판의 칸이 아닌 곳을 누르면 닫는다 (칸을 누르면 판이 다시 연다)
  useEffect(() => {
    if (!isOpen || !isPopover) return;
    function handleDown(event: PointerEvent) {
      const target = event.target as Element | null;
      if (popupRef.current?.contains(target)) return;
      if (target?.closest('[role="gridcell"]')) return;
      close();
    }
    document.addEventListener('pointerdown', handleDown);
    return () => document.removeEventListener('pointerdown', handleDown);
  }, [isOpen, isPopover, close]);

  function handleSaved(bookingId: string, message: string) {
    close();
    toast.success(message, {
      duration: UNDO_MS,
      action: { label: '되돌리기', onClick: () => undo.mutate(bookingId) },
    });
  }

  return (
    <Dialog.Root
      open={isOpen}
      modal={isPopover ? false : true}
      disablePointerDismissal={isPopover}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        {!isPopover && <Dialog.Backdrop className="fixed inset-0 z-(--z-sheet) bg-ink/30" />}
        <Dialog.Popup
          ref={popupRef}
          finalFocus={() => (returnFocus?.isConnected ? returnFocus : true)}
          style={isPopover ? popoverPosition(anchor) : undefined}
          className={cn(
            'fixed z-(--z-sheet) flex flex-col bg-card',
            isPopover
              ? 'max-h-[calc(100dvh-16px)] w-96 rounded-2xl border border-rule shadow-pop'
              : isDesktop
                ? 'top-1/2 left-1/2 max-h-[90dvh] w-110 -translate-x-1/2 -translate-y-1/2 rounded-2xl shadow-pop'
                : 'inset-x-0 bottom-0 max-h-[calc(100dvh-36px)] rounded-t-2xl shadow-sheet',
          )}
        >
          {isOpen && <QuickEntryForm key={session} onSaved={handleSaved} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** 고른 막대 아래(자리가 없으면 위)에, 화면 밖으로 나가지 않게 */
function popoverPosition(anchor: QuickAnchor | null): CSSProperties {
  if (!anchor) return {};
  const left = Math.max(
    EDGE_GAP,
    Math.min(anchor.left, window.innerWidth - POPOVER_WIDTH - EDGE_GAP),
  );
  const spaceBelow = window.innerHeight - anchor.bottom;
  return spaceBelow > window.innerHeight / 2
    ? { left, top: anchor.bottom + EDGE_GAP }
    : { left, bottom: window.innerHeight - anchor.top + EDGE_GAP };
}
