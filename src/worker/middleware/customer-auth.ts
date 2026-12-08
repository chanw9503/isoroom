import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';

import { authOf } from '../auth/auth-of';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';

/**
 * 손님 로그인이 필요한 API (예약 신청, 문의, 내 정보). 세션이 없거나 만료면 401 UNAUTHENTICATED (ADR 38).
 * 하루가 지난 세션은 Better Auth가 7일로 늘리며 새 쿠키를 주는데, 그 쿠키를 이 응답에 붙여 브라우저 쿠키도 늘린다.
 */
export const requireCustomer = createMiddleware<AppEnv>(async (c, next) => {
  const result = await authOf(c)
    .api.getSession({ headers: c.req.raw.headers, returnHeaders: true })
    .catch(() => null);
  const session = result?.response;
  if (!session) throw new AppError('UNAUTHENTICATED');
  c.set('customer', { id: session.user.id, email: session.user.email });
  await next();
  for (const cookie of result.headers.getSetCookie()) c.res.headers.append('Set-Cookie', cookie);
});

/** requireCustomer를 지난 요청의 손님. 거치지 않은 곳에서 부르면 UNAUTHENTICATED (기본은 거부) */
export function customerOf(c: Context<AppEnv>): { id: string; email: string } {
  const customer = c.get('customer');
  if (!customer) throw new AppError('UNAUTHENTICATED');
  return customer;
}
