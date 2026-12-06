import { eq } from 'drizzle-orm';

import type { Db } from '../db/client';
import { studios } from '../db/schema';

/** 업체 한 곳 (없으면 undefined) */
export async function findStudio(db: Db, studioId: string) {
  const [studio] = await db.select().from(studios).where(eq(studios.id, studioId));
  return studio;
}
