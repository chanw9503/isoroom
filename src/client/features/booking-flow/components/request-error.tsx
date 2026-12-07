import { Link } from '@tanstack/react-router';
import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import type { KstDate } from '@shared/time/kst';

import type { ApiError } from '@client/api/api-client';
import { toMessage } from '@client/api/error-messages';
import { Button, buttonVariants } from '@client/shared/ui/button';
import { listRecentBookings } from '@client/shared/lib/recent-bookings';

export type RequestErrorProps = {
  error: ApiError;
  roomId: string;
  date: KstDate;
  onRetry: () => void;
};

/** 다시 눌러도 같은 결과가 나오는 실패 (다시 시도 버튼을 주지 않는다) */
const NOT_RETRYABLE = new Set(['IDEMPOTENCY_MISMATCH', 'VALIDATION']);

/** 신청이 실패했을 때 신청 버튼 위에 보여 주는 안내 (시안 S1 아래쪽) */
export function RequestError({ error, roomId, date, onRetry }: RequestErrorProps) {
  if (error.code === 'PENDING_LIMIT') return <PendingLimit />;

  if (error.code === 'BOOKING_CLOSED') {
    return (
      <Box message={toMessage(error)}>
        <Link
          to="/rooms/$roomId/time"
          params={{ roomId }}
          search={{ date }}
          className={buttonVariants({ variant: 'outline', size: 'sm', className: 'self-start' })}
        >
          시간 다시 고르기
        </Link>
      </Box>
    );
  }

  return (
    <Box message={toMessage(error)}>
      {error.requestId && (
        <p className="text-caption text-ink-muted">문의 코드 {error.requestId}</p>
      )}
      {!NOT_RETRYABLE.has(error.code) && (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={onRetry}>
          다시 시도
        </Button>
      )}
    </Box>
  );
}

/** 한 사람이 입금 대기 예약을 여러 개 잡지 못한다. 이 기기에 남긴 예약이 있으면 그 링크를 준다 */
function PendingLimit() {
  const recent = listRecentBookings()[0];
  return (
    <Box message="입금을 기다리는 예약이 이미 있어요">
      {recent ? (
        <Link
          to="/b/$code"
          params={{ code: recent.code }}
          hash={`t=${recent.token}`}
          className={buttonVariants({ variant: 'outline', size: 'sm', className: 'self-start' })}
        >
          내 예약 보기
        </Link>
      ) : (
        <p className="text-small text-ink-sub">
          그 예약을 입금하거나 기한이 지나면 다시 신청할 수 있어요.
        </p>
      )}
    </Box>
  );
}

function Box({ message, children }: { message: string; children: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-xl bg-surface p-4">
      <p className="flex items-center gap-2 text-sub font-semibold text-ink">
        <CircleAlert aria-hidden className="size-4.5 text-danger" />
        {message}
      </p>
      {children}
    </div>
  );
}
