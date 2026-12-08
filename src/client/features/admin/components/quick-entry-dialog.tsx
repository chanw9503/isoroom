import { Dialog } from '@base-ui/react/dialog';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { toast } from 'sonner';

import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { cn } from '@client/shared/lib/cn';

import { useUndoQuickBooking } from '../hooks/use-undo-quick-booking';
import { useQuickBookingStore } from '../stores/quick-booking-store';
import { QuickEntryForm } from './quick-entry-form';

/** 되돌리기를 보여 주는 시간 (ADR 33) */
const UNDO_MS = 6000;
const EDGE_GAP = 8;
/** 판의 검은 막대 (admin-day-board의 GhostBar) */
const GHOST_ID = 'quick-ghost';

/**
 * 예약 넣기 창. 사장님 틀에 하나만 두고 store로 연다.
 * - PC 예약판에서 열면 고른 막대 바로 아래에 붙는다 (스크롤하면 따라간다). 판은 계속 누를 수 있다.
 * - PC 버튼으로 열면 가운데, 폰은 아래 시트.
 * 저장되면 "되돌리기" 알림을 6초 동안 둔다. 닫으면 처음 칸(또는 연 버튼)으로 초점이 돌아간다.
 */
export function QuickEntryDialog() {
  const isDesktop = useIsDesktop();
  const isOpen = useQuickBookingStore((s) => s.isOpen);
  const isFromBoard = useQuickBookingStore((s) => s.isFromBoard);
  const session = useQuickBookingStore((s) => s.session);
  const draft = useQuickBookingStore((s) => s.draft);
  const returnFocus = useQuickBookingStore((s) => s.returnFocus);
  const close = useQuickBookingStore((s) => s.close);
  const finish = useQuickBookingStore((s) => s.finish);
  const undo = useUndoQuickBooking();
  const popupRef = useRef<HTMLDivElement>(null);
  const isPopover = isDesktop && isFromBoard;
  const position = useGhostPosition(isOpen && isPopover, popupRef, draft);

  // 사장님 화면을 떠나면 창도 닫는다 (다시 들어왔을 때 열린 채로 남지 않게)
  useEffect(() => close, [close]);

  // 판에 붙은 창: 판의 칸이 아닌 곳을 누르면 닫는다 (칸을 누르면 판이 다시 고른다)
  useEffect(() => {
    if (!isOpen || !isPopover) return;
    function handleDown(event: PointerEvent) {
      const target = event.target instanceof Element ? event.target : null;
      if (popupRef.current?.contains(target)) return;
      if (target?.closest('[role="gridcell"]')) return;
      close();
    }
    document.addEventListener('pointerdown', handleDown);
    return () => document.removeEventListener('pointerdown', handleDown);
  }, [isOpen, isPopover, close]);

  function handleSaved(bookingId: string, message: string) {
    finish();
    toast.success(message, {
      duration: UNDO_MS,
      action: { label: '되돌리기', onClick: () => undo.mutate(bookingId) },
    });
  }

  return (
    <Dialog.Root
      open={isOpen}
      modal={!isPopover}
      disablePointerDismissal={isPopover}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        {!isPopover && <Dialog.Backdrop className="fixed inset-0 z-(--z-sheet) bg-ink/30" />}
        <Dialog.Popup
          ref={popupRef}
          // 창 자체에 초점을 둔다 (취소·닫기 버튼에 테두리가 먼저 뜨지 않게). Tab으로 첫 줄부터 간다
          initialFocus={popupRef}
          finalFocus={() => (returnFocus?.isConnected ? returnFocus : true)}
          style={isPopover ? position : undefined}
          className={cn(
            // 창 자체는 누르는 부품이 아니라 초점 테두리를 그리지 않는다 (안의 칸은 그린다)
            'fixed z-(--z-sheet) flex flex-col bg-card outline-none',
            isPopover
              ? 'w-96 rounded-2xl border border-rule shadow-pop'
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

/**
 * 검은 막대 아래(자리가 모자라면 위)에 창을 붙인다. 화면 밖으로 나가지 않게 높이도 줄인다.
 * 페이지나 판을 스크롤하거나 범위가 바뀌면 다시 잰다.
 */
function useGhostPosition(
  isActive: boolean,
  popupRef: React.RefObject<HTMLDivElement | null>,
  draft: unknown,
): CSSProperties {
  const [position, setPosition] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    if (!isActive) return;
    function place() {
      const ghost = document.getElementById(GHOST_ID)?.getBoundingClientRect();
      if (!ghost) return;
      const width = popupRef.current?.offsetWidth ?? 384;
      const left = Math.max(EDGE_GAP, Math.min(ghost.left, window.innerWidth - width - EDGE_GAP));
      const below = window.innerHeight - ghost.bottom - EDGE_GAP * 2;
      const above = ghost.top - EDGE_GAP * 2;
      const next: CSSProperties =
        below >= above
          ? { left, top: ghost.bottom + EDGE_GAP, maxHeight: below }
          : { left, bottom: window.innerHeight - ghost.top + EDGE_GAP, maxHeight: above };
      // 같은 자리면 다시 그리지 않는다
      setPosition((prev) =>
        prev.left === next.left &&
        prev.top === next.top &&
        prev.bottom === next.bottom &&
        prev.maxHeight === next.maxHeight
          ? prev
          : next,
      );
    }
    // 스크롤은 한 화면 그리기에 한 번만 잰다
    let frame = 0;
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    }
    place();
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [isActive, popupRef, draft]);

  return position;
}
