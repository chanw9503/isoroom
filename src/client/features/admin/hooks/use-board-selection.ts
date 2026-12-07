import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import type { HourRange } from '@client/shared/lib/hour-range';

import { dragRange, type BoardCell } from '../utils/board';

/** 고르는 중인 범위: 몇 번째 줄(방)에서, 누른 칸(anchor)부터 지금 칸까지 */
type Picking = { row: number; anchorHour: number; currentHour: number };

/** 판에서 마지막으로 고른 범위 (창이 열려 있으면 그 범위). Shift로 늘릴 때 기준이 된다 */
export type LastPick = { row: number; from: number; to: number } | null;

export type UseBoardSelectionOptions = {
  lastPick: LastPick;
  /** 고르기를 마쳤을 때: 그 줄과 범위 */
  onPick: (row: number, span: HourRange) => void;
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
  /** 마우스 끌기를 놓으며 이미 열었다. 뒤따르는 칸 click 한 번은 무시한다 */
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

  const cancelDrag = useEffectEvent(() => {
    if (dragRef.current) update(null);
  });

  // 판 밖에서 놓아도 끌기를 마치고, 놓친 끌기(창 전환, 시스템 몸짓)는 버린다
  useEffect(() => {
    function handleUp() {
      finishDrag();
    }
    function handleCancel() {
      cancelDrag();
    }
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
    window.addEventListener('blur', handleCancel);
    return () => {
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      window.removeEventListener('blur', handleCancel);
    };
  }, []);

  function handlePointerDown(event: PointerEvent, row: number, cell: BoardCell) {
    // 새로 누를 때마다 지난 끌기 표시를 지운다 (끈 뒤 click이 칸이 아닌 줄에 떨어진 경우)
    isClickHandled.current = false;
    if (event.button !== 0 || event.pointerType === 'touch' || cell.state !== 'free') return;
    // 끄는 동안 글자가 선택되지 않게
    event.preventDefault();
    update({ row, anchorHour: anchorFor(row, cell.hour, event.shiftKey), currentHour: cell.hour });
  }

  function handlePointerEnter(event: PointerEvent, row: number, cell: BoardCell) {
    const drag = dragRef.current;
    if (!drag || drag.row !== row) return;
    // 버튼을 놓친 채 지나가는 마우스는 끌기가 아니다
    if ((event.buttons & 1) === 0) {
      update(null);
      return;
    }
    if (drag.currentHour !== cell.hour) update({ ...drag, currentHour: cell.hour });
  }

  /** 빈 칸 하나 고르기 (터치·키보드·보조기기). Shift면 마지막 범위를 늘린다 */
  function pickCell(row: number, cell: BoardCell, withShift: boolean) {
    update(null);
    onPick(row, dragRange(anchorFor(row, cell.hour, withShift), cell.hour));
  }

  /** 칸 click. 끌기로 이미 열었거나 빈 칸을 골랐으면 true (칸의 다른 동작을 하지 않는다) */
  function handleClick(event: { shiftKey: boolean }, row: number, cell: BoardCell): boolean {
    if (isClickHandled.current) {
      isClickHandled.current = false;
      return true;
    }
    if (cell.state !== 'free') return false;
    pickCell(row, cell, event.shiftKey);
    return true;
  }

  /**
   * 칸 키보드. Shift+←/→는 고르는 범위를 늘린다 (초점 옮기기는 판이 한다).
   * Enter·Space는 고르는 중이면 그 범위, 빈 칸이면 1시간으로 연다. 처리를 끝냈으면 true.
   */
  function handleKeyDown(
    event: KeyboardEvent,
    row: number,
    cell: BoardCell,
    nextHour: number | null,
  ): boolean {
    const isExtend = event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
    if (isExtend) {
      const current = picking && picking.row === row ? picking : null;
      if (nextHour === null || (!current && cell.state !== 'free')) return false;
      update({ row, anchorHour: current?.anchorHour ?? cell.hour, currentHour: nextHour });
      return false;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      if (picking && picking.row === row) {
        update(null);
        onPick(row, dragRange(picking.anchorHour, picking.currentHour));
        return true;
      }
      if (cell.state === 'free') {
        pickCell(row, cell, false);
        return true;
      }
      return false;
    }
    if (event.key.startsWith('Arrow') || event.key === 'Escape') update(null);
    return false;
  }

  const pickingSpan = picking
    ? { row: picking.row, ...dragRange(picking.anchorHour, picking.currentHour) }
    : null;

  return { pickingSpan, handlePointerDown, handlePointerEnter, handleClick, handleKeyDown };
}
