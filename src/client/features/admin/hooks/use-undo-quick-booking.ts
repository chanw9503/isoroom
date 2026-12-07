import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { ApiError, type ClientErrorCode } from '@client/api/api-client';

import { adminQueries } from '../api/admin-queries';
import { cancelBooking } from '../api/admin-mutations';

/** 되돌리기 전에 상태가 바뀌었으면(입금 확인, 다른 취소) 직접 안내한다 */
const HANDLED_CODES: ClientErrorCode[] = ['INVALID_STATE'];

/**
 * 빠른 입력 되돌리기 (ADR 33): 방금 넣은 예약을 사장님 취소로 바꾼다. 기록은 남는다.
 * 화면에 먼저 반영하지 않고 서버 결과를 받은 뒤 판을 새로 받는다 (data-fetching.md).
 */
export function useUndoQuickBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => cancelBooking(bookingId),
    meta: { handledCodes: HANDLED_CODES },
    onSuccess: () => {
      toast.success('되돌렸어요');
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'INVALID_STATE') {
        toast.error('이미 바뀌어서 되돌리지 못했어요');
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueries.bookings() });
    },
  });
}
