import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import type { Me } from '@shared/schemas/me';
import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { Button } from '@client/shared/ui/button';
import { RETENTION_PERIOD } from '@client/shared/lib/business-info';

import { useAgreements } from '@client/shared/hooks/use-agreements';
import type { useInquiryRequest } from '../hooks/use-inquiry-request';
import { useBookingFlowStore } from '../stores/booking-flow-store';
import type { HourRange } from '../types';
import {
  INQUIRY_FIELD_MESSAGES,
  inquirySchemaFor,
  isInquiryField,
  type InquiryFields,
} from '../utils/inquiry-schema';
import { RequiredAgreements } from '@client/shared/components/required-agreements';
import { GuestField } from '@client/shared/components/guest-field';
import { ChosenTime } from './chosen-time';
import { GuestTextArea } from './guest-text-area';
import { RequestError } from './request-error';

export type InquiryFormProps = {
  room: RoomSummary;
  date: KstDate;
  range: HourRange;
  request: ReturnType<typeof useInquiryRequest>;
  headingLevel: 'h1' | 'h2';
  /** 로그인한 손님. 이름·연락처·이메일을 지난 예약 값(없으면 계정 이메일)으로 채운다 */
  me: Me;
  /** 고른 시간 아래에 둘 "○○ 으로 문의해요 · 로그아웃" */
  account: ReactNode;
};

const EMPTY: InquiryFields = {
  purpose: '',
  headcount: '',
  equipmentNote: '',
  name: '',
  phone: '',
  email: '',
};

/** 문의는 아직 돈이 오가지 않아 환불 규정 확인은 받지 않는다 */
const INQUIRY_AGREEMENTS = ['age', 'privacy'] as const;

/** 아트홀 문의 (시안 3-1): 고른 시간 요약 → 목적·인원·장비 → 이름·연락처·이메일 → 보내기 */
export function InquiryForm({
  room,
  date,
  range,
  request,
  headingLevel: Heading,
  me,
  account,
}: InquiryFormProps) {
  const saveInquiryDraft = useBookingFlowStore((state) => state.saveInquiryDraft);
  // 처음 한 번만 읽는다 (입력마다 저장하므로 구독하면 글자마다 폼 전체가 다시 그려진다)
  // 적던 입력이 먼저 (로그인이 풀려 다시 로그인한 경우), 없으면 지난 예약 값
  const [initial] = useState(
    () =>
      useBookingFlowStore.getState().inquiryDraft ?? {
        ...EMPTY,
        ...(me.lastGuest ?? { email: me.email }),
      },
  );
  const form = useForm<InquiryFields>({
    resolver: zodResolver(inquirySchemaFor(room.capacity)),
    defaultValues: initial,
  });

  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ values }) => saveInquiryDraft(values),
      }),
    [form, saveInquiryDraft],
  );
  const { errors } = form.formState;
  const agreements = useAgreements(INQUIRY_AGREEMENTS);

  async function send(values: InquiryFields) {
    const failure = await request.submit(values);
    for (const [field] of Object.entries(failure?.fields ?? {})) {
      if (isInquiryField(field)) form.setError(field, { message: INQUIRY_FIELD_MESSAGES[field] });
    }
  }

  // 입력칸 검사와 동의 확인을 함께 한다. 둘 다 통과해야 보낸다
  const submit = form.handleSubmit(agreements.guard(send), agreements.showError);

  const handleRetry = () => void submit();
  const hasFieldErrors = Object.keys(request.error?.fields ?? {}).some(isInquiryField);
  const messageOf = (field: keyof InquiryFields) =>
    errors[field] ? INQUIRY_FIELD_MESSAGES[field] : undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-1 flex-col gap-6"
    >
      <Heading className="text-page-title font-bold">어떤 자리로 쓰실 건가요?</Heading>

      <div className="flex flex-col gap-3">
        <ChosenTime room={room} date={date} range={range} kind="inquiry" />
        {account}
      </div>

      <div className="flex flex-col gap-5">
        <GuestTextArea
          id="inquiry-purpose"
          label="이용 목적"
          placeholder="예: 피아노 독주회 리허설"
          error={messageOf('purpose')}
          {...form.register('purpose')}
        />
        <GuestField
          id="inquiry-headcount"
          label="인원"
          hint={`최대 ${room.capacity}명`}
          inputMode="numeric"
          error={messageOf('headcount')}
          {...form.register('headcount')}
        />
        <GuestTextArea
          id="inquiry-equipment"
          label="필요한 장비"
          isOptional
          placeholder="예: 보면대 4개, 마이크 1개"
          error={messageOf('equipmentNote')}
          {...form.register('equipmentNote')}
        />
        <hr className="m-0 border-rule" />
        <GuestField
          id="inquiry-name"
          label="이름"
          autoComplete="name"
          error={messageOf('name')}
          {...form.register('name')}
        />
        <GuestField
          id="inquiry-phone"
          label="연락처"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={messageOf('phone')}
          {...form.register('phone')}
        />
        <GuestField
          id="inquiry-email"
          label="이메일"
          type="email"
          inputMode="email"
          autoComplete="email"
          error={messageOf('email')}
          {...form.register('email')}
        />
      </div>

      <p className="text-small text-ink-sub">
        문의만으로는 시간이 잡히지 않아요. 사장님이 확인하고 메일로 연락드려요.
      </p>

      <RequiredAgreements
        agreements={agreements}
        action="문의"
        privacySummary={
          <>
            <p>받는 것: 이용 목적, 인원, 필요한 장비, 이름, 연락처, 이메일</p>
            <p>쓰는 곳: 대관 가능 여부 안내와 예약 진행</p>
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
        <div className="sticky bottom-0 -mx-5 border-t border-rule bg-card px-5 pt-3.5 pb-[calc(16px+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:px-0 lg:pb-0">
          <Button type="submit" size="cta" disabled={request.isSubmitting}>
            {request.isSubmitting ? '보내는 중' : '문의 보내기'}
          </Button>
        </div>
      </div>
    </form>
  );
}
