import { createContext, use } from 'react';

import { systemClock, type Clock } from '@shared/time/kst';

/** 화면이 쓰는 지금 시각. 앱은 실제 시계, 테스트는 `fixedClock`을 넣는다. */
export const ClockContext = createContext<Clock>(systemClock);

export function useClock(): Clock {
  return use(ClockContext);
}
