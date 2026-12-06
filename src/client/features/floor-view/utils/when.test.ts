import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { bookableDates, defaultWhen, isHourPast, isTodayOver, parseWhenSearch } from './when';

describe('처음 고르는 날짜와 시간', () => {
  it('13:20이면 오늘 15시를 고른다 (시작 60분 전 마감)', () => {
    // 준비
    const clock = fixedClock('2026-12-06 13:20');
    // 실행
    const when = defaultWhen(clock);
    // 확인
    expect(when).toEqual({ date: '2026-12-06', hour: 15 });
  });

  it('20:00이 지나 마지막 칸(21시)도 마감이면 내일 10시를 고른다', () => {
    const clock = fixedClock('2026-12-06 20:30');
    const when = defaultWhen(clock);
    expect(when).toEqual({ date: '2026-12-07', hour: 10 });
  });

  it('자정 직전(23:30)에도 날짜가 하루 더 밀리지 않는다', () => {
    const clock = fixedClock('2026-12-06 23:30');
    const when = defaultWhen(clock);
    expect(when).toEqual({ date: '2026-12-07', hour: 10 });
  });

  it('새벽 0:30에는 한국 날짜로 오늘 10시를 고른다', () => {
    const clock = fixedClock('2026-12-07 00:30');
    const when = defaultWhen(clock);
    expect(when).toEqual({ date: '2026-12-07', hour: 10 });
  });
});

describe('고를 수 있는 날짜', () => {
  it('오늘 포함 14일이다', () => {
    const dates = bookableDates(fixedClock('2026-12-06 13:00'));
    expect(dates).toHaveLength(14);
    expect(dates[0]).toBe('2026-12-06');
    expect(dates[13]).toBe('2026-12-19');
  });

  it('월말과 연말을 넘어가도 이어진다', () => {
    const dates = bookableDates(fixedClock('2026-12-25 13:00'));
    expect(dates[6]).toBe('2026-12-31');
    expect(dates[7]).toBe('2027-01-01');
    expect(dates[13]).toBe('2027-01-07');
  });
});

describe('지난 시간', () => {
  it('시작 60분 전이 지난 칸은 지난 시간이다', () => {
    const clock = fixedClock('2026-12-06 13:20');
    expect(isHourPast(clock, { date: '2026-12-06', hour: 14 })).toBe(true);
    expect(isHourPast(clock, { date: '2026-12-06', hour: 15 })).toBe(false);
  });

  it('내일 칸은 지난 시간이 아니다', () => {
    const clock = fixedClock('2026-12-06 23:30');
    expect(isHourPast(clock, { date: '2026-12-07', hour: 10 })).toBe(false);
  });
});

describe('주소의 날짜·시간 읽기', () => {
  const clock = fixedClock('2026-12-06 13:20');

  it('고를 수 있는 날짜와 시간이면 그대로 쓴다', () => {
    expect(parseWhenSearch({ date: '2026-12-08', hour: 19 }, clock)).toEqual({
      date: '2026-12-08',
      hour: 19,
    });
  });

  it('주소의 시간이 글자("19")여도 읽는다', () => {
    expect(parseWhenSearch({ date: '2026-12-08', hour: '19' }, clock)).toEqual({
      date: '2026-12-08',
      hour: 19,
    });
  });

  it.each([
    ['14일 밖 날짜', { date: '2026-12-20', hour: 19 }],
    ['지난 날짜', { date: '2026-12-05', hour: 19 }],
    ['형식이 틀린 날짜', { date: '12/8', hour: 19 }],
    ['없는 날짜', { date: '2026-02-30', hour: 19 }],
    ['영업 시간 밖', { date: '2026-12-08', hour: 22 }],
    ['정수가 아닌 시간', { date: '2026-12-08', hour: 19.5 }],
    ['이미 지난 시간', { date: '2026-12-06', hour: 14 }],
    ['아무것도 없음', {}],
  ])('%s이면 기본값으로 연다', (_, search) => {
    expect(parseWhenSearch(search, clock)).toEqual({ date: '2026-12-06', hour: 15 });
  });
});

describe('오늘 영업이 끝났는지', () => {
  it('21시 칸 신청 마감(20:00)이 지나면 오늘은 끝났다고 본다', () => {
    // 준비
    const clock = fixedClock('2026-12-06 20:01');
    // 실행
    const isOver = isTodayOver(clock);
    // 확인
    expect(isOver).toBe(true);
  });

  it('오늘 신청할 수 있는 칸이 하나라도 있으면 끝나지 않았다고 본다', () => {
    const clock = fixedClock('2026-12-06 19:59');
    const isOver = isTodayOver(clock);
    expect(isOver).toBe(false);
  });
});
