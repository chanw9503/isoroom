import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import type { AdminBooking } from '@shared/schemas/admin';

import { ApiError, type ClientErrorCode } from '@client/api/api-client';

import { adminQueries } from '../api/admin-queries';
import { cancelBooking, confirmBooking } from '../api/admin-mutations';
import { nameLabel, payerLabel } from '../utils/format';

export type BookingActionKind = 'confirm' | 'cancel';

const SEND = { confirm: confirmBooking, cancel: cancelBooking } as const;
const DONE = { confirm: '확정했어요', cancel: '취소했어요' } as const;

/** 입금 확인이 거절되면 대부분 기한이 지난 것이다 (입금 대기이고 기한 전일 때만 확정된다) */
const LATE_CONFIRM_MESSAGE = '기한이 지나 확정할 수 없어요. 그 시간에 다른 예약이 있을 수 있어요.';
const HANDLED_CODES: ClientErrorCode[] = ['INVALID_STATE'];

/**
 * 입금 확인·예약 취소. 화면에 먼저 반영하지 않고(data-fetching.md) 서버 결과를 받은 뒤 목록을 새로 받는다.
 * 성공이든 실패든 사장님 예약 데이터를 모두 새로 받는다 (상태가 바뀌었을 수 있다).
 */
export function useBookingAction(kind: BookingActionKind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (booking: AdminBooking) => SEND[kind](booking.id),
    meta: { handledCodes: HANDLED_CODES },
    onSuccess: (_result, booking) => {
      const who = kind === 'confirm' ? payerLabel(booking) : nameLabel(booking);
      toast.success(`${who} 님 예약을 ${DONE[kind]}`);
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || error.code !== 'INVALID_STATE') return;
      toast.error(
        kind === 'confirm' ? LATE_CONFIRM_MESSAGE : '예약 상태가 바뀌어 취소할 수 없어요.',
      );
    },
    // 기다리지 않는다: 확인 창이 먼저 닫히고, 목록은 새로 받는 대로 바뀐다
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueries.bookings() });
    },
  });
}
