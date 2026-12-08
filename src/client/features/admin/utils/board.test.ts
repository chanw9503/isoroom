import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { adminBookingOf, TEST_ROOMS } from '../../../test/msw/handlers';
import {
  boardRows,
  dragRange,
  firstFreeSlot,
  freeRoomsNow,
  moveBoardFocus,
  nowLinePercent,
  pickedHourCells,
  rangeClashes,
} from './board';

// 지금은 12월 7일 (월) 14:20
const NOW = fixedClock('2026-12-07 14:20');
const TODAY = '2026-12-07';

function rowOf(roomId: string, bookings = [adminBookingOf()], date = TODAY) {
  const row = boardRows(TEST_ROOMS, bookings, date, NOW).find((r) => r.room.id === roomId);
  if (!row) throw new Error(`방 없음: ${roomId}`);
  return row;
}

describe('사장님 예약판', () => {
  describe('칸', () => {
    it('10시부터 21시까지 12칸이다', () => {
      // 실행
      const row = rowOf('p1', [], '2026-12-08');
      // 확인
      expect(row.cells.map((c) => c.hour)).toEqual([
        10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
      ]);
    });

    it('끝난 칸은 예약이 있었어도 끝남이다', () => {
      // 준비
      const morning = adminBookingOf({ startHour: 10, endHour: 12, status: 'confirmed' });
      // 실행
      const row = rowOf('p1', [morning]);
      // 확인
      expect(row.cells.find((c) => c.hour === 10)?.state).toBe('past');
      expect(row.cells.find((c) => c.hour === 13)?.state).toBe('past');
    });

    it('끝난 칸에 예약이 있었으면 그 예약을 함께 가진다 (키보드로 상세를 열 수 있게)', () => {
      // 준비
      const morning = adminBookingOf({ id: 'm', startHour: 10, endHour: 12, status: 'confirmed' });
      // 실행
      const row = rowOf('p1', [morning]);
      // 확인
      const cell = row.cells.find((c) => c.hour === 11);
      expect(cell?.state).toBe('past');
      expect(cell && 'booking' in cell ? cell.booking?.id : undefined).toBe('m');
      const empty = row.cells.find((c) => c.hour === 13);
      expect(empty && 'booking' in empty ? empty.booking : undefined).toBeUndefined();
    });

    it('지금 시각이 든 칸(14시)은 아직 빈 칸이다', () => {
      // 실행
      const row = rowOf('p1', []);
      // 확인
      expect(row.cells.find((c) => c.hour === 14)?.state).toBe('free');
    });

    it('예약이 잡은 칸은 그 예약과 함께 찬 칸이다', () => {
      // 준비
      const evening = adminBookingOf({ id: 'ev', startHour: 19, endHour: 21 });
      // 실행
      const row = rowOf('p1', [evening]);
      // 확인
      expect(row.cells.find((c) => c.hour === 20)).toEqual({
        hour: 20,
        state: 'taken',
        booking: evening,
      });
    });

    it('취소·기한 지남 예약 자리는 빈 칸이다', () => {
      // 준비
      const cancelled = adminBookingOf({ status: 'cancelled' });
      const expired = adminBookingOf({ id: 'x', status: 'expired', startHour: 16, endHour: 17 });
      // 실행
      const row = rowOf('p1', [cancelled, expired]);
      // 확인
      expect(row.cells.filter((c) => c.hour >= 15).every((c) => c.state === 'free')).toBe(true);
    });

    it('아트홀 예약이 끝난 다음 1시간은 정리 칸이다', () => {
      // 준비
      const hall = adminBookingOf({
        roomId: 'hall',
        roomName: '아트홀',
        startHour: 16,
        endHour: 18,
      });
      // 실행
      const row = rowOf('hall', [hall]);
      // 확인
      expect(row.cells.find((c) => c.hour === 18)).toEqual({
        hour: 18,
        state: 'cleanup',
        booking: hall,
      });
      expect(row.cells.find((c) => c.hour === 19)?.state).toBe('inquiry');
    });

    it('아트홀 예약이 22시에 끝나면 정리 칸이 없다', () => {
      // 준비
      const hall = adminBookingOf({ roomId: 'hall', startHour: 20, endHour: 22 });
      // 실행
      const row = rowOf('hall', [hall]);
      // 확인
      expect(row.cells.some((c) => c.state === 'cleanup')).toBe(false);
    });

    it('아트홀의 빈 칸은 문의로만 받는 칸이다', () => {
      // 실행
      const row = rowOf('hall', []);
      // 확인
      expect(row.cells.find((c) => c.hour === 15)?.state).toBe('inquiry');
      expect(row.cells.find((c) => c.hour === 11)?.state).toBe('past');
    });
  });

  describe('막대', () => {
    it('입금 대기·확정만 막대가 되고, 시작 시각과 시간 수를 가진다', () => {
      // 준비
      const pending = adminBookingOf({ id: 'p', startHour: 19, endHour: 21 });
      const confirmed = adminBookingOf({
        id: 'c',
        startHour: 15,
        endHour: 16,
        status: 'confirmed',
      });
      const cancelled = adminBookingOf({
        id: 'x',
        startHour: 17,
        endHour: 18,
        status: 'cancelled',
      });
      // 실행
      const row = rowOf('p1', [pending, confirmed, cancelled]);
      // 확인
      expect(row.bars.map((b) => [b.booking.id, b.startHour, b.hours])).toEqual([
        ['c', 15, 1],
        ['p', 19, 2],
      ]);
    });

    it('다른 방·다른 날짜의 예약은 그 줄에 없다', () => {
      // 준비
      const otherRoom = adminBookingOf({ roomId: 'a' });
      const otherDay = adminBookingOf({ id: 'd', date: '2026-12-08' });
      // 실행
      const row = rowOf('p1', [otherRoom, otherDay]);
      // 확인
      expect(row.bars).toEqual([]);
    });
  });

  describe('고른 범위', () => {
    it('범위가 모두 빈 칸이면 겹치지 않는다', () => {
      // 실행
      const clash = rangeClashes(rowOf('p1'), { roomId: 'p1', from: 15, to: 18 });
      // 확인
      expect(clash).toBe(false);
    });

    it('범위에 찬 칸이 있으면 겹친다', () => {
      // 실행
      const clash = rangeClashes(rowOf('p1'), { roomId: 'p1', from: 17, to: 20 });
      // 확인
      expect(clash).toBe(true);
    });

    it('범위에 끝난 칸이 있으면 겹친다', () => {
      // 실행
      const clash = rangeClashes(rowOf('p1', []), { roomId: 'p1', from: 13, to: 15 });
      // 확인
      expect(clash).toBe(true);
    });
  });

  describe('지금 선', () => {
    it('오늘 14:20이면 판의 36.1% 위치다 (10시~22시 중)', () => {
      // 실행
      const percent = nowLinePercent(TODAY, NOW);
      // 확인
      expect(percent).toBeCloseTo((4 + 20 / 60) / 12, 5);
    });

    it('오늘이 아니면 없다', () => {
      // 실행
      const percent = nowLinePercent('2026-12-08', NOW);
      // 확인
      expect(percent).toBeNull();
    });

    it('문 열기 전이나 닫은 뒤에는 없다', () => {
      // 실행
      const early = nowLinePercent(TODAY, fixedClock('2026-12-07 09:30'));
      const late = nowLinePercent(TODAY, fixedClock('2026-12-07 22:10'));
      // 확인
      expect([early, late]).toEqual([null, null]);
    });
  });

  describe('지금 넣을 수 있는 방', () => {
    it('지금 시각 칸이 빈 연습실 수다 (아트홀은 세지 않는다)', () => {
      // 준비
      const now = adminBookingOf({ roomId: 'a', startHour: 14, endHour: 16, status: 'confirmed' });
      const rows = boardRows(TEST_ROOMS, [now], TODAY, NOW);
      // 실행
      const count = freeRoomsNow(rows, NOW);
      // 확인
      const practiceRooms = TEST_ROOMS.filter((r) => r.bookingMode === 'instant').length;
      expect(count).toBe(practiceRooms - 1);
    });
  });

  describe('키보드 이동', () => {
    const size = { rows: 3, hours: 12 };

    it('오른쪽 화살표는 다음 시간 칸, 아래 화살표는 다음 방이다', () => {
      // 실행
      const right = moveBoardFocus({ row: 1, col: 4 }, 'ArrowRight', size);
      const down = moveBoardFocus({ row: 1, col: 4 }, 'ArrowDown', size);
      // 확인
      expect([right, down]).toEqual([
        { row: 1, col: 5 },
        { row: 2, col: 4 },
      ]);
    });

    it('판 끝에서는 멈춘다', () => {
      // 실행
      const left = moveBoardFocus({ row: 0, col: 0 }, 'ArrowLeft', size);
      const up = moveBoardFocus({ row: 0, col: 0 }, 'ArrowUp', size);
      const end = moveBoardFocus({ row: 2, col: 11 }, 'ArrowRight', size);
      // 확인
      expect([left, up, end]).toEqual([
        { row: 0, col: 0 },
        { row: 0, col: 0 },
        { row: 2, col: 11 },
      ]);
    });

    it('Home·End는 그 줄의 처음과 끝 칸이다', () => {
      // 실행
      const home = moveBoardFocus({ row: 1, col: 6 }, 'Home', size);
      const end = moveBoardFocus({ row: 1, col: 6 }, 'End', size);
      // 확인
      expect([home, end]).toEqual([
        { row: 1, col: 0 },
        { row: 1, col: 11 },
      ]);
    });

    it('화살표가 아닌 키는 null이다', () => {
      // 실행
      const result = moveBoardFocus({ row: 1, col: 6 }, 'Enter', size);
      // 확인
      expect(result).toBeNull();
    });
  });
});

