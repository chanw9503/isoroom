import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import { dragRange, type BoardCell, type HourSpan } from '../utils/board';

/** 고르는 중인 범위: 몇 번째 줄(방)에서, 누른 칸(anchor)부터 지금 칸까지 */
type Picking = { row: number; anchorHour: number; currentHour: number };

/** 판에서 마지막으로 고른 범위 (창이 열려 있으면 그 범위). Shift로 늘릴 때 기준이 된다 */
export type LastPick = { row: number; from: number; to: number } | null;

export type UseBoardSelectionOptions = {
  lastPick: LastPick;
  /** 고르기를 마쳤을 때: 그 줄과 범위 */
  onPick: (row: number, span: HourSpan) => void;
};

/**
 * 예약판 빈 칸 고르기 (ADR 33).
 * - 마우스: 빈 칸에서 눌러 같은 줄로 끌고 놓으면 그 범위. 한 번 누르면 1시간.
 * - Shift+누르기: 마지막으로 고른 범위를 누른 칸까지 늘린다.
 * - 키보드: Shift+←/→로 늘리고 Enter로 연다.
 * - 터치: 끌지 않는다 (한 손가락은 판 스크롤). 누르면 1시간.
 */
export function useBoardSelection({ lastPick, onPick }: UseBoardSelectionOptions) {
  const [picking, setPicking] = useState<Picking | null>(null);
  const dragRef = useRef<Picking | null>(null);
  const isClickHandled = useRef(false);

  function anchorFor(row: number, hour: number, withShift: boolean): number {
    if (!withShift || !lastPick || lastPick.row !== row) return hour;
    // 늘릴 때는 누른 칸에서 먼 쪽 끝을 고정한다
    return hour >= lastPick.from ? lastPick.from : lastPick.to - 1;
  }

  function update(next: Picking | null) {
    dragRef.current = next;
    setPicking(next);
  }

  const finishDrag = useEffectEvent(() => {
    const drag = dragRef.current;
    if (!drag) return;
    isClickHandled.current = true;
    update(null);
    onPick(drag.row, dragRange(drag.anchorHour, drag.currentHour));
  });

  // 판 밖에서 놓아도 끌기를 마친다
  useEffect(() => {
    function handleUp() {
      finishDrag();
    }
    window.addEventListener('pointerup', handleUp);
    return () => window.removeEventListener('pointerup', handleUp);
  }, []);

  function handlePointerDown(event: PointerEvent, row: number, cell: BoardCell) {
    if (event.button !== 0 || event.pointerType === 'touch' || cell.state !== 'free') return;
    // 끄는 동안 글자가 선택되지 않게
    event.preventDefault();
    const anchorHour = anchorFor(row, cell.hour, event.shiftKey);
    update({ row, anchorHour, currentHour: cell.hour });
  }

  function handlePointerEnter(row: number, cell: BoardCell) {
    const drag = dragRef.current;
    if (!drag || drag.row !== row) return;
    update({ ...drag, currentHour: cell.hour });
  }

  /** 칸 누르기. 끌기로 이미 처리했으면 true (칸의 다른 동작을 하지 않는다) */
  function handleClick(event: { shiftKey: boolean }, row: number, cell: BoardCell): boolean {
    if (isClickHandled.current) {
      isClickHandled.current = false;
      return true;
    }
    if (cell.state !== 'free') return false;
    // 터치·보조기기 누르기: 끌기 없이 1시간 (Shift면 늘리기)
    onPick(row, dragRange(anchorFor(row, cell.hour, event.shiftKey), cell.hour));
    return true;
  }

  /**
   * 칸 키보드. Shift+←/→는 고르는 범위를 늘리고 옆 칸 시각을 돌려준다 (초점을 옮기도록).
   * 고르는 중에 Enter면 그 범위로 연다. 처리했으면 true.
   */
  function handleKeyDown(
    event: KeyboardEvent,
    row: number,
    cell: BoardCell,
    nextHour: number | null,
  ): boolean {
    const isExtend = event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
    if (isExtend) {
      if (nextHour === null) return true;
      const current = picking && picking.row === row ? picking : null;
      if (!current && cell.state !== 'free') return false;
      update({ row, anchorHour: current?.anchorHour ?? cell.hour, currentHour: nextHour });
      return false;
    }
    if (event.key === 'Enter' && picking && picking.row === row) {
      update(null);
      onPick(row, dragRange(picking.anchorHour, picking.currentHour));
      return true;
    }
    if (event.key.startsWith('Arrow') || event.key === 'Escape') update(null);
    return false;
  }

  const pickingSpan = picking
    ? { row: picking.row, ...dragRange(picking.anchorHour, picking.currentHour) }
    : null;

  return { pickingSpan, handlePointerDown, handlePointerEnter, handleClick, handleKeyDown };
}
