import { describe, expect, it } from 'vitest';

import { listRecentBookings, saveRecentBooking, type RecentBooking } from './recent-bookings';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

const booking = (code: string): RecentBooking => ({
  code,
  token: `t-${code}`,
  roomName: '피아노 1',
  date: '2026-12-07',
  startHour: 19,
  endHour: 21,
});

describe('이 기기에서 신청한 예약', () => {
  it('새로 신청한 예약이 맨 앞에 온다', () => {
    // 준비
    const storage = memoryStorage();
    saveRecentBooking(booking('A001'), storage);
    // 실행
    saveRecentBooking(booking('A002'), storage);
    // 확인
    expect(listRecentBookings(storage).map((b) => b.code)).toEqual(['A002', 'A001']);
  });

  it('같은 예약번호는 한 번만 남는다', () => {
    // 준비
    const storage = memoryStorage();
    saveRecentBooking(booking('A001'), storage);
    // 실행
    saveRecentBooking(booking('A001'), storage);
    // 확인
    expect(listRecentBookings(storage)).toHaveLength(1);
  });

  it('최근 10건까지만 남긴다', () => {
    // 준비
    const storage = memoryStorage();
    // 실행
    for (let i = 1; i <= 11; i++) saveRecentBooking(booking(`A${i}`), storage);
    // 확인
    const codes = listRecentBookings(storage).map((b) => b.code);
    expect(codes).toHaveLength(10);
    expect(codes[0]).toBe('A11');
    expect(codes).not.toContain('A1');
  });

  it('이름·연락처는 저장하지 않는다', () => {
    // 준비
    const storage = memoryStorage();
    // 실행
    saveRecentBooking({ ...booking('A001'), name: '김하늘' } as RecentBooking, storage);
    // 확인
    expect(storage.getItem('isoroom.recent-bookings')).not.toContain('김하늘');
  });

  it('저장된 값이 깨져 있으면 빈 목록이다', () => {
    // 준비
    const storage = memoryStorage();
    storage.setItem('isoroom.recent-bookings', '{깨짐');
    // 실행 · 확인
    expect(listRecentBookings(storage)).toEqual([]);
  });

  it('저장 공간이 막혀 있어도 에러 없이 넘어간다', () => {
    // 준비
    const blocked = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('막힘');
      },
      setItem: () => {
        throw new Error('막힘');
      },
    } as Storage;
    // 실행 · 확인
    expect(() => saveRecentBooking(booking('A001'), blocked)).not.toThrow();
    expect(listRecentBookings(blocked)).toEqual([]);
  });

  it('저장 공간이 없으면 빈 목록이다', () => {
    // 실행 · 확인
    expect(listRecentBookings(null)).toEqual([]);
  });
});
