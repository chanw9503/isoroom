import { bookingViewSchema } from '@shared/schemas/booking';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { hashToken, newToken } from '@worker/lib/token';
import { minutes, systemClock } from '@shared/time/kst';
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

let roomSeq = 0;

/** 토큰을 아는 예약 하나 */
async function bookingWithToken(
  over: Omit<Parameters<typeof insertBooking>[1], 'studioId' | 'roomId'> = {},
) {
  const db = getDb(env);
  const room = await insertRoom(db, {
    studioId: env.STUDIO_ID,
    id: `${env.STUDIO_ID}_read-${(roomSeq += 1)}`,
    name: '피아노 1',
  });
  const token = newToken();
  const booking = await insertBooking(db, {
    studioId: env.STUDIO_ID,
    roomId: room.id,
    tokenHash: await hashToken(token),
    // API는 실제 시계를 쓰므로 기한은 지금 기준으로 정한다
    depositDeadlineAt: systemClock.now() + minutes(60),
    ...over,
  });
  return { booking, token, room };
}

function get(code: string, token?: string) {
  return app.request(
    `/api/bookings/${code}`,
    { headers: token === undefined ? {} : { 'X-Booking-Token': token } },
    env,
  );
}

describe('내 예약 확인 API', () => {
  beforeAll(async () => {
    await insertStudio(getDb(env), {
      id: env.STUDIO_ID,
      bankName: '샘플은행',
      bankAccount: '111-222-333333',
      bankHolder: '샘플',
      doorGuide: '도어락 1234',
    });
  });

  describe('맞는 토큰이면', () => {
    it('예약과 방 이름을 보여준다', async () => {
      // 준비
      const { booking, token } = await bookingWithToken();

      // 실행
      const res = await get(booking.code, token);

      // 확인
      expect(res.status).toBe(200);
      const view = bookingViewSchema.parse(await res.json());
      expect(view).toMatchObject({
        code: booking.code,
        roomName: '피아노 1',
        status: 'pending_payment',
        amount: booking.amount,
      });
    });

    it('입금 대기면 입금 안내가 있고 도어락 안내는 없다', async () => {
      // 준비
      const { booking, token } = await bookingWithToken();

      // 실행
      const view = bookingViewSchema.parse(await (await get(booking.code, token)).json());

      // 확인
      expect(view.payment).toEqual({
        bankName: '샘플은행',
        bankAccount: '111-222-333333',
        bankHolder: '샘플',
      });
      expect(view.doorGuide).toBeNull();
    });

    it('확정이면 도어락 안내가 있다', async () => {
      // 준비
      const { booking, token } = await bookingWithToken({ status: 'confirmed' });

      // 실행
      const view = bookingViewSchema.parse(await (await get(booking.code, token)).json());

      // 확인
      expect(view.doorGuide).toBe('도어락 1234');
      expect(view.payment).toBeNull();
    });

    it('입금 기한이 지났으면 아직 만료 처리 전이어도 만료로 보여주고 입금 안내를 주지 않는다', async () => {
      // 준비
      const { booking, token } = await bookingWithToken({
        depositDeadlineAt: systemClock.now() - minutes(1),
      });

      // 실행
      const view = bookingViewSchema.parse(await (await get(booking.code, token)).json());

      // 확인
      expect(view.status).toBe('expired');
      expect(view.payment).toBeNull();
    });

    it('응답에 Referrer-Policy: no-referrer와 X-Robots-Tag: noindex가 붙는다', async () => {
      // 준비
      const { booking, token } = await bookingWithToken();

      // 실행
      const res = await get(booking.code, token);

      // 확인
      expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    });
  });

  describe('토큰이 없거나 틀리면', () => {
    it('404 NOT_FOUND이고, 있는 예약인지 알려주지 않는다', async () => {
      // 준비
      const { booking } = await bookingWithToken();

      // 실행
      const missing = await get(booking.code);
      const wrong = await get(booking.code, newToken());
      const unknown = await get('99999999', newToken());

      // 확인
      for (const res of [missing, wrong, unknown]) {
        expect(res.status).toBe(404);
        expect(await res.json()).toMatchObject({ code: 'NOT_FOUND' });
      }
    });

    it('실패 응답에도 Referrer-Policy와 X-Robots-Tag가 붙는다', async () => {
      // 준비
      const { booking } = await bookingWithToken();

      // 실행
      const res = await get(booking.code, newToken());

      // 확인
      expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    });
  });
});
