import { Hono } from 'hono';

import type { AppEnv } from '../env';
import { ownerEmailOf } from '../middleware/admin-auth';

/** 지금 들어온 사장님. 화면이 처음에 불러 로그인 여부를 알고, 메뉴 아래에 이메일을 보여준다. 인증은 app.ts에서 붙인다. */
export const adminSession = new Hono<AppEnv>().get('/admin/me', (c) =>
  c.json({ email: ownerEmailOf(c) }),
);
