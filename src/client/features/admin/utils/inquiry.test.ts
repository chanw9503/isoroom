import { describe, expect, it } from 'vitest';

import { fixedClock, slotStartAt } from '@shared/time/kst';

import { adminBookingOf } from '../../../test/msw/handlers';
import {
  approvalBlock,
  approvalCells,
  depositDeadlinePreview,
  digitsAmount,
  guestMessage,
  hallHourCells,
  inquiryAgeLabel,
  untilDateLabel,
} from './inquiry';

// 지금은 12월 7일 (월) 12:20. 12/12(토) 아트홀에 16~17시 전화 확정이 있다 (정리 17~18시)
const NOW = fixedClock('2026-12-07 12:20');
const hallPhone = adminBookingOf({
  id: 'hall-phone',
  roomId: 'hall',
  roomName: '아트홀',
  date: '2026-12-12',
  startHour: 16,
  endHour: 17,
  status: 'confirmed',
  source: 'phone',
  customerName: null,
  depositDeadlineAt: null,
});

describe('아트홀 승인 시간칸', () => {
  it('아트홀 예약은 끝난 뒤 정리 시간 칸까지 차 있다', () => {
    // 실행
    const cells = hallHourCells([hallPhone], 'hall', '2026-12-12', NOW);
    // 확인
    expect(cells.find((c) => c.hour === 16)?.state).toBe('taken');
    expect(cells.find((c) => c.hour === 17)?.state).toBe('taken');
    expect(cells.find((c) => c.hour === 15)?.state).toBe('free');
    expect(cells.find((c) => c.hour === 18)?.state).toBe('free');
  });

  it('기한 지난 입금 대기와 취소된 예약은 칸을 채우지 않는다', () => {
    // 준비
    const expired = { ...hallPhone, id: 'x', status: 'expired' as const };
    const cancelled = {
      ...hallPhone,
      id: 'y',
      startHour: 12,
      endHour: 14,
      status: 'cancelled' as const,
    };
    // 실행
    const cells = hallHourCells([expired, cancelled], 'hall', '2026-12-12', NOW);
    // 확인
    expect(cells.every((c) => c.state === 'free')).toBe(true);
  });

  it('고른 시간 바로 뒤 한 칸은 정리 시간이고, 고른 칸이나 정리 칸이 찬 칸이면 겹침이다', () => {
    // 준비
    const cells = hallHourCells([hallPhone], 'hall', '2026-12-12', NOW);
    // 실행
    const marked = approvalCells(cells, { from: 15, to: 17 });
    // 확인
    expect(marked.find((c) => c.hour === 15)).toMatchObject({ role: 'selected', overlap: false });
    expect(marked.find((c) => c.hour === 16)).toMatchObject({ role: 'selected', overlap: true });
    expect(marked.find((c) => c.hour === 17)).toMatchObject({ role: 'cleanup', overlap: true });
    expect(marked.find((c) => c.hour === 18)).toMatchObject({ role: null, overlap: false });
  });

  it('21시까지 고르면 정리 칸은 영업시간 밖이라 없다', () => {
    // 준비
    const cells = hallHourCells([], 'hall', '2026-12-12', NOW);
    // 실행
    const marked = approvalCells(cells, { from: 20, to: 22 });
    // 확인
    expect(marked.filter((c) => c.role === 'cleanup')).toEqual([]);
  });
});

