import { sql } from 'drizzle-orm';

import type { Db } from '../db/client';
import { rateLimits } from '../db/schema';

/**
 * 키 하나의 요청을 한 번 세고, 지금 창(windowMs) 안의 횟수를 돌려준다. 조회와 증가를 한 문장으로 한다
 * (동시에 와도 빠지지 않게). 창이 지났으면 1부터 다시 센다. last_request는 창이 시작된 시각이다.
 * Better Auth의 IP 횟수 제한과 같은 표를 쓰되 키 앞머리로 나눈다.
 */
export async function countRequest(
  db: Db,
  { key, now, windowMs }: { key: string; now: number; windowMs: number },
): Promise<number> {
  const windowStart = now - windowMs;
  const [row] = await db
    .insert(rateLimits)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.lastRequest} <= ${windowStart} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        lastRequest: sql`CASE WHEN ${rateLimits.lastRequest} <= ${windowStart} THEN ${now} ELSE ${rateLimits.lastRequest} END`,
      },
    })
    .returning({ count: rateLimits.count });
  return row?.count ?? 1;
}
