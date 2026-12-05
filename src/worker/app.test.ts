import { describe, expect, it } from 'vitest';

import { app } from './app';

describe('서버 상태 확인', () => {
  it('GET /api/health는 200과 status ok를 준다', async () => {
    // 실행
    const res = await app.request('/api/health');

    // 확인
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});