describe('아트홀 승인 막힘', () => {
  const free = hallHourCells([], 'hall', '2026-12-12', NOW);

  it('겹치는 예약이 있으면 그 예약 시간과 출처를 알려 준다', () => {
    // 준비
    const cells = approvalCells(hallHourCells([hallPhone], 'hall', '2026-12-12', NOW), {
      from: 15,
      to: 17,
    });
    // 실행
    const block = approvalBlock({
      cells,
      range: { from: 15, to: 17 },
      date: '2026-12-12',
      amount: 100000,
      clock: NOW,
    });
    // 확인
    expect(block).toEqual({
      kind: 'overlap',
      summary: '16:00~18:00이 겹쳐서 승인할 수 없어요',
      detail:
        '16:00~17:00에 확정 예약(전화)이 있고, 18:00까지 정리 시간이에요. 다른 시간을 골라 주세요.',
    });
  });

  it('2시간보다 짧게 고르면 막힌다', () => {
    // 실행
    const block = approvalBlock({
      cells: approvalCells(free, { from: 15, to: 16 }),
      range: { from: 15, to: 16 },
      date: '2026-12-12',
      amount: 50000,
      clock: NOW,
    });
    // 확인
    expect(block?.summary).toBe('2시간 이상 골라 주세요');
  });

  it('시작이 1시간도 안 남았으면 막힌다', () => {
    // 준비: 오늘 13시 시작 (지금 12:20)
    const today = hallHourCells([], 'hall', '2026-12-07', NOW);
    // 실행
    const block = approvalBlock({
      cells: approvalCells(today, { from: 13, to: 15 }),
      range: { from: 13, to: 15 },
      date: '2026-12-07',
      amount: 100000,
      clock: NOW,
    });
    // 확인
    expect(block?.summary).toBe('시작이 1시간도 안 남아 승인할 수 없어요');
  });

  it('금액이 비어 있으면 막히고, 0원은 승인할 수 있다', () => {
    // 준비
    const input = {
      cells: approvalCells(free, { from: 15, to: 17 }),
      range: { from: 15, to: 17 },
      date: '2026-12-12',
      clock: NOW,
    };
    // 실행·확인
    expect(approvalBlock({ ...input, amount: null })?.summary).toBe('금액을 넣어 주세요');
    expect(approvalBlock({ ...input, amount: 0 })).toBeNull();
  });
});

describe('아트홀 승인 표시', () => {
  it('금액 칸은 숫자만 받고, 비면 null이다', () => {
    expect(digitsAmount('100,000')).toBe(100000);
    expect(digitsAmount('-5000')).toBe(5000);
    expect(digitsAmount('')).toBeNull();
    expect(digitsAmount('원')).toBeNull();
  });

  it('입금 기한 미리보기는 지금+2시간과 시작 30분 전 중 이른 때다', () => {
    // 실행·확인: 멀리 있는 예약은 지금+2시간
    expect(depositDeadlinePreview(NOW, '2026-12-12', 15)).toBe(NOW.now() + 120 * 60_000);
    // 오늘 14시 시작이면 시작 30분 전인 13:30 (지금+2시간 14:20보다 이르다)
    expect(depositDeadlinePreview(NOW, '2026-12-07', 14)).toBe(
      slotStartAt('2026-12-07', 13) + 30 * 60_000,
    );
  });

  it('접수 시각은 1시간 안이면 분, 오늘이면 시간, 어제면 "어제 21:10", 그 전이면 날짜다', () => {
    expect(inquiryAgeLabel(NOW, slotStartAt('2026-12-07', 12))).toBe('20분 전');
    expect(inquiryAgeLabel(NOW, slotStartAt('2026-12-07', 10))).toBe('2시간 전');
    expect(inquiryAgeLabel(NOW, slotStartAt('2026-12-06', 21) + 10 * 60_000)).toBe('어제 21:10');
    expect(inquiryAgeLabel(NOW, slotStartAt('2026-12-03', 9))).toBe('12월 3일');
  });

  it('희망일까지는 "오늘", "내일", "5일 뒤", 지났으면 "지난 날짜"다', () => {
    expect(untilDateLabel(NOW, '2026-12-07')).toBe('오늘');
    expect(untilDateLabel(NOW, '2026-12-08')).toBe('내일');
    expect(untilDateLabel(NOW, '2026-12-12')).toBe('5일 뒤');
    expect(untilDateLabel(NOW, '2026-12-06')).toBe('지난 날짜');
  });

  it('손님 안내 문장에 방·일시·금액·계좌·입금자명·기한·예약번호가 들어간다', () => {
    // 실행
    const text = guestMessage({
      studioName: '리앙 스튜디오',
      clock: NOW,
      booking: {
        ...hallPhone,
        code: '20261290',
        startHour: 15,
        endHour: 17,
        customerName: '정유나',
        payerName: '정유나1290',
        amount: 100000,
        depositDeadlineAt: slotStartAt('2026-12-07', 14) + 20 * 60_000,
        payment: { bankName: '샘플은행', bankAccount: '000-0000', bankHolder: '리앙 스튜디오' },
      },
    });
    // 확인
    expect(text).toBe(
      [
        '[리앙 스튜디오] 정유나 님, 아트홀 문의가 승인됐어요.',
        '12월 12일 (토) 15:00~17:00 · 100,000원',
        '샘플은행 000-0000 (리앙 스튜디오)',
        '입금자명 정유나1290으로 오늘 14:20까지 입금해 주세요.',
        '예약번호 #20261290',
      ].join('\n'),
    );
  });
});
