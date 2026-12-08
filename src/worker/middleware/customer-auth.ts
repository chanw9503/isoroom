import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';

import { authOf } from '../auth/auth-of';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';

/** 손님 로그인이 필요한 API (예약 신청, 문의, 내 정보). 세션이 없거나 만료면 401 UNAUTHENTICATED (ADR 38) */
export const requireCustomer = createMiddleware<AppEnv>(async (c, next) => {
  const session = await authOf(c).api.getSession({ headers: c.req.raw.headers });
  if (!session) throw new AppError('UNAUTHENTICATED');
  c.set('customer', { id: session.user.id, email: session.user.email });
  return next();
});

/** requireCustomer를 지난 요청의 손님. 거치지 않은 곳에서 부르면 UNAUTHENTICATED (기본은 거부) */
export function customerOf(c: Context<AppEnv>): { id: string; email: string } {
  const customer = c.get('customer');
  if (!customer) throw new AppError('UNAUTHENTICATED');
  return customer;
}
