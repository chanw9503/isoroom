import { hourLabel } from '@client/shared/lib/kst-format';

import { BLOCKED_NOTE } from '../constants';
import type { RoomStatus } from '../types';

/** 고른 방의 예약 버튼: 화면 글자, 짧은 글자(목록 버튼), 시간 고르기에 넘길 시작 시간 */
export type BookingAction = {
  label: string;
  short: string;
  from: number | undefined;
};

/**
 * 고른 시간의 방 상태로 예약 버튼을 정한다 (폰 예약 바, 사진 목록). 화면 표시용.
 * 이어서 빈 시간(`run`)을 모르면 빈 방이라도 바로 예약하지 않고 다른 시간을 고르게 한다.
 */
export function bookingAction(
  status: RoomStatus,
  run: { from: number; to: number } | null,
  hour: number,
): BookingAction {
  if (status === 'inquiry') {
    return { label: '대관 문의하기', short: '문의하기', from: hour };
  }
  if (run) {
    return { label: `${hourLabel(hour)}부터 예약하기`, short: '예약', from: hour };
  }
  return { label: '다른 시간 고르기', short: '다른 시간', from: undefined };
}

/** 고른 시간의 방 상태 한 줄 (폰 예약 바, PC 미리보기 카드): 이어서 빈 시간 또는 막힌 이유 */
export function roomNote(status: RoomStatus, run: { from: number; to: number } | null): string {
  if (run) return `${hourLabel(run.from)}~${hourLabel(run.to)} 비어 있어요`;
  return status === 'free' ? '이 시간은 예약할 수 없어요' : BLOCKED_NOTE[status];
}
