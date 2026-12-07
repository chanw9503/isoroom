import { Mail, Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import type { AdminInquiry, ApprovedInquiry } from '@shared/schemas/admin';

import { buttonVariants } from '@client/shared/ui/button';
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
const STATUS_CLASS: Record<AdminInquiry['status'], string> = {
  open: 'bg-status-held-bg text-status-held-ink',
  approved: 'bg-surface text-status-open-ink',
  rejected: 'bg-status-busy-bg text-status-busy-ink',
};

const STATUS_LABEL: Record<AdminInquiry['status'], string> = {
  open: '문의 접수',
  approved: '승인함',
  rejected: '거절함',
};

/**
 * 아트홀 문의 하나 (InquiryReview, 시안 4-6·4-15): 문의 내용, 그리고 접수면 승인 폼, 결정했으면 결과.
 * PC는 넓으면 문의 내용과 승인 폼을 나란히 둔다.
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

  return (
    <section
      aria-label="아트홀 문의 상세"
      className="flex min-w-0 flex-1 flex-col min-[1400px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid lg:grid-cols-[minmax(0,1fr)] lg:content-start lg:gap-x-10 lg:gap-y-6 lg:px-8 lg:py-6"
    >
      <div className="flex flex-col">
        <header className="flex items-start gap-1 px-5 pt-4 pb-3 lg:px-0 lg:pt-0">
          {leading}
          <div className="min-w-0 flex-1">
            <h2 className="text-page-title font-bold">{name}</h2>
            <p className="text-small text-ink-muted">
              아트홀 문의 · {inquiryAgeLabel(clock, inquiry.createdAt)} 접수
            </p>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-small font-semibold',
              STATUS_CLASS[inquiry.status],
            )}
          >
            <Mail aria-hidden className="size-4" />
            {STATUS_LABEL[inquiry.status]}
          </span>
        </header>

        <dl className="mx-5 flex flex-col gap-2 rounded-2xl bg-surface px-4 py-4 text-sub lg:mx-0">
          <Fact label="희망">
            {dateLabel(inquiry.desiredDate)}{' '}
            {hourRangeLabel(inquiry.desiredStartHour, inquiry.desiredEndHour)}
          </Fact>
          <Fact label="목적">{inquiry.purpose}</Fact>
          <Fact label="인원">
            {inquiry.headcount}명{inquiry.equipmentNote && ` · ${inquiry.equipmentNote}`}
          </Fact>
          {inquiry.phone && (
            <Fact label="연락처">
              <span className="flex items-center">
                {phoneLabel(inquiry.phone)}
                <a
                  href={`tel:${inquiry.phone}`}
                  aria-label={`${name} 님에게 전화`}
                  className={buttonVariants({
                    variant: 'outline',
                    size: 'icon',
                    className: 'ml-auto',
                  })}
                >
                  <Phone aria-hidden className="size-4.5" />
                </a>
              </span>
            </Fact>
          )}
        </dl>
      </div>

      {inquiry.status === 'open' && (
        <>
          <InquiryApproveForm
            inquiry={inquiry}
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
        <dl className="mx-5 mt-4 flex flex-col gap-2 text-sub lg:mx-0 lg:mt-0">
          <Fact label="승인한 예약">
            {dateLabel(inquiry.booking.date)}{' '}
            {hourRangeLabel(inquiry.booking.startHour, inquiry.booking.endHour)} ·{' '}
            {formatWon(inquiry.booking.amount)}
          </Fact>
          <Fact label="예약번호">#{inquiry.booking.code}</Fact>
        </dl>
      )}
      {inquiry.status === 'rejected' && (
        <dl className="mx-5 mt-4 flex flex-col gap-2 text-sub lg:mx-0 lg:mt-0">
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
