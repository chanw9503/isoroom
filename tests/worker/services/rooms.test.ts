import { getDb } from '@worker/db/client';
import { getFloorLayout } from '@worker/services/rooms';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('층 배치', () => {
  it('업체가 없으면 NOT_FOUND다', async () => {
    // 실행 · 확인
    await expect(getFloorLayout(getDb(env), 'no-such-studio')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
