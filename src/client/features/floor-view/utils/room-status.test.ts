import { describe, expect, it } from 'vitest';

import type { FloorDay, FloorRoom, HourState } from '../types';
import { countFreeRooms, isHourFull, roomStatusAt } from './room-status';

function makeRoom(id: string, overrides: Partial<FloorRoom> = {}): FloorRoom {
  return {
    id,
    name: id,
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 2,
    hourlyRate: 8000,
    equipment: [],
    layout3d: { x: 0, z: 0, width: 3, depth: 3 },
    coverPhoto: null,
    ...overrides,
  };
}

const hall = makeRoom('hall', { kind: 'hall', bookingMode: 'inquiry' });
const roomA = makeRoom('a');
const roomB = makeRoom('b');

function makeDay(states: Record<string, Record<number, HourState>>): FloorDay {
  return {
    date: '2026-12-06',
    rooms: Object.entries(states).map(([roomId, hours]) => ({
      roomId,
      hours: Object.entries(hours).map(([hour, state]) => ({ hour: Number(hour), state })),
    })),
  };
}

describe('고른 시간의 방 상태', () => {
  const day = makeDay({ a: { 19: 'pending', 20: 'booked', 21: 'free' }, hall: { 19: 'free' } });

  it('입금 대기 칸은 "예약 중"(held)이다', () => {
    expect(roomStatusAt(roomA, day, 19)).toBe('held');
  });

  it('확정 칸은 "예약됨"(booked)이다', () => {
    expect(roomStatusAt(roomA, day, 20)).toBe('booked');
  });

  it('빈 칸은 "예약 가능"(free)이다', () => {
    expect(roomStatusAt(roomA, day, 21)).toBe('free');
  });

  it('시간표에 없는 칸은 비어 있지 않은 것으로 본다', () => {
    expect(roomStatusAt(roomB, day, 19)).toBe('booked');
  });

  it('아트홀은 시간과 상관없이 "문의 후 예약"(inquiry)이다', () => {
    expect(roomStatusAt(hall, day, 19)).toBe('inquiry');
  });
});

describe('빈 방 수와 마감', () => {
  const rooms = [hall, roomA, roomB];

  it('빈 방 수에 아트홀은 들어가지 않는다', () => {
    const day = makeDay({ hall: { 19: 'free' }, a: { 19: 'free' }, b: { 19: 'booked' } });
    expect(countFreeRooms(rooms, day, 19)).toBe(1);
  });

  it('연습실이 하나라도 비면 마감이 아니다', () => {
    const day = makeDay({ a: { 19: 'booked' }, b: { 19: 'free' } });
    expect(isHourFull(rooms, day, 19)).toBe(false);
  });

  it('아트홀만 비어 있는 시간도 마감이다', () => {
    const day = makeDay({ hall: { 19: 'free' }, a: { 19: 'pending' }, b: { 19: 'booked' } });
    expect(isHourFull(rooms, day, 19)).toBe(true);
  });
});
