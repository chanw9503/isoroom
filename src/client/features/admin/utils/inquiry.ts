import { POLICY } from '@shared/constants/policy-defaults';
import type { AdminBooking, ApprovedInquiry } from '@shared/schemas/admin';
import {
  addDays,
  kstTimeOf,
  minutes,
  slotStartAt,
  todayOf,
  type Clock,
  type KstDate,
  type UtcMs,
} from '@shared/time/kst';

import type { HourRange } from '@client/shared/lib/hour-range';
import { OPEN_HOURS } from '@client/shared/lib/booking-window';
import { dateLabel, deadlineLabel, hourLabel, monthDayLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { ADMIN_STATUS_LABEL, SOURCE_LABEL } from './format';
import { hourRangeLabel, type QuickCell } from './quick';

// 아트홀 승인 화면의 표시용 계산이다. 승인할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

const HOLDS_SLOT: ReadonlySet<AdminBooking['status']> = new Set(['pending_payment', 'confirmed']);

/** 아트홀 한 날짜의 10~21시 칸. 다른 예약은 끝난 뒤 정리 시간 칸까지 잡고 있다 (ADR 0018) */
export function hallHourCells(
  bookings: readonly AdminBooking[],
  roomId: string,
  date: KstDate,
  clock: Clock,
): QuickCell[] {
  const holders = bookings.filter(
    (b) => b.roomId === roomId && b.date === date && HOLDS_SLOT.has(b.status),
  );
  return OPEN_HOURS.map((hour): QuickCell => {
    if (clock.now() >= slotStartAt(date, hour) + minutes(60)) return { hour, state: 'past' };
    const booking = holders.find(
      (b) => hour >= b.startHour && hour < b.endHour + POLICY.hallCleanupHours,
    );
    return booking ? { hour, state: 'taken', booking } : { hour, state: 'free' };
  });
}

/** 승인 폼의 칸: 고른 칸(selected), 그 뒤 정리 칸(cleanup), 찬 칸과 겹치는지 */
export type ApprovalCell = QuickCell & { role: 'selected' | 'cleanup' | null; overlap: boolean };

/** 고른 범위 뒤 정리 칸. 영업시간 밖이면 없다 */
export function cleanupRange(range: HourRange): HourRange | null {
  const to = Math.min(range.to + POLICY.hallCleanupHours, POLICY.closeHour);
  return to > range.to ? { from: range.to, to } : null;
}

export function approvalCells(
  cells: readonly QuickCell[],
  range: HourRange | null,
): ApprovalCell[] {
  const cleanup = range ? cleanupRange(range) : null;
  return cells.map((cell) => {
    const role =
      range && cell.hour >= range.from && cell.hour < range.to
        ? 'selected'
        : cleanup && cell.hour >= cleanup.from && cell.hour < cleanup.to
          ? 'cleanup'
          : null;
    return { ...cell, role, overlap: role !== null && cell.state === 'taken' };
  });
}

export type ApprovalBlock = {
  kind: 'range' | 'overlap' | 'closed' | 'amount';
  /** 버튼 위 요약 둘째 줄 */
  summary: string;
  /** 시간칸 아래 안내 (겹칠 때만) */
  detail?: string;
};

/** 승인 버튼을 막는 이유. 막히지 않으면 null */
export function approvalBlock({
  cells,
  range,
  date,
  amount,
  clock,
}: {
  cells: readonly ApprovalCell[];
  range: HourRange | null;
  date: KstDate;
  amount: number | null;
  clock: Clock;
}): ApprovalBlock | null {
  if (!range || range.to - range.from < POLICY.minHours.inquiry) {
    return { kind: 'range', summary: `${POLICY.minHours.inquiry}시간 이상 골라 주세요` };
  }
  const overlapping = cells.filter((c) => c.overlap);
  if (overlapping.length > 0) {
    const from = overlapping[0]?.hour ?? range.from;
    const to = (overlapping.at(-1)?.hour ?? range.from) + 1;
    const first = overlapping.find((c) => c.state === 'taken');
    const booking = first?.state === 'taken' ? first.booking : null;
    return {
      kind: 'overlap',
      summary: `${hourRangeLabel(from, to)}이 겹쳐서 승인할 수 없어요`,
      detail: booking
        ? `${hourRangeLabel(booking.startHour, booking.endHour)}에 ${ADMIN_STATUS_LABEL[booking.status]} 예약(${SOURCE_LABEL[booking.source]})이 있고, ${hourLabel(Math.min(booking.endHour + POLICY.hallCleanupHours, POLICY.closeHour))}까지 정리 시간이에요. 다른 시간을 골라 주세요.`
        : undefined,
    };
  }
  const closesAt = slotStartAt(date, range.from) - minutes(POLICY.hallApprovalCutoffMinutes);
  if (clock.now() >= closesAt) {
    return { kind: 'closed', summary: '시작이 1시간도 안 남아 승인할 수 없어요' };
  }
  if (amount === null) return { kind: 'amount', summary: '금액을 넣어 주세요' };
  return null;
}

/** 금액 칸의 글자에서 숫자만 읽는다. 숫자가 없으면 null */
export function digitsAmount(text: string): number | null {
  const digits = text.replace(/\D/g, '');
  return digits === '' ? null : Number(digits);
}

/** 승인하면 정해질 입금 기한 미리보기 = min(지금 + 2시간, 시작 30분 전) */
export function depositDeadlinePreview(clock: Clock, date: KstDate, startHour: number): UtcMs {
  return Math.min(
    clock.now() + minutes(POLICY.paymentWindowMinutes),
    slotStartAt(date, startHour) - minutes(POLICY.paymentBeforeStartMinutes),
  );
}

/** 접수 시각: `20분 전`, `2시간 전`, `어제 21:10`, `12월 3일` */
export function inquiryAgeLabel(clock: Clock, at: UtcMs): string {
  const today = todayOf(clock);
  const { date, hour, minute } = kstTimeOf(at);
  const elapsed = clock.now() - at;
  if (date === today) {
    return elapsed < minutes(60)
      ? `${Math.max(1, Math.floor(elapsed / minutes(1)))}분 전`
      : `${Math.floor(elapsed / minutes(60))}시간 전`;
  }
  if (date === addDays(today, -1)) {
    return `어제 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
  return monthDayLabel(date);
}

/** 희망일까지: `오늘`, `내일`, `5일 뒤`, `지난 날짜` */
export function untilDateLabel(clock: Clock, date: KstDate): string {
  const today = todayOf(clock);
  if (date < today) return '지난 날짜';
  if (date === today) return '오늘';
  let days = 1;
  while (addDays(today, days) < date) days += 1;
  return days === 1 ? '내일' : `${days}일 뒤`;
}

/** 손님에게 보낼 승인 안내 문장 (메일은 M5부터. 지금은 사장님이 복사해 문자로 보낸다) */
export function guestMessage({
  studioName,
  clock,
  booking,
}: {
  studioName: string;
  clock: Clock;
  booking: ApprovedInquiry;
}): string {
  const { payment } = booking;
  const payer = booking.payerName ?? booking.customerName ?? '';
  const deadline = booking.depositDeadlineAt
    ? `${deadlineLabel(clock, booking.depositDeadlineAt)} `
    : '';
  return [
    `[${studioName}] ${booking.customerName ?? '손님'} 님, ${booking.roomName} 문의가 승인됐어요.`,
    `${dateLabel(booking.date)} ${hourRangeLabel(booking.startHour, booking.endHour)} · ${formatWon(booking.amount)}`,
    `${payment.bankName} ${payment.bankAccount} (${payment.bankHolder})`,
    `입금자명 ${payer}${payerParticle(payer)} ${deadline}입금해 주세요.`,
    `예약번호 #${booking.code}`,
  ].join('\n');
}

/** `정유나1290으로`: 숫자로 끝나면 "으로" (0·1·3·6·7·8은 받침, 2·4·5·9는 "로") */
function payerParticle(name: string): string {
  const last = name.at(-1) ?? '';
  if (/\d/.test(last)) return '013678'.includes(last) ? '으로' : '로';
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return '(으)로';
  const final = code % 28;
  // 받침 없음 또는 ㄹ 받침이면 "로"
  return final === 0 || final === 8 ? '로' : '으로';
}
