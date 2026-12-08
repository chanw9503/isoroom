import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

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
 * 아트홀 문의 목록 (시안 R6·L11). 한 줄이 링크 하나라 읽기 프로그램에서 한 번에 읽힌다.
 * 이름 옆에 이용까지 남은 날(접수만), 아래로 일시 · 목적 · 접수 시각, 오른쪽에 ›.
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
                'flex items-center gap-3 px-5 py-4 lg:rounded-xl lg:px-4 lg:py-3.5',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink',
                // 고른 줄은 바탕에 더해 왼쪽 막대로도 (마우스를 올린 줄과 구분)
                'hover:bg-surface aria-[current=page]:bg-surface aria-[current=page]:shadow-[inset_3px_0_0_var(--color-ink)]',
              )}
            >
              {/* 블록 사이 {' '}: 읽기 이름이 붙어 읽히지 않게 */}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-2">
                  <span className="min-w-0 text-section font-bold break-words">
                    {inquiry.customerName ?? '이름 없음 (개인정보 지움)'}
                  </span>
                  {status === 'open' && (
                    <>
                      {' '}
                      <span className="shrink-0 rounded-sm bg-rule px-1.5 py-0.5 text-caption font-semibold text-ink-sub">
                        {untilDateLabel(clock, inquiry.desiredDate)}
                        <span className="sr-only"> 이용</span>
                      </span>
                    </>
                  )}
                </span>{' '}
                <span className="mt-0.5 text-body font-semibold">
                  {dateLabel(inquiry.desiredDate)}{' '}
                  {hourRangeLabel(inquiry.desiredStartHour, inquiry.desiredEndHour)} · {hours}시간
                </span>{' '}
                <span className="text-sub text-ink-sub">
                  {inquiry.purpose} · {inquiry.headcount}명
                </span>{' '}
                <span className="text-small text-ink-muted">
                  {inquiryAgeLabel(clock, inquiry.createdAt)} 접수
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
