import { Link } from '@tanstack/react-router';

export type BoardSummaryProps = {
  /** "오늘" 또는 "이날" */
  dayWord: string;
  dayCount: number;
  pendingCount: number;
  /** 가장 급한 입금 대기의 남은 시간 (`35분 남음`). 없으면 null */
  urgentLeft: string | null;
  /** 지금 넣을 수 있는 방 수. 오늘이 아니면 null */
  freeNow: number | null;
};

/** 예약판 위 요약 한 줄 (작은 글씨, ADR 33): 오늘 N건 · 입금 대기 N건 · 가장 급한 것 · 지금 넣을 수 있는 방 */
export function BoardSummary({
  dayWord,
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
        입금 대기 {pendingCount}건{urgentLeft && ` · 가장 급한 것 ${urgentLeft}`}
      </Link>
    ),
    freeNow !== null && <span key="free">지금 넣을 수 있는 방 {freeNow}</span>,
  ].filter(Boolean);

  return (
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
  );
}
