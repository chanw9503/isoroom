import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';

import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { ApiError, type ClientErrorCode } from '@client/api/api-client';
import { availabilityQueries } from '@client/api/queries/availability-queries';
import { meQueries } from '@client/api/queries/me-queries';
import { useTurnstile } from '@client/shared/hooks/use-turnstile';
import { saveRecentBooking } from '@client/shared/lib/recent-bookings';

import { createBooking } from '../api/booking-mutations';
import { useBookingFlowStore } from '../stores/booking-flow-store';
import type { HourRange } from '../types';
import type { GuestFields } from '../utils/guest-schema';
import { useIdempotencyKey } from './use-idempotency-key';

/** 이 화면이 직접 보여 주는 실패. 나머지 코드는 중앙 토스트가 알린다. */
const HANDLED_CODES: ClientErrorCode[] = [
  'VALIDATION',
  'BOT_CHECK_FAILED',
  'SLOT_TAKEN',
  'PENDING_LIMIT',
  'BOOKING_CLOSED',
  'IDEMPOTENCY_MISMATCH',
  'RATE_LIMITED',
  'INTERNAL',
  'NETWORK',
  'UNAUTHENTICATED',
];

type Target = { room: RoomSummary; date: KstDate; range: HourRange };

/**
 * 예약 신청: 봇 검사 → 신청 → 결과 처리.
 * 성공하면 내 예약 확인으로 가고(뒤로 가기로 폼에 돌아오지 않게), 자리를 뺏기면 시간 고르기로 돌아간다.
 * 로그인이 풀렸으면(401) 로그인으로 돌아간다.
 * 그 밖의 실패는 error로 돌려주고, 같은 내용으로 다시 보내면 같은 중복 방지 키를 쓴다.
 */
export function useBookingRequest({ room, date, range }: Target) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const keyFor = useIdempotencyKey();
  const { containerRef, getToken } = useTurnstile();
  const markTaken = useBookingFlowStore((state) => state.markTaken);
  const inFlight = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const mutation = useMutation({
    mutationFn: ({ body, key }: { body: Parameters<typeof createBooking>[0]; key: string }) =>
      createBooking(body, key),
    meta: { handledCodes: HANDLED_CODES },
  });

  async function submit(guest: GuestFields): Promise<ApiError | null> {
    if (inFlight.current) return null;
    inFlight.current = true;
    setIsSubmitting(true);
    setError(null);
    const hours = Array.from({ length: range.to - range.from }, (_, i) => range.from + i);
    const content = { roomId: room.id, date, hours, ...guest };
    const key = keyFor(content);
    try {
      const turnstileToken = await getToken().catch(() => {
        throw new ApiError({ code: 'BOT_CHECK_FAILED', status: 0, requestId: null });
      });
      const { booking, token } = await mutation.mutateAsync({
        body: { ...content, turnstileToken },
        key,
      });
      saveRecentBooking({
        code: booking.code,
        token,
        roomName: room.name,
        date: booking.date,
        startHour: booking.startHour,
        endHour: booking.endHour,
      });
      void queryClient.invalidateQueries({ queryKey: availabilityQueries.all() });
      void navigate({
        to: '/b/$code',
        params: { code: booking.code },
        hash: `t=${token}`,
        replace: true,
      });
      return null;
    } catch (caught) {
      const failure =
        caught instanceof ApiError
          ? caught
          : new ApiError({ code: 'INTERNAL', status: 0, requestId: null });
      if (failure.code === 'SLOT_TAKEN') {
        markTaken({ roomId: room.id, date, ...range });
        void queryClient.invalidateQueries({ queryKey: availabilityQueries.all() });
        void navigate({ to: '/rooms/$roomId/time', params: { roomId: room.id }, search: { date } });
        return failure;
      }
      if (failure.code === 'UNAUTHENTICATED') {
        // 로그인이 풀림: 같은 자리가 로그인으로 바뀐다. 입력은 draft에 남아 있다
        queryClient.setQueryData(meQueries.detail().queryKey, null);
        return failure;
      }
      setError(failure);
      return failure;
    } finally {
      inFlight.current = false;
      setIsSubmitting(false);
    }
  }

  return { submit, isSubmitting, error, turnstileRef: containerRef };
}
