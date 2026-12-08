import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { ApiError, type ClientErrorCode } from '@client/api/api-client';
import { meQueries } from '@client/api/queries/me-queries';
import { useTurnstile } from '@client/shared/hooks/use-turnstile';

import { createInquiry, type CreateInquiryBody } from '../api/inquiry-mutations';
import { useBookingFlowStore } from '../stores/booking-flow-store';
import type { HourRange } from '../types';
import { inquiryBodyOf, type InquiryFields } from '../utils/inquiry-schema';
import { useIdempotencyKey } from './use-idempotency-key';

/** 이 화면이 직접 보여 주는 실패. 나머지 코드는 중앙 토스트가 알린다 */
const HANDLED_CODES: ClientErrorCode[] = [
  'VALIDATION',
  'BOT_CHECK_FAILED',
  'BOOKING_CLOSED',
  'IDEMPOTENCY_MISMATCH',
  'RATE_LIMITED',
  'NOT_FOUND',
  'INTERNAL',
  'NETWORK',
];

type Target = { room: RoomSummary; date: KstDate; range: HourRange };

export type SentInquiry = ReturnType<typeof inquiryBodyOf>;

/**
 * 아트홀 문의: 봇 검사 → 보내기. 성공하면 sent에 보낸 내용을 담는다 (접수 화면).
 * 같은 내용으로 다시 보내면 같은 중복 방지 키를 쓴다.
 */
export function useInquiryRequest({ room, date, range }: Target) {
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const saveInquiryDraft = useBookingFlowStore((state) => state.saveInquiryDraft);
  const { containerRef, getToken } = useTurnstile();
  const inFlight = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [sent, setSent] = useState<SentInquiry | null>(null);

  const mutation = useMutation({
    mutationFn: ({ body, key }: { body: CreateInquiryBody; key: string }) =>
      createInquiry(body, key),
    meta: { handledCodes: HANDLED_CODES },
  });

  async function submit(fields: InquiryFields): Promise<ApiError | null> {
    if (inFlight.current) return null;
    inFlight.current = true;
    setIsSubmitting(true);
    setError(null);
    const hours = Array.from({ length: range.to - range.from }, (_, i) => range.from + i);
    const content = { roomId: room.id, date, hours, ...inquiryBodyOf(fields) };
    const key = keyFor(content);
    try {
      const turnstileToken = await getToken().catch(() => {
        throw new ApiError({ code: 'BOT_CHECK_FAILED', status: 0, requestId: null });
      });
      await mutation.mutateAsync({ body: { ...content, turnstileToken }, key });
      setSent(inquiryBodyOf(fields));
      saveInquiryDraft(null);
      return null;
    } catch (caught) {
      const failure =
        caught instanceof ApiError
          ? caught
          : new ApiError({ code: 'INTERNAL', status: 0, requestId: null });
      if (failure.code === 'UNAUTHENTICATED') {
        // 로그인이 풀림: 같은 자리가 로그인으로 바뀐다 (안내는 중앙 토스트). 입력은 inquiryDraft에 남는다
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

  return { submit, isSubmitting, error, sent, turnstileRef: containerRef };
}
