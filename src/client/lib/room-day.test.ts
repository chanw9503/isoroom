import { describe, expect, it } from 'vitest';

import type { Availability } from '@shared/schemas/availability';
import { fixedClock } from '@shared/time/kst';

import { openHoursOf, roomHourCells } from './room-day';

const DAY: Availability = {
  date: '2026-12-06',
  rooms: [
    {
      roomId: 'p1',
      hours: [
        { hour: 15, state: 'free' },
        { hour: 16, state: 'pending' },
        { hour: 17, state: 'booked' },
      ],
    },
  ],
};

describe('한 방의 시간칸 상태', () => {
  const clock = fixedClock('2026-12-06 13:20');

  it('마감이 지난 칸은 서버 상태와 상관없이 past다', () => {
    const cells = roomHourCells(DAY, 'p1', '2026-12-06', clock);
    expect(cells.find((c) => c.hour === 14)?.state).toBe('past');
  });

  it('서버 상태를 그대로 쓰고, 서버 시간표에 없는 칸은 찬 칸으로 본다', () => {
    const cells = roomHourCells(DAY, 'p1', '2026-12-06', clock);
    expect(cells.filter((c) => c.hour >= 15 && c.hour <= 18)).toEqual([
      { hour: 15, state: 'free' },
      { hour: 16, state: 'pending' },
      { hour: 17, state: 'booked' },
      { hour: 18, state: 'booked' },
    ]);
  });

  it('누를 수 있는 칸은 빈 칸뿐이다', () => {
    const cells = roomHourCells(DAY, 'p1', '2026-12-06', clock);
    expect([...openHoursOf(cells)]).toEqual([15]);
  });
});
