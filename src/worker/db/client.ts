import { drizzle } from 'drizzle-orm/d1';

import * as schema from './schema';

/** 예약 장부 연결. 칼럼 이름은 snake_case로 바뀐다. */
export function getDb(env: Pick<Env, 'DB'>) {
  return drizzle(env.DB, { schema, casing: 'snake_case' });
}

export type Db = ReturnType<typeof getDb>;
