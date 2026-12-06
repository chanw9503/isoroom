import type { Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { changesOf } from '../repositories/batch-result';
import { expireOneStatements, findStalePendingIds } from '../repositories/bookings';
import { errorNameOf, logFailure } from '../lib/logger';

/** 한 번에 처리할 최대 건수 (무료 플랜 CPU 한도 안에서). 남은 건은 5분 뒤 다음 실행이 처리한다 */
const BATCH_LIMIT = 50;

const ROUTE = 'cron:expire-pending-bookings';

/** 실패 로그: 실행 id, 경로 틀, 에러 종류 이름, (있으면) 예약 id만 남긴다 */
function logRunFailure(runId: string, error: unknown, bookingId?: string) {
  logFailure({
    requestId: runId,
    code: 'INTERNAL',
    route: ROUTE,
    errorName: errorNameOf(error instanceof AppError ? (error.cause ?? error) : error),
    ...(bookingId ? { bookingId } : {}),
  });
}

/**
 * 5분 자동 만료 (Cron). 이 업체의 기한 지난 입금 대기를 한 건씩 조건부 batch로 만료시킨다.
 * 한 건이 실패해도 나머지는 계속하고, 찾기부터 실패하면 로그만 남기고 다음 실행을 기다린다.
 * 메일 기록은 실제로 상태를 바꾼 건에만 생긴다 (조건이 같은 INSERT … SELECT).
 */
export async function expirePendingBookings(
  db: Db,
  clock: Clock,
  studioId: string,
): Promise<{ expired: number }> {
  const now = clock.now();
  const runId = crypto.randomUUID();
  let ids: string[];
  try {
    ids = await findStalePendingIds(db, { studioId, now, limit: BATCH_LIMIT });
  } catch (error) {
    logRunFailure(runId, error);
    return { expired: 0 };
  }
  let expired = 0;
  for (const bookingId of ids) {
    try {
      const results = await db.batch(expireOneStatements(db, { studioId, bookingId, now }));
      expired += changesOf(results.at(-1));
    } catch (error) {
      logRunFailure(runId, error, bookingId);
    }
  }
  return { expired };
}
