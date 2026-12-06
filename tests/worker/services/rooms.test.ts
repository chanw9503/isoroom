import { getDb } from '@worker/db/client';
import { getFloorLayout } from '@worker/services/rooms';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('층 배치', () => {
  it('이 서버가 맡은 업체가 장부에 없으면 설정 실수라 INTERNAL이다', async () => {
    // 실행 · 확인
    await expect(getFloorLayout(getDb(env), 'no-such-studio')).rejects.toMatchObject({
      code: 'INTERNAL',
    });
  });
});
