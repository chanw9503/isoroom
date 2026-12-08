import { Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import type { AdminInquiry, ApprovedInquiry } from '@shared/schemas/admin';

import { useClock } from '@client/shared/hooks/use-clock';
import { cn } from '@client/shared/lib/cn';
import { dateLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { phoneLabel } from '../utils/format';
import { inquiryAgeLabel } from '../utils/inquiry';
import { hourRangeLabel } from '../utils/quick';
import { InquiryApproveForm } from './inquiry-approve-form';
import { InquiryRejectDialog } from './inquiry-reject-dialog';

export type InquiryReviewProps = {
  inquiry: AdminInquiry;
  hourlyRate: number;
  /** 위 왼쪽 자리 (폰: 목록으로) */
  leading?: ReactNode;
  onApproved: (result: ApprovedInquiry) => void;
  onRejected: () => void;
};

/** 상태 표시는 눌리는 버튼처럼 보이지 않게 테두리 없는 알약으로 */
const STATUS_CLASS: Record<Exclude<AdminInquiry['status'], 'open'>, string> = {
  approved: 'bg-surface text-status-open-ink',
  rejected: 'bg-status-busy-bg text-status-busy-ink',
};

const STATUS_LABEL: Record<Exclude<AdminInquiry['status'], 'open'>, string> = {
  approved: '승인함',
  rejected: '거절함',
};

/**
 * 아트홀 문의 하나 (InquiryReview, 시안 L7·L11): 누가 언제 보냈는지, 문의 내용, 그리고 접수면 승인 폼, 결정했으면 결과.
 * 폰·PC 모두 한 줄로 쌓는다. 접수 중인 문의는 승인 폼이 맨 위에 승인할 내용을 먼저 보여 준다.
 */
export function InquiryReview({
  inquiry,
  hourlyRate,
  leading,
  onApproved,
  onRejected,
}: InquiryReviewProps) {
  const clock = useClock();
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const name = inquiry.customerName ?? '이름 없음 (개인정보 지움)';

  const about = (
    <section
      aria-label="문의"
      className="border-t-8 border-surface px-5 pt-3 pb-4 lg:rounded-2xl lg:border-0 lg:bg-surface lg:pt-4"
    >
      <p className="text-small text-ink-muted lg:sr-only">문의</p>
      <p className="mt-1 text-sub lg:mt-0">
        {inquiry.purpose} · {inquiry.headcount}명
        {inquiry.equipmentNote && ` · ${inquiry.equipmentNote}`}
      </p>
      <p className="mt-1 text-small text-ink-muted">
        희망 {dateLabel(inquiry.desiredDate)}{' '}
        {hourRangeLabel(inquiry.desiredStartHour, inquiry.desiredEndHour)}
        {inquiry.phone && (
          <>
            {' · '}
            <span className="whitespace-nowrap">{phoneLabel(inquiry.phone)}</span>
          </>
        )}
      </p>
    </section>
  );

  return (
    <section
      aria-label="아트홀 문의 상세"
      className="flex min-w-0 flex-1 flex-col lg:max-w-2xl lg:px-8 lg:py-6"
    >
      <header className="flex items-start gap-1 px-5 pt-4 pb-3 lg:px-0 lg:pt-0">
        {leading}
        <div className="min-w-0 flex-1">
          <h2 className="text-page-title font-bold">{name}</h2>
          <p className="text-small text-ink-muted">
            아트홀 문의 · {inquiryAgeLabel(clock, inquiry.createdAt)} 접수
          </p>
        </div>
        {inquiry.status !== 'open' && (
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2.5 py-1 text-small font-semibold',
              STATUS_CLASS[inquiry.status],
            )}
          >
            {STATUS_LABEL[inquiry.status]}
          </span>
        )}
        {inquiry.phone && (
          <a
            href={`tel:${inquiry.phone}`}
            aria-label={`${name} 님에게 전화`}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Phone aria-hidden className="size-4.5" />
          </a>
        )}
      </header>

      {inquiry.status !== 'open' && about}
      {inquiry.status === 'open' && (
        <>
          <InquiryApproveForm
            inquiry={inquiry}
            about={about}
            hourlyRate={hourlyRate}
            onApproved={onApproved}
            onReject={() => setIsRejectOpen(true)}
          />
          <InquiryRejectDialog
            inquiry={inquiry}
            isOpen={isRejectOpen}
            onClose={() => setIsRejectOpen(false)}
            onRejected={() => {
              setIsRejectOpen(false);
              onRejected();
            }}
          />
        </>
      )}
      {inquiry.status === 'approved' && inquiry.booking && (
        <dl className="mx-5 mt-4 flex flex-col gap-2 text-sub lg:mx-0">
          <Fact label="승인한 예약">
            {dateLabel(inquiry.booking.date)}{' '}
            {hourRangeLabel(inquiry.booking.startHour, inquiry.booking.endHour)} ·{' '}
            {formatWon(inquiry.booking.amount)}
          </Fact>
          <Fact label="예약번호">#{inquiry.booking.code}</Fact>
        </dl>
      )}
      {inquiry.status === 'rejected' && (
        <dl className="mx-5 mt-4 flex flex-col gap-2 text-sub lg:mx-0">
          <Fact label="거절 이유">{inquiry.rejectReason ?? '이유 없음'}</Fact>
        </dl>
      )}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5 has-[a]:items-center">
      <dt className="shrink-0 font-bold">{label}</dt>
      <dd className="flex-1">{children}</dd>
    </div>
  );
}
