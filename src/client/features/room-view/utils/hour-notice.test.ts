import { describe, expect, it } from 'vitest';

import type { HourCell, HourCellState } from '@client/shared/lib/room-day';

import { hourNotice } from './hour-notice';

/** 10~21시 칸. 적지 않은 시각은 빈 칸 */
function cells(states: Record<number, HourCellState>): HourCell[] {
  return Array.from({ length: 12 }, (_, i) => ({ hour: 10 + i, state: states[10 + i] ?? 'free' }));
}

describe('예약됨 안내', () => {
  it('고른 시간이 예약된 칸이면 그 예약의 시작~끝과 다음 빈 시간을 낸다', () => {
    // 실행
    const notice = hourNotice(cells({ 19: 'booked', 20: 'booked' }), 19);

    // 확인
    expect(notice).toEqual({ state: 'booked', start: 19, end: 21, nextFree: 21 });
  });

  it('고른 시간이 예약 가운데여도 이어진 칸 전체를 시작~끝으로 낸다', () => {
    // 실행
    const notice = hourNotice(cells({ 18: 'booked', 19: 'booked', 20: 'booked' }), 20);

    // 확인
    expect(notice).toMatchObject({ start: 18, end: 21 });
  });

  it('이어진 칸이라도 상태(예약됨·예약 중)가 다르면 따로 묶는다', () => {
    // 실행
    const notice = hourNotice(cells({ 17: 'pending', 18: 'booked', 19: 'booked' }), 18);

    // 확인
    expect(notice).toEqual({ state: 'booked', start: 18, end: 20, nextFree: 20 });
  });

  it('입금을 기다리는 칸은 예약 중으로 낸다', () => {
    // 실행
    const notice = hourNotice(cells({ 16: 'pending' }), 16);

    // 확인
    expect(notice).toEqual({ state: 'pending', start: 16, end: 17, nextFree: 17 });
  });

  it('바로 뒤가 다른 예약이면 그 뒤의 첫 빈 시간을 다음 빈 시간으로 낸다', () => {
    // 실행
    const notice = hourNotice(cells({ 19: 'booked', 20: 'pending' }), 19);

    // 확인
    expect(notice?.nextFree).toBe(21);
  });

  it('그날 남은 빈 시간이 없으면 다음 빈 시간이 없다', () => {
    // 실행
    const notice = hourNotice(cells({ 20: 'booked', 21: 'booked' }), 20);

    // 확인
    expect(notice).toEqual({ state: 'booked', start: 20, end: 22, nextFree: null });
  });

  it('고른 시간이 비어 있거나 지난 칸이면 안내가 없다', () => {
    // 실행 · 확인
    expect(hourNotice(cells({}), 19)).toBeNull();
    expect(hourNotice(cells({ 10: 'past' }), 10)).toBeNull();
  });
});
