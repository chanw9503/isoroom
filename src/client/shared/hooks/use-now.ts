import { useEffect, useState } from 'react';

import type { UtcMs } from '@shared/time/kst';

import { useClock } from './use-clock';

const MINUTE_MS = 60_000;

/** 지금 시각. 1분마다 다시 그린다 (남은 시간 표시용) */
export function useNow(intervalMs = MINUTE_MS): UtcMs {
  const clock = useClock();
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(clock.now()), intervalMs);
    return () => clearInterval(timer);
  }, [clock, intervalMs]);
  return now;
}
