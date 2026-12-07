import { useState } from 'react';

import type { AdminBooking } from '@shared/schemas/admin';

import { Button } from '@client/components/ui/button';

import type { BookingActionKind } from '../hooks/use-booking-action';
import { BookingActionDialog } from './booking-action-dialog';

/** 상태에 맞는 버튼: 입금 대기 → "입금 확인"·"예약 취소", 확정 → "예약 취소". 입금 대기·확정일 때만 그린다 */
export function BookingActions({ booking }: { booking: AdminBooking }) {
  const [kind, setKind] = useState<BookingActionKind | null>(null);
  const canConfirm = booking.status === 'pending_payment';

  return (
    <div className="flex gap-2.5">
      <Button variant="destructive" className="flex-1" onClick={() => setKind('cancel')}>
        예약 취소
      </Button>
      {canConfirm && (
        <Button className="flex-[1.8]" onClick={() => setKind('confirm')}>
          입금 확인
        </Button>
      )}
      <BookingActionDialog
        booking={kind ? booking : null}
        kind={kind ?? 'cancel'}
        onClose={() => setKind(null)}
      />
    </div>
  );
}
