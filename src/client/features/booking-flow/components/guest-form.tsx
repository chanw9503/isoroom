import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';

import type { Me } from '@shared/schemas/me';
import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { Button } from '@client/shared/ui/button';
import { RETENTION_PERIOD } from '@client/shared/lib/business-info';
import { formatWon } from '@client/shared/lib/money';

import { useAgreements } from '@client/shared/hooks/use-agreements';
import { useBookingRequest } from '../hooks/use-booking-request';
import { useBookingFlowStore, type GuestDraft } from '../stores/booking-flow-store';
import type { HourRange } from '../types';
import {
  GUEST_FIELD_MESSAGES,
  guestSchema,
  isGuestField,
  type GuestFields,
} from '../utils/guest-schema';
import { RequiredAgreements } from '@client/shared/components/required-agreements';
import { GuestField } from '@client/shared/components/guest-field';
import { ChosenTime } from './chosen-time';
import { HeadcountStepper } from './headcount-stepper';
import { RequestError } from './request-error';

const BOOKING_AGREEMENTS = ['age', 'privacy', 'refund'] as const;

export type GuestFormProps = {
  room: RoomSummary;
  date: KstDate;
  range: HourRange;
  /** 화면 맨 위 제목 단계. 폰은 h1, PC 패널은 h2 */
  headingLevel: 'h1' | 'h2';
  /** 로그인한 손님. 입력이 비어 있으면 지난 예약 값(없으면 계정 이메일)으로 채운다 */
  me: Me;
  /** 고른 시간 아래에 둘 "○○ 으로 예약해요 · 로그아웃" */
  account: ReactNode;
};

function isEmptyDraft(draft: GuestDraft) {
  return !draft.name && !draft.phone && !draft.email;
}

/** 저장된 입력이 먼저, 없으면 지난 예약, 그것도 없으면 계정 이메일 (ADR 38) */
function initialGuest(draft: GuestDraft, me: Me): GuestDraft {
  if (!isEmptyDraft(draft)) return draft;
  return { ...draft, ...(me.lastGuest ?? { email: me.email }) };
}

/** 예약자 정보 (시안 S1): 고른 시간 요약 → 이름·연락처·이메일·인원 → 금액과 신청 버튼 */
export function GuestForm({
  room,
  date,
  range,
  headingLevel: Heading,
  me,
  account,
}: GuestFormProps) {
  const saveDraft = useBookingFlowStore((state) => state.saveDraft);
  const request = useBookingRequest({ room, date, range });
  // 처음 한 번만 읽는다 (입력마다 저장하므로 구독하면 글자마다 폼 전체가 다시 그려진다)
  const [{ initial, isPrefilled }] = useState(() => {
    const { draft } = useBookingFlowStore.getState();
    // isPrefilled: 지난 예약 값으로 채웠는지 (안내 한 줄)
    return {
      initial: initialGuest(draft, me),
      isPrefilled: isEmptyDraft(draft) && me.lastGuest !== null,
    };
  });
  const form = useForm<GuestFields>({
    resolver: zodResolver(guestSchema),
    defaultValues: {
      ...initial,
      headcount: Math.min(Math.max(initial.headcount, 1), room.capacity),
    },
  });
  const { errors } = form.formState;
  const agreements = useAgreements(BOOKING_AGREEMENTS);

  // 시간을 다시 고르러 갔다 와도 입력이 남도록 이 탭의 메모리에 둔다
  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ values }) => saveDraft(values),
      }),
    [form, saveDraft],
  );

  async function send(values: GuestFields) {
    const failure = await request.submit(values);
    for (const [field] of Object.entries(failure?.fields ?? {})) {
      if (isGuestField(field)) form.setError(field, { message: GUEST_FIELD_MESSAGES[field] });
    }
  }

  // 입력칸 검사와 동의 확인을 함께 한다. 둘 다 통과해야 보낸다
  const submit = form.handleSubmit(agreements.guard(send), agreements.showError);

  // 다시 시도: 지금 입력 그대로 다시 보낸다. 내용이 같으면 같은 중복 방지 키가 쓰인다
  const handleRetry = () => void submit();

  const hasFieldErrors = Object.keys(request.error?.fields ?? {}).some(isGuestField);
  const hours = range.to - range.from;
  const amount = formatWon(room.hourlyRate * hours);
  const messageOf = (field: keyof GuestFields) =>
    errors[field] ? GUEST_FIELD_MESSAGES[field] : undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-1 flex-col gap-6"
    >
      <Heading className="text-page-title font-bold">누구 이름으로 예약할까요?</Heading>

      <div className="flex flex-col gap-3">
        <ChosenTime room={room} date={date} range={range} kind="booking" />
        {account}
        {isPrefilled && (
          <p className="text-caption text-ink-muted">지난 예약에서 채웠어요. 바꿔도 돼요.</p>
        )}
      </div>

      <div className="flex flex-col gap-5">
        <GuestField
          id="guest-name"
          label="입금자명"
          hint="입금할 때 쓰는 이름이에요"
          autoComplete="name"
          error={messageOf('name')}
          {...form.register('name')}
        />
        <GuestField
          id="guest-phone"
          label="연락처"
          hint="휴대폰 번호를 끝까지 적어 주세요"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={messageOf('phone')}
          {...form.register('phone')}
        />
        <GuestField
          id="guest-email"
          label="이메일"
          type="email"
          inputMode="email"
          autoComplete="email"
          error={messageOf('email')}
          {...form.register('email')}
        />
        <Controller
          control={form.control}
          name="headcount"
          render={({ field }) => (
            <HeadcountStepper value={field.value} max={room.capacity} onChange={field.onChange} />
          )}
        />
      </div>

      <RequiredAgreements
        agreements={agreements}
        action="예약"
        privacySummary={
          <>
            <p>받는 것: 입금자명, 연락처, 이메일, 인원</p>
            <p>쓰는 곳: 예약 확인, 입금 안내, 출입 안내</p>
            <p>보관: 이용일로부터 {RETENTION_PERIOD} 뒤 지워요</p>
          </>
        }
      />

      {/* 보이지 않는 봇 검사. 의심스러울 때만 여기에 확인 상자가 뜬다 */}
      <div ref={request.turnstileRef} />

      <div className="mt-auto flex flex-col gap-3">
        {request.error && !hasFieldErrors && (
          <RequestError error={request.error} roomId={room.id} date={date} onRetry={handleRetry} />
        )}
        <div className="sticky bottom-0 -mx-5 flex flex-col gap-3 border-t border-rule bg-card px-5 pt-3.5 pb-[calc(16px+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:px-0 lg:pb-0">
          <div className="flex items-baseline justify-between">
            <span className="text-small text-ink-sub">입금할 금액</span>
            <span className="text-figure font-bold">{amount}</span>
          </div>
          <Button type="submit" size="cta" disabled={request.isSubmitting}>
            {request.isSubmitting ? '신청하는 중' : '예약 신청하기'}
          </Button>
        </div>
      </div>
    </form>
  );
}
