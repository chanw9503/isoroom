import { describe, expect, it } from 'vitest';

import type { Availability, SlotState } from '@shared/schemas/availability';
import type { RoomSummary } from '@shared/schemas/room';
import { fixedClock, type KstDate } from '@shared/time/kst';

import { earliestFreeByRoom, landingDate } from './earliest-free';

function room(id: string, bookingMode: RoomSummary['bookingMode'] = 'instant'): RoomSummary {
  return {
    id,
    name: id,
    kind: bookingMode === 'inquiry' ? 'hall' : 'practice',
    bookingMode,
    capacity: 2,
    hourlyRate: 8000,
    equipment: [],
    layout3d: { x: 0, z: 0, width: 1, depth: 1 },
    coverPhoto: null,
  };
}

/** 적지 않은 칸은 모두 빈 칸 */
function day(
  date: KstDate,
  roomIds: string[],
  states: Record<string, Record<number, SlotState>> = {},
): Availability {
  return {
    date,
    rooms: roomIds.map((roomId) => ({
      roomId,
      hours: Array.from({ length: 12 }, (_, i) => ({
        hour: 10 + i,
        state: states[roomId]?.[10 + i] ?? 'free',
      })),
    })),
  };
}

/** 10~21시 중 적은 시간만 비우고 나머지는 찬 방 */
function onlyFree(...hours: number[]): Record<number, SlotState> {
  return Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [10 + i, hours.includes(10 + i) ? 'free' : 'booked']),
  );
}

describe('랜딩의 방별 가장 이른 빈 시간', () => {
  it('방마다 신청할 수 있는 가장 이른 빈 시간을 찾는다', () => {
    // 준비: 09:00이면 10시 칸부터 모두 신청할 수 있다
    const clock = fixedClock('2026-12-06 09:00');
    const rooms = [room('a'), room('p1')];
    const availability = day('2026-12-06', ['a', 'p1'], { a: onlyFree(19, 20), p1: onlyFree(15) });

    // 실행
    const result = earliestFreeByRoom(rooms, availability, clock);

    // 확인
    expect(result).toEqual([
      { room: rooms[1], hour: 15 },
      { room: rooms[0], hour: 19 },
    ]);
  });

  it('신청 마감(시작 60분 전)이 지난 칸은 비어 있어도 건너뛴다', () => {
    // 준비: 13:20이면 14시 칸은 13:00에 마감됐다
    const clock = fixedClock('2026-12-06 13:20');
    const rooms = [room('a')];
    const availability = day('2026-12-06', ['a'], { a: onlyFree(11, 14, 18) });

    // 실행
    const result = earliestFreeByRoom(rooms, availability, clock);

    // 확인
    expect(result).toEqual([{ room: rooms[0], hour: 18 }]);
  });

  it('하루 종일 찬 방은 빈 시간이 없다고 본다', () => {
    // 준비
    const clock = fixedClock('2026-12-06 09:00');
    const rooms = [room('a')];
    const availability = day('2026-12-06', ['a'], { a: onlyFree() });

    // 실행
    const result = earliestFreeByRoom(rooms, availability, clock);

    // 확인
    expect(result).toEqual([{ room: rooms[0], hour: null }]);
  });

  it('아트홀처럼 문의로만 받는 방은 넣지 않는다', () => {
    // 준비
    const clock = fixedClock('2026-12-06 09:00');
    const rooms = [room('hall', 'inquiry'), room('a')];
    const availability = day('2026-12-06', ['hall', 'a']);

    // 실행
    const result = earliestFreeByRoom(rooms, availability, clock);

    // 확인
    expect(result.map((row) => row.room.id)).toEqual(['a']);
  });

  it('빈 시간이 이른 방부터, 다 찬 방은 맨 뒤에 둔다', () => {
    // 준비
    const clock = fixedClock('2026-12-06 09:00');
    const rooms = [room('full'), room('late'), room('early')];
    const availability = day('2026-12-06', ['full', 'late', 'early'], {
      full: onlyFree(),
      late: onlyFree(21),
      early: onlyFree(12),
    });

    // 실행
    const result = earliestFreeByRoom(rooms, availability, clock);

    // 확인
    expect(result.map((row) => [row.room.id, row.hour])).toEqual([
      ['early', 12],
      ['late', 21],
      ['full', null],
    ]);
  });
});

describe('랜딩이 보는 날짜', () => {
  it('오늘 신청할 수 있는 칸이 남았으면 오늘을 본다', () => {
    // 준비
    const clock = fixedClock('2026-12-06 19:59');
    // 실행
    const date = landingDate(clock);
    // 확인
    expect(date).toEqual({ date: '2026-12-06', isToday: true });
  });

  it('오늘 칸이 모두 마감됐으면 내일을 본다', () => {
    // 준비: 마지막 칸(21시)은 20:00에 마감
    const clock = fixedClock('2026-12-06 20:01');
    // 실행
    const date = landingDate(clock);
    // 확인
    expect(date).toEqual({ date: '2026-12-07', isToday: false });
  });
});
