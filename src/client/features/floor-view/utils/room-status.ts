import type { FloorDay, FloorRoom, RoomStatus } from '../types';

const STATUS_BY_STATE = { free: 'free', pending: 'held', booked: 'booked' } as const;

/** 고른 시간의 방 상태. 시간표에 없는 칸은 비어 있지 않은 것으로 본다 (잘못 누르지 않게). */
export function roomStatusAt(room: FloorRoom, day: FloorDay, hour: number): RoomStatus {
  if (room.bookingMode === 'inquiry') return 'inquiry';
  const state = day.rooms
    .find((r) => r.roomId === room.id)
    ?.hours.find((h) => h.hour === hour)?.state;
  return state ? STATUS_BY_STATE[state] : 'booked';
}

/** 바로 예약할 수 있는 빈 방 수 (아트홀 제외) */
export function countFreeRooms(rooms: FloorRoom[], day: FloorDay, hour: number): number {
  return rooms.filter((room) => roomStatusAt(room, day, hour) === 'free').length;
}

/** 빈 연습실이 하나도 없는 시간 */
export function isHourFull(rooms: FloorRoom[], day: FloorDay, hour: number): boolean {
  return countFreeRooms(rooms, day, hour) === 0;
}
