import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';

import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { buttonVariants } from '@client/shared/ui/button';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';

import type { SentInquiry } from '../hooks/use-inquiry-request';
import type { HourRange } from '../types';

export type InquirySentProps = {
  room: RoomSummary;
  date: KstDate;
  range: HourRange;
  sent: SentInquiry;
  headingLevel: 'h1' | 'h2';
};

/** 문의 접수 (시안 3-2): 보낸 내용 요약과 다음에 일어날 일 */
export function InquirySent({ room, date, range, sent, headingLevel: Heading }: InquirySentProps) {
  const rows: [string, string][] = [
    ['방', room.name],
    ['희망 시간', `${dateLabel(date)} ${hourLabel(range.from)}~${hourLabel(range.to)}`],
    ['인원', `${sent.headcount}명`],
    ['이용 목적', sent.purpose],
    ...(sent.equipmentNote ? ([['필요한 장비', sent.equipmentNote]] as [string, string][]) : []),
  ];
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col gap-2.5 pt-6">
        <span className="flex size-13 items-center justify-center rounded-full bg-ink text-on-ink">
          <Check aria-hidden className="size-7" />
        </span>
        <Heading className="mt-2 text-page-title font-bold">문의를 보냈어요</Heading>
        <p className="text-sub text-ink-sub">사장님이 확인하고 {sent.email}으로 연락드려요.</p>
      </div>

      <section aria-label="보낸 문의" className="rounded-xl bg-surface px-4 py-1">
        <dl className="m-0 divide-y divide-rule">
          {rows.map(([term, value]) => (
            <div key={term} className="flex min-h-13 items-center justify-between gap-4 py-2">
              <dt className="shrink-0 text-small text-ink-sub">{term}</dt>
              <dd className="m-0 text-right text-body font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="text-small text-ink-sub">
        아직 시간이 잡힌 건 아니에요. 승인되면 금액과 입금 안내를 메일로 보내 드려요.
      </p>

      <Link
        to="/rooms"
        className={buttonVariants({ variant: 'secondary', size: 'cta', className: 'mt-auto' })}
      >
        층 지도로 가기
      </Link>
    </div>
  );
}
