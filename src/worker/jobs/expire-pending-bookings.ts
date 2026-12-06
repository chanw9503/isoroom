import type { Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { changesOf } from '../repositories/batch-result';
import { expireOneStatements, findStalePendingIds } from '../repositories/bookings';
import { errorNameOf, logFailure } from '../lib/logger';

/** 한 번에 처리할 최대 건수 (무료 플랜 CPU 한도 안에서). 남은 건은 5분 뒤 다음 실행이 처리한다 */
const BATCH_LIMIT = 50;

/**
 * 5분 자동 만료 (Cron). 기한 지난 입금 대기를 한 건씩 조건부 batch로 만료시킨다.
 * 한 건이 실패해도 나머지는 계속하고, 실패는 예약 id와 에러 종류만 로그에 남긴다.
 * 메일 기록은 실제로 상태를 바꾼 건에만 생긴다 (조건이 같은 INSERT … SELECT).
 */
export async function expirePendingBookings(db: Db, clock: Clock): Promise<{ expired: number }> {
  const now = clock.now();
  const runId = crypto.randomUUID();
  let expired = 0;
  for (const bookingId of await findStalePendingIds(db, now, BATCH_LIMIT)) {
    try {
      const results = await db.batch(expireOneStatements(db, { bookingId, now }));
      expired += changesOf(results.at(-1));
    } catch (error) {
      logFailure({
        requestId: runId,
        code: 'INTERNAL',
        route: 'cron:expire-pending-bookings',
        errorName: errorNameOf(error instanceof AppError ? (error.cause ?? error) : error),
        bookingId,
      });
    }
  }
  return { expired };
}
