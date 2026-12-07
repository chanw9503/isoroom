import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { QuickBookingBody } from '@shared/schemas/admin';

import type { ClientErrorCode } from '@client/api/api-client';

import { adminQueries } from '../api/admin-queries';
import { createQuickBooking } from '../api/admin-mutations';

/** 이미 찬 시간: 창이 직접 안내하고 칸을 새로 받는다 */
const HANDLED_CODES: ClientErrorCode[] = ['SLOT_TAKEN'];

/**
 * 빠른 입력 저장. 화면에 먼저 반영하지 않고(data-fetching.md) 서버 결과를 받은 뒤
 * 사장님 예약 데이터를 모두 새로 받는다 (성공이든 실패든 시간표가 바뀌었을 수 있다).
 */
export function useQuickBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: QuickBookingBody) => createQuickBooking(body),
    meta: { handledCodes: HANDLED_CODES },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueries.bookings() });
    },
  });
}
