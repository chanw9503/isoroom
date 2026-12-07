import { useEffect } from 'react';

import type { BookingView } from '@shared/schemas/booking';

import { Button } from '@client/shared/ui/button';
import { useNow } from '@client/shared/hooks/use-now';
import { deadlineLabel, remainingLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { useCopy } from '@client/shared/hooks/use-copy';
import { BookingCard } from './booking-card';
import { PaymentDetails } from './payment-details';

export type BookingPendingViewProps = {
  booking: BookingView;
  /** 입금 기한이 막 지났을 때 (상태를 다시 묻는다) */
  onDeadlinePassed: () => void;
};

/** 입금 안내 (시안 S2): 금액과 기한 → 입금 정보 → 예약 카드 → 계좌번호 복사 */
export function BookingPendingView({ booking, onDeadlinePassed }: BookingPendingViewProps) {
  const now = useNow();
  const accountCopier = useCopy();
  const payerCopier = useCopy();
  const clock = { now: () => now };
  const deadline = booking.depositDeadlineAt;
  const remaining = deadline === null ? null : remainingLabel(clock, deadline);
  const isPastDeadline = deadline !== null && remaining === null;

  useEffect(() => {
    if (isPastDeadline) onDeadlinePassed();
  }, [isPastDeadline, onDeadlinePassed]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-page-title font-bold">{formatWon(booking.amount)}을 입금해 주세요</h1>
        {deadline !== null && (
          <p className="mt-1.5 text-sub font-medium text-status-held-ink">
            {isPastDeadline
              ? '기한이 지났어요'
              : `${deadlineLabel(clock, deadline)} · ${remaining}`}
          </p>
        )}
      </div>

      {booking.payment && (
        <PaymentDetails
          payment={booking.payment}
          payerName={booking.payerName}
          amount={booking.amount}
          accountCopier={accountCopier}
          payerCopier={payerCopier}
        />
      )}

      <BookingCard booking={booking} />

      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-small text-ink-sub">
        <li>기한까지 입금이 확인되지 않으면 자동으로 취소돼요.</li>
        <li>이 화면 주소를 저장해 두면 다시 볼 수 있어요.</li>
      </ul>

      {booking.payment && (
        <div className="sticky bottom-0 -mx-5 mt-auto border-t border-rule bg-card px-5 pt-3.5 pb-[calc(16px+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:border-0 lg:px-0">
          <Button
            size="cta"
            onClick={() => void accountCopier.copy(booking.payment?.bankAccount ?? '', null)}
          >
            계좌번호 복사하기
          </Button>
        </div>
      )}
    </div>
  );
}
