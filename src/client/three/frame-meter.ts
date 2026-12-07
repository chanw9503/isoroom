/**
 * 프레임 측정기. drei `PerformanceMonitor`는 필요할 때만 그리는 모드(demand)에서 맞지 않아 직접 잰다.
 * 연속으로 그린 장 사이의 간격만 센다 (쉬다가 다시 그린 첫 장은 빼고).
 */

/** 이보다 긴 간격은 연속으로 그린 것이 아니다 */
const CONSECUTIVE_GAP_MS = 100;
const SLOW_FRAME_MS = 50;
const TARGET_P90_MS = 33;
const MAX_SLOW_RATIO = 0.05;
const MIN_SAMPLES = 30;
const DPR_STEP = 0.25;

export type FrameSummary = {
  samples: number;
  /** 90%의 장이 이 시간(ms) 안에 그려졌다 */
  p90: number;
  /** 50ms 넘게 걸린 장의 비율 */
  slowRatio: number;
};

export type FrameMeter = {
  record: (timestampMs: number) => void;
  summary: () => FrameSummary;
  reset: () => void;
};

export function createFrameMeter(capacity = 240): FrameMeter {
  // 미리 만든 배열에 돌려 가며 쓴다 (그릴 때마다 새 객체를 만들지 않음)
  const gaps = new Float64Array(capacity);
  let count = 0;
  let next = 0;
  let last = Number.NaN;

  return {
    record(timestampMs) {
      const gap = timestampMs - last;
      last = timestampMs;
      if (!(gap > 0 && gap <= CONSECUTIVE_GAP_MS)) return;
      gaps[next] = gap;
      next = (next + 1) % capacity;
      count = Math.min(count + 1, capacity);
    },
    summary() {
      if (count === 0) return { samples: 0, p90: 0, slowRatio: 0 };
      const sorted = Array.from(gaps.subarray(0, count)).sort((a, b) => a - b);
      const p90 = sorted[Math.ceil(count * 0.9) - 1]!;
      const slow = sorted.filter((gap) => gap > SLOW_FRAME_MS).length;
      return { samples: count, p90, slowRatio: slow / count };
    },
    reset() {
      count = 0;
      next = 0;
      last = Number.NaN;
    },
  };
}

/** 느리면 해상도 배율을 한 단계 낮춘다. 빨라져도 올리지 않는다 */
export function nextDpr(current: number, summary: FrameSummary): number {
  if (summary.samples < MIN_SAMPLES) return current;
  const isSlow = summary.p90 > TARGET_P90_MS || summary.slowRatio > MAX_SLOW_RATIO;
  return isSlow ? Math.max(1, current - DPR_STEP) : current;
}

const MIN_IDLE_SAMPLES = 20;
const LOW_POWER_MIN_MS = 30;
const LOW_POWER_MAX_MS = 37;
const LOW_POWER_SHARE = 0.9;

/**
 * 아이폰 저전력 모드(초당 30장 고정)인지. 아무것도 그리지 않을 때의 화면 간격으로만 본다.
 * 느린 기기도 그릴 때는 33ms 근처에 몰리므로 그 값으로는 판단하지 않는다.
 */
export function detectLowPower(idleIntervalsMs: number[]): boolean {
  if (idleIntervalsMs.length < MIN_IDLE_SAMPLES) return false;
  const near30fps = idleIntervalsMs.filter(
    (gap) => gap >= LOW_POWER_MIN_MS && gap <= LOW_POWER_MAX_MS,
  ).length;
  return near30fps / idleIntervalsMs.length >= LOW_POWER_SHARE;
}
