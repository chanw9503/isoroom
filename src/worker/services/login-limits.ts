import { POLICY } from '@shared/constants/policy-defaults';
import type { Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { hashToken } from '../lib/token';
import { countRequest } from '../repositories/login-limits';

const MINUTE_MS = 60_000;

/**
 * 같은 이메일로 1분에 코드 받기 3번까지 (ADR 38). 넘으면 RATE_LIMITED.
 * 이메일 원문 대신 해시를 키로 센다 (DB에 이메일이 남지 않게).
 */
export async function assertLoginCodeQuota(db: Db, clock: Clock, email: string): Promise<void> {
  const sent = await countRequest(db, {
    key: `login-code-email:${await hashToken(email.toLowerCase())}`,
    now: clock.now(),
    windowMs: MINUTE_MS,
  });
  if (sent > POLICY.loginCodeRequestsPerMinute) throw new AppError('RATE_LIMITED');
}
