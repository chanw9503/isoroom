import { Link } from '@tanstack/react-router';

import type { InquiryStatus } from '@shared/constants/booking-status';
import type { AdminInquiry } from '@shared/schemas/admin';
import type { Clock } from '@shared/time/kst';

import { cn } from '@client/shared/lib/cn';
import { dateLabel } from '@client/shared/lib/kst-format';

import { inquiryAgeLabel, untilDateLabel } from '../utils/inquiry';
import { hourRangeLabel } from '../utils/quick';

export type InquiryListProps = {
  inquiries: readonly AdminInquiry[];
  status: InquiryStatus;
  selectedId: string | undefined;
  clock: Clock;
};

/**
 * 아트홀 문의 목록 (시안 4-11·4-15). 한 줄이 링크 하나라 읽기 프로그램에서 한 번에 읽힌다.
 * 고른 문의는 주소(`?selected=`)에 남고, PC에서는 `aria-current`로 표시한다.
 */
export function InquiryList({ inquiries, status, selectedId, clock }: InquiryListProps) {
  return (
    <ul aria-label="아트홀 문의 목록" className="flex flex-col lg:gap-1 lg:px-2">
      {inquiries.map((inquiry) => {
        const isSelected = inquiry.id === selectedId;
        const hours = inquiry.desiredEndHour - inquiry.desiredStartHour;
        return (
          <li key={inquiry.id} className="border-b border-rule lg:border-0">
            <Link
              to="/admin/inquiries"
              search={{ status, selected: inquiry.id }}
              aria-current={isSelected ? 'page' : undefined}
              className={cn(
                'grid grid-cols-[1fr_auto] gap-x-3 px-5 py-4 lg:rounded-xl lg:px-4 lg:py-3.5',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink',
                'hover:bg-surface aria-[current=page]:bg-surface',
              )}
            >
              <span className="col-start-1 row-start-1 text-section font-bold">
                {inquiry.customerName ?? '이름 없음 (개인정보 지움)'}
              </span>
              <span className="col-span-2 mt-1 text-body font-semibold">
                {dateLabel(inquiry.desiredDate)}{' '}
                {hourRangeLabel(inquiry.desiredStartHour, inquiry.desiredEndHour)} · {hours}시간
              </span>
              <span className="col-span-2 text-sub text-ink-sub">
                {inquiry.purpose} · {inquiry.headcount}명
              </span>
              {status === 'open' && (
                <span className="col-span-2 mt-1 text-sub font-semibold text-status-held-ink">
                  {untilDateLabel(clock, inquiry.desiredDate)} 이용
                </span>
              )}
              {/* 접수 시각은 오른쪽 위에 보이지만, 읽을 때는 문의 내용 다음에 읽는다 */}
              <span className="col-start-2 row-start-1 text-small text-ink-muted">
                {inquiryAgeLabel(clock, inquiry.createdAt)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
