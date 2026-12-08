import { useEffect, useState } from 'react';

import type { UtcMs } from '@shared/time/kst';

import { useClock } from './use-clock';

const MINUTE_MS = 60_000;

/** 지금 시각. 1분마다 다시 그린다 (남은 시간 표시용). isEnabled가 false인 동안은 멈춘다 */
export function useNow(intervalMs = MINUTE_MS, isEnabled = true): UtcMs {
  const clock = useClock();
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    if (!isEnabled) return;
    const timer = setInterval(() => setNow(clock.now()), intervalMs);
    return () => clearInterval(timer);
  }, [clock, intervalMs, isEnabled]);
  return now;
}
