import { availabilitySchema } from '@shared/schemas/availability';
import { addDays, systemClock, todayOf } from '@shared/time/kst';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';

import { insertRoom, insertStudio } from '../../support/builders';

describe('빈 시간 API', () => {
  beforeAll(async () => {
    const db = getDb(env);
    await insertStudio(db, { id: env.STUDIO_ID });
    await insertRoom(db, { studioId: env.STUDIO_ID, id: `${env.STUDIO_ID}_room` });
  });

  it('GET /api/availability?date= 는 방마다 시각별 상태를 준다', async () => {
    // 준비 (API는 실제 시계를 쓰므로 날짜도 오늘 기준으로 만든다)
    const date = addDays(todayOf(systemClock), 1);

    // 실행
    const res = await app.request(`/api/availability?date=${date}`, {}, env);

    // 확인
    expect(res.status).toBe(200);
    const body = availabilitySchema.parse(await res.json());
    expect(body.date).toBe(date);
    expect(body.rooms.map((r) => r.roomId)).toContain(`${env.STUDIO_ID}_room`);
  });

  it('날짜가 없거나 형식이 틀리면 400 VALIDATION이고 fields에 date가 있다', async () => {
    // 실행
    const res = await app.request('/api/availability?date=12-07', {}, env);

    // 확인
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'VALIDATION', fields: { date: 'VALIDATION' } });
  });
});
