import { Link } from '@tanstack/react-router';

import { cn } from '@client/shared/lib/cn';

export type BoardSummaryProps = {
  /** "오늘" 또는 그 날짜 (`12월 8일`) */
  dayWord: string;
  /** 오늘이 아니면 입금 대기가 그날 것이 아님을 밝힌다 ("전체 입금 대기") */
  isToday: boolean;
  dayCount: number;
  pendingCount: number;
  /** 가장 급한 입금 대기의 남은 시간 (`35분 남음 · 14:55까지`). 없으면 null */
  urgentLeft: { label: string; isUrgent: boolean } | null;
  /** 지금 넣을 수 있는 방 수. 오늘이 아니면 null */
  freeNow: number | null;
};

/** 예약판 위 요약 한 줄 (작은 글씨, ADR 33): 오늘 N건 · 입금 대기 N건 · 가장 급한 것 · 지금 넣을 수 있는 방 */
export function BoardSummary({
  dayWord,
  isToday,
  dayCount,
  pendingCount,
  urgentLeft,
  freeNow,
}: BoardSummaryProps) {
  const parts = [
    <span key="day">
      {dayWord} {dayCount}건
    </span>,
    pendingCount > 0 && (
      <Link
        key="pending"
        to="/admin/pending"
        className="inline-flex min-h-6 items-center font-semibold text-status-held-ink hover:underline hover:underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {isToday ? '' : '전체 '}입금 대기 {pendingCount}건
        {urgentLeft && (
          // 폰은 판 위 급한 입금 대기 카드가 따로 알려 준다
          // 앞 공백은 읽기 이름용 (span 안 첫 공백은 잘린다). inline-flex라 눈에는 안 보여서 ml-1로 띄운다
          <>
            {' '}
            <span className={cn('hidden lg:ml-1 lg:inline', urgentLeft.isUrgent && 'text-danger')}>
              · 가장 급한 것 {urgentLeft.label}
            </span>
          </>
        )}
      </Link>
    ),
    freeNow !== null && (
      <span key="free">
        지금 넣을 수 있는 방 <b className="font-bold text-ink">{freeNow}</b>
      </span>
    ),
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <p className="flex flex-wrap items-center gap-y-1 text-small text-ink-sub">
        {parts.map((part, index) => (
          <span key={index} className="inline-flex items-center">
            {index > 0 && (
              <span aria-hidden className="mx-2 text-ink-muted">
                ·
              </span>
            )}
            {part}
          </span>
        ))}
      </p>
      <BoardLegend />
    </div>
  );
}

const LEGEND_HATCH =
  'bg-[repeating-linear-gradient(135deg,var(--color-rule)_0_3px,var(--color-paper)_3px_6px)]';

/** 막대·빗금·선이 무엇인지. 폰은 요약 아래 한 줄, PC는 요약 오른쪽 */
function BoardLegend() {
  const items = [
    ['확정', 'border border-control-border bg-status-busy-bg'],
    ['입금 대기', 'border border-status-held-edge bg-status-held-bg'],
    ['지난 시간', `border border-rule ${LEGEND_HATCH}`],
    ['아트홀 정리', `border border-dashed border-control-border ${LEGEND_HATCH}`],
  ] as const;
  return (
    <ul
      aria-label="표시 설명"
      className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-1 text-caption text-ink-sub lg:ml-auto lg:w-auto lg:gap-x-3.5"
    >
      {items.map(([label, swatch]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span aria-hidden className={`inline-block h-2.5 w-3.5 rounded-xs ${swatch}`} />
          {label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="inline-block h-3 w-0.5 bg-danger" />
        지금
      </li>
    </ul>
  );
}
