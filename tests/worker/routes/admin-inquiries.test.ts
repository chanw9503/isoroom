import {
  adminBookingSchema,
  adminInquiryListSchema,
  approvedInquirySchema,
} from '@shared/schemas/admin';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { accessKeys, TEST_ACCESS } from '../../support/access-jwt';
import { insertInquiry, insertRoom, insertStudio } from '../../support/builders';
import { ORIGIN, signIn } from '../../support/auth';

/** 사장님 Worker(env.admin)의 설정: 관리자 API를 열고 Access 값을 넣은 상태 (ADR 31) */
const accessEnv = {
  ...env,
  ADMIN_ENABLED: '1',
  ACCESS_TEAM_DOMAIN: TEST_ACCESS.teamDomain,
  ACCESS_AUD: TEST_ACCESS.aud,
};

describe('사장님 문의 API', () => {
  beforeAll(async () => {
    await insertStudio(getDb(env), { id: env.STUDIO_ID });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function headers() {
    const keys = await accessKeys();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(keys.jwks));
    return { 'Cf-Access-Jwt-Assertion': await keys.token(), 'Content-Type': 'application/json' };
  }

  async function hallInquiry(suffix: string) {
    const db = getDb(env);
    const hall = await insertRoom(db, {
      studioId: env.STUDIO_ID,
      id: `${env.STUDIO_ID}_hall-${suffix}`,
      kind: 'hall',
      bookingMode: 'inquiry',
    });
    return insertInquiry(db, {
      studioId: env.STUDIO_ID,
      roomId: hall.id,
      desiredDate: '2099-01-01',
    });
  }

  it('승인은 사장님이 정한 금액을 받아 입금 대기 예약을 돌려준다', async () => {
    // 준비
    const inquiry = await hallInquiry('a');

    // 실행
    const res = await app.request(
      `/api/admin/inquiries/${inquiry.id}/approve`,
      {
        method: 'POST',
        headers: await headers(),
        body: JSON.stringify({ date: '2099-01-01', hours: [14, 15], amount: 120000 }),
      },
      accessEnv,
    );

    // 확인
    expect(res.status).toBe(200);
    expect(adminBookingSchema.parse(await res.json())).toMatchObject({
      status: 'pending_payment',
      amount: 120000,
    });
  });

  it('승인 응답에는 손님 안내 문장에 쓸 입금 계좌가 함께 온다', async () => {
    // 준비
    const inquiry = await hallInquiry('pay');

    // 실행
    const res = await app.request(
      `/api/admin/inquiries/${inquiry.id}/approve`,
      {
        method: 'POST',
        headers: await headers(),
        body: JSON.stringify({ date: '2099-01-01', hours: [14, 15], amount: 120000 }),
      },
      accessEnv,
    );

    // 확인
    expect(res.status).toBe(200);
    expect(approvedInquirySchema.parse(await res.json()).payment).toEqual({
      bankName: '샘플은행',
      bankAccount: '000-000-000000',
      bankHolder: '샘플',
    });
  });

  it('승인 본문에 모르는 칸이 있거나 금액이 음수면 400 VALIDATION이다', async () => {
    // 준비
    const inquiry = await hallInquiry('b');
    const h = await headers();
    const post = (body: object) =>
      app.request(
        `/api/admin/inquiries/${inquiry.id}/approve`,
        { method: 'POST', headers: h, body: JSON.stringify(body) },
        accessEnv,
      );

    // 실행
    const extra = await post({
      date: '2099-01-01',
      hours: [14, 15],
      amount: 1,
      depositDeadlineAt: 0,
    });
    const negative = await post({ date: '2099-01-01', hours: [14, 15], amount: -1 });

    // 확인
    expect(extra.status).toBe(400);
    expect(negative.status).toBe(400);
    expect(await negative.json()).toMatchObject({
      code: 'VALIDATION',
      fields: { amount: 'VALIDATION' },
    });
  });

  it('거절은 이유를 받아 거절 상태를 돌려준다', async () => {
    // 준비
    const inquiry = await hallInquiry('c');

    // 실행
    const res = await app.request(
      `/api/admin/inquiries/${inquiry.id}/reject`,
      {
        method: 'POST',
        headers: await headers(),
        body: JSON.stringify({ reason: '그날은 휴관입니다' }),
      },
      accessEnv,
    );

    // 확인
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inquiryId: inquiry.id, status: 'rejected' });
  });

  it('손님 문의 주소에 금액을 넣으면 400 VALIDATION이다 (금액은 승인 때 사장님만)', async () => {
    // 준비: 문의는 로그인한 손님만 보낸다 (ADR 38)
    const cookie = await signIn();

    // 실행
    const res = await app.request(
      '/api/inquiries',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
          Cookie: cookie,
          Origin: ORIGIN,
        },
        body: JSON.stringify({
          roomId: 'x',
          date: '2099-01-01',
          hours: [14, 15],
          purpose: '리허설',
          headcount: 10,
          name: '홍길동',
          phone: '010-1234-5678',
          email: 'g@example.com',
          turnstileToken: 't',
          amount: 1,
        }),
      },
      env,
    );

    // 확인
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      code: 'VALIDATION',
      fields: { amount: 'VALIDATION' },
    });
  });

  it('인증되면 상태별 문의 목록을 주고, 상태가 없거나 모르는 값이면 400 VALIDATION이다', async () => {
    // 준비
    const inquiry = await hallInquiry('list');
    const h = await headers();
    const get = (query: string) =>
      app.request(`/api/admin/inquiries${query}`, { headers: h }, accessEnv);

    // 실행
    const ok = await get('?status=open');
    const missing = await get('');
    const unknown = await get('?status=done');

    // 확인
    expect(ok.status).toBe(200);
    const body = adminInquiryListSchema.parse(await ok.json());
    expect(body.inquiries.map((i) => i.id)).toContain(inquiry.id);
    expect(missing.status).toBe(400);
    expect(unknown.status).toBe(400);
  });
});
