import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ApproveInquiryBody } from '@shared/schemas/admin';

import type { ClientErrorCode } from '@client/api/api-client';

import { adminQueries } from '../api/admin-queries';
import { approveInquiry, rejectInquiry } from '../api/admin-mutations';

/** 승인 폼이 직접 안내하는 코드: 방금 찬 시간, 시작 1시간 전, 같은 손님의 입금 대기, 이미 처리된 문의 */
export const APPROVE_HANDLED = [
  'SLOT_TAKEN',
  'BOOKING_CLOSED',
  'PENDING_LIMIT',
  'INVALID_STATE',
] as const satisfies readonly ClientErrorCode[];
const REJECT_HANDLED: ClientErrorCode[] = ['INVALID_STATE'];

/**
 * 아트홀 문의 승인·거절. 화면에 먼저 반영하지 않고(data-fetching.md) 서버 결과를 받은 뒤
 * 문의와 예약을 모두 새로 받는다 (성공이든 실패든 목록과 시간표가 바뀌었을 수 있다).
 */
export function useApproveInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApproveInquiryBody }) =>
      approveInquiry(id, body),
    meta: { handledCodes: [...APPROVE_HANDLED] },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueries.inquiries() });
      void queryClient.invalidateQueries({ queryKey: adminQueries.bookings() });
    },
  });
}

export function useRejectInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectInquiry(id, reason),
    meta: { handledCodes: REJECT_HANDLED },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueries.inquiries() });
    },
  });
}
