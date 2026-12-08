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
              ? // 날짜·시간·방을 펼치면(시안 L6) 달력과 방·시간칸이 나란히 들어가게 넓힌다
                'w-96 rounded-2xl border border-rule shadow-pop has-[[data-quick-panel]]:w-170'
              : isDesktop
                ? 'top-1/2 left-1/2 max-h-[90dvh] w-110 -translate-x-1/2 has-[[data-quick-panel]]:w-170 -translate-y-1/2 rounded-2xl shadow-pop'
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
 * 검은 막대 아래(자리가 모자라면 위)에 창을 붙인다. 넓게 펼친 창은 막대 옆에 둔다. 화면 밖으로 나가지 않게 높이도 줄인다.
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
    // 창이 넓어지면(날짜·시간·방 펼치기) 화면 밖으로 나가지 않게 다시 잰다
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    function place() {
      // 창은 이 효과 뒤에 붙을 수 있어 잴 때마다 지켜보게 한다 (같은 창은 한 번만 등록된다)
      if (popupRef.current) resize?.observe(popupRef.current);
      const ghost = document.getElementById(GHOST_ID)?.getBoundingClientRect();
      if (!ghost) return;
      const popup = popupRef.current;
      const width = popup?.offsetWidth ?? 384;
      const next = popup?.querySelector('[data-quick-panel]')
        ? besideGhost(ghost, width, popup.offsetHeight)
        : belowOrAboveGhost(ghost, width);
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
    // 창이 다음 그리기에서야 붙을 수 있어 한 번 더 잰다 (그때 크기 지켜보기도 건다)
    schedule();
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [isActive, popupRef, draft]);

  return position;
}

/** 좁은 창: 검은 막대 아래(자리가 모자라면 위)에 붙인다 */
function belowOrAboveGhost(ghost: DOMRect, width: number): CSSProperties {
  const left = Math.max(EDGE_GAP, Math.min(ghost.left, window.innerWidth - width - EDGE_GAP));
  const below = window.innerHeight - ghost.bottom - EDGE_GAP * 2;
  const above = ghost.top - EDGE_GAP * 2;
  return below >= above
    ? { left, top: ghost.bottom + EDGE_GAP, maxHeight: below }
    : { left, bottom: window.innerHeight - ghost.top + EDGE_GAP, maxHeight: above };
}

/**
 * 날짜·시간·방을 펼친 넓은 창 (시안 L6): 위아래 자리로는 모자라 막대 옆(왼쪽, 안 되면 오른쪽)에 둔다.
 * 옆에도 자리가 없으면 좁은 창처럼 아래나 위에 붙인다.
 * 높이는 화면 전체를 쓸 수 있고, 막대 높이 근처에 오게 한다.
 */
function besideGhost(ghost: DOMRect, width: number, height: number): CSSProperties {
  const maxHeight = window.innerHeight - EDGE_GAP * 2;
  const shown = Math.min(height, maxHeight);
  const top = Math.max(
    EDGE_GAP,
    Math.min(ghost.top - shown / 3, window.innerHeight - EDGE_GAP - shown),
  );
  const onLeft = ghost.left - width - EDGE_GAP;
  const onRight = ghost.right + EDGE_GAP;
  const left =
    onLeft >= EDGE_GAP ? onLeft : onRight + width <= window.innerWidth - EDGE_GAP ? onRight : null;
  // 옆에 자리가 없으면(좁은 화면의 가운데 막대) 막대를 가리지 않게 아래나 위에 붙인다
  if (left === null) return belowOrAboveGhost(ghost, width);
  return { left, top: Math.round(top), maxHeight };
}
