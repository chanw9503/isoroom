import { describe, expect, it } from 'vitest';

import { createFrameMeter, detectLowPower, nextDpr } from './frame-meter';

/** start부터 간격들을 차례로 더한 시각 목록 */
function times(start: number, gaps: number[]): number[] {
  const out = [start];
  for (const gap of gaps) out.push(out.at(-1)! + gap);
  return out;
}

describe('프레임 측정', () => {
  it('연속으로 그린 장 사이의 간격만 센다', () => {
    // 준비: 16ms씩 3장 그리고 2초 쉰 뒤 다시 16ms씩 3장
    const meter = createFrameMeter();

    // 실행
    for (const t of times(0, [16, 16])) meter.record(t);
    for (const t of times(2016, [16, 16])) meter.record(t);

    // 확인: 쉰 2초는 프레임 시간이 아니다
    expect(meter.summary()).toMatchObject({ samples: 4, p90: 16 });
  });

  it('90% 값과 50ms 넘는 장의 비율을 낸다', () => {
    // 준비: 16ms 18장, 60ms 2장
    const meter = createFrameMeter();
    const gaps = [...Array.from({ length: 18 }, () => 16), 60, 60];

    // 실행
    for (const t of times(0, gaps)) meter.record(t);

    // 확인
    expect(meter.summary()).toEqual({ samples: 20, p90: 16, slowRatio: 0.1 });
  });

  it('잰 장이 없으면 0으로 낸다', () => {
    // 준비 · 실행
    const summary = createFrameMeter().summary();

    // 확인
    expect(summary).toEqual({ samples: 0, p90: 0, slowRatio: 0 });
  });
});

describe('실행 중 해상도 조절', () => {
  it('90% 값이 33ms를 넘으면 해상도 배율을 한 단계 낮춘다', () => {
    // 준비 · 실행
    const dpr = nextDpr(1.5, { samples: 60, p90: 40, slowRatio: 0 });

    // 확인
    expect(dpr).toBe(1.25);
  });

  it('50ms 넘는 장이 5%를 넘어도 낮춘다', () => {
    // 준비 · 실행
    const dpr = nextDpr(2, { samples: 60, p90: 20, slowRatio: 0.1 });

    // 확인
    expect(dpr).toBe(1.75);
  });

  it('빨라져도 다시 올리지 않는다', () => {
    // 준비 · 실행
    const dpr = nextDpr(1.25, { samples: 60, p90: 8, slowRatio: 0 });

    // 확인
    expect(dpr).toBe(1.25);
  });

  it('1보다 낮추지 않는다', () => {
    // 준비 · 실행
    const dpr = nextDpr(1, { samples: 60, p90: 80, slowRatio: 0.5 });

    // 확인
    expect(dpr).toBe(1);
  });

  it('잰 장이 30장보다 적으면 판단하지 않는다', () => {
    // 준비 · 실행
    const dpr = nextDpr(1.5, { samples: 10, p90: 80, slowRatio: 0.5 });

    // 확인
    expect(dpr).toBe(1.5);
  });
});

describe('저전력 모드 판단', () => {
  it('쉬는 동안의 화면 간격이 33ms에 고정되어 있으면 저전력 모드다', () => {
    // 준비
    const idle = Array.from({ length: 30 }, (_, i) => (i % 2 ? 33.2 : 33.5));

    // 실행 · 확인
    expect(detectLowPower(idle)).toBe(true);
  });

  it('그린 장이 33ms 근처에 몰려도 쉬는 동안의 간격이 16ms면 저전력 모드가 아니다', () => {
    // 준비: 쉬는 동안의 화면 간격만 넘긴다 (그린 장의 시간은 쓰지 않는다)
    const idle = Array.from({ length: 30 }, () => 16.7);

    // 실행 · 확인
    expect(detectLowPower(idle)).toBe(false);
  });

  it('33ms와 16ms가 섞여 있으면 저전력 모드라고 단정하지 않는다', () => {
    // 준비
    const idle = Array.from({ length: 30 }, (_, i) => (i % 3 ? 33.3 : 16.7));

    // 실행 · 확인
    expect(detectLowPower(idle)).toBe(false);
  });

  it('잰 간격이 20개보다 적으면 판단하지 않는다', () => {
    // 준비 · 실행 · 확인
    expect(detectLowPower([33.3, 33.3, 33.3])).toBe(false);
  });
});