describe('판 위 빠른 입력 범위', () => {
  describe('끌기', () => {
    it('오른쪽으로 끌면 시작은 그대로 두고 끝이 늘어난다', () => {
      // 실행
      const range = dragRange(15, 17);
      // 확인
      expect(range).toEqual({ from: 15, to: 18 });
    });

    it('왼쪽으로 끌면 시작이 앞당겨진다', () => {
      // 실행
      const range = dragRange(15, 13);
      // 확인
      expect(range).toEqual({ from: 13, to: 16 });
    });

    it('누르기만 하면 1시간이다', () => {
      // 실행
      const range = dragRange(15, 15);
      // 확인
      expect(range).toEqual({ from: 15, to: 16 });
    });
  });

  describe('예약 넣기 시간칸', () => {
    it('고른 범위의 칸은 selected이고, 찬 칸·지난 칸은 고를 수 없는 칸으로 남는다', () => {
      // 준비: 피아노 1 19~21시 입금 대기, 지금 14:20
      const row = rowOf('p1');

      // 실행
      const cells = pickedHourCells(row.cells, { from: 16, to: 18 });

      // 확인
      expect(cells.find((c) => c.hour === 13)).toMatchObject({ state: 'past', role: null });
      expect(cells.find((c) => c.hour === 16)).toMatchObject({ state: 'free', role: 'selected' });
      expect(cells.find((c) => c.hour === 19)).toMatchObject({ state: 'taken', role: null });
    });

    it('찬 칸이 고른 범위 안에 있으면 overlap이다', () => {
      // 실행
      const cells = pickedHourCells(rowOf('p1').cells, { from: 18, to: 20 });

      // 확인
      expect(cells.find((c) => c.hour === 19)).toMatchObject({ role: 'selected', overlap: true });
      expect(cells.find((c) => c.hour === 18)).toMatchObject({ overlap: false });
    });

    it('아트홀의 정리 칸은 찬 칸, 문의로 받는 빈 칸은 고를 수 없는 칸이 된다', () => {
      // 준비: 아트홀 15~17시 확정, 17~18시는 정리
      const hall = adminBookingOf({
        roomId: 'hall',
        startHour: 15,
        endHour: 17,
        status: 'confirmed',
      });
      const row = rowOf('hall', [hall]);

      // 실행
      const cells = pickedHourCells(row.cells, { from: 20, to: 21 });

      // 확인
      expect(cells.find((c) => c.hour === 17)?.state).toBe('taken');
      expect(cells.find((c) => c.hour === 19)?.state).not.toBe('free');
    });
  });

  describe('처음 빈 칸 (빠른 입력 버튼)', () => {
    it('지금 시각 이후 첫 빈 연습실 칸이다 (아트홀은 건너뛴다)', () => {
      // 준비: 14:20. 관현악 A는 14~16시가 찼다
      const busy = adminBookingOf({ roomId: 'a', startHour: 14, endHour: 16, status: 'confirmed' });
      const rows = boardRows(TEST_ROOMS, [busy], TODAY, NOW);
      // 실행
      const slot = firstFreeSlot(rows);
      // 확인
      expect(slot).toEqual({ roomId: 'p1', hour: 14 });
    });

    it('오늘 빈 칸이 없으면 null이다', () => {
      // 준비: 문 닫은 뒤
      const late = fixedClock('2026-12-07 22:30');
      const rows = boardRows(TEST_ROOMS, [], TODAY, late);
      // 실행
      const slot = firstFreeSlot(rows);
      // 확인
      expect(slot).toBeNull();
    });
  });
});
