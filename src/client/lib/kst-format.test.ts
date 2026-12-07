import { describe, expect, it } from 'vitest';

import { fixedClock, minutes, slotStartAt } from '@shared/time/kst';

import { deadlineLabel, remainingLabel } from './kst-format';

describe('입금 기한 표시', () => {
  const clock = fixedClock('2026-12-06 16:20');

  it('오늘이면 "오늘 18:00까지"로 쓴다', () => {
    // 실행 · 확인
    expect(deadlineLabel(clock, slotStartAt('2026-12-06', 18))).toBe('오늘 18:00까지');
  });

  it('분이 있으면 분까지 쓴다', () => {
    // 준비
    const at = slotStartAt('2026-12-06', 18) + minutes(30);
    // 실행 · 확인
    expect(deadlineLabel(clock, at)).toBe('오늘 18:30까지');
  });

  it('내일이면 "내일 10:00까지"로 쓴다', () => {
    // 실행 · 확인
    expect(deadlineLabel(clock, slotStartAt('2026-12-07', 10))).toBe('내일 10:00까지');
  });

  it('오늘을 빼라고 하면 오늘은 "18:00까지", 내일은 그대로 "내일 10:00까지"로 쓴다', () => {
    // 실행 · 확인
    expect(deadlineLabel(clock, slotStartAt('2026-12-06', 18), { omitToday: true })).toBe(
      '18:00까지',
    );
    expect(deadlineLabel(clock, slotStartAt('2026-12-07', 10), { omitToday: true })).toBe(
      '내일 10:00까지',
    );
  });

  it('그 뒤면 날짜와 요일을 쓴다', () => {
    // 실행 · 확인
    expect(deadlineLabel(clock, slotStartAt('2026-12-09', 10))).toBe('12월 9일 (수) 10:00까지');
  });
});

describe('남은 시간 표시', () => {
  const clock = fixedClock('2026-12-06 16:20');
  const after = (min: number) => clock.now() + minutes(min);

  it('1시간 넘게 남으면 "1시간 40분 남음"으로 쓴다', () => {
    // 실행 · 확인
    expect(remainingLabel(clock, after(100))).toBe('1시간 40분 남음');
  });

  it('딱 시간 단위면 분을 쓰지 않는다', () => {
    // 실행 · 확인
    expect(remainingLabel(clock, after(120))).toBe('2시간 남음');
  });

  it('1시간보다 적으면 분만 쓴다', () => {
    // 실행 · 확인
    expect(remainingLabel(clock, after(40))).toBe('40분 남음');
  });

  it('1분이 안 남았어도 1분으로 올려 쓴다', () => {
    // 준비
    const at = clock.now() + 30_000;
    // 실행 · 확인
    expect(remainingLabel(clock, at)).toBe('1분 남음');
  });

  it('기한이 지났으면 null이다', () => {
    // 실행 · 확인
    expect(remainingLabel(clock, clock.now())).toBeNull();
  });
});
