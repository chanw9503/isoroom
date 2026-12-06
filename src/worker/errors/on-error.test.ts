import { afterEach, describe, expect, it, vi } from 'vitest';

import { ERROR_DEFINITIONS, statusOf, type ErrorCode } from '@shared/errors/error-codes';
import { problemDetailsSchema } from '@shared/errors/problem-details';

import { app, createBaseApp } from '../app';
import { AppError } from './app-error';

/** 일부러 실패하는 라우트를 붙인 테스트용 앱. */
function appThatThrows(error: unknown) {
  return createBaseApp().get('/api/broken/:id', () => {
    throw error;
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('에러 응답', () => {
  describe('없는 API 주소를 부르면', () => {
    it('404 NOT_FOUND를 Problem Details 형식으로 받는다', async () => {
      // 실행
      const res = await app.request('/api/no-such-thing');

      // 확인
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toContain('application/problem+json');
      const body = problemDetailsSchema.parse(await res.json());
      expect(body.code).toBe('NOT_FOUND');
      expect(body.requestId).toBe(res.headers.get('x-request-id'));
    });
  });

  describe('AppError를 던지면', () => {
    it.each(Object.keys(ERROR_DEFINITIONS) as ErrorCode[])(
      '%s는 정해진 HTTP 상태로 바뀐다',
      async (code) => {
        // 준비
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const testApp = appThatThrows(new AppError(code));

        // 실행
        const res = await testApp.request('/api/broken/1');

        // 확인
        expect(res.status).toBe(statusOf(code));
        const body = problemDetailsSchema.parse(await res.json());
        expect(body.code).toBe(code);
        expect(body.status).toBe(statusOf(code));
      },
    );

    it('fields가 있으면 응답에 그대로 담긴다', async () => {
      // 준비
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const testApp = appThatThrows(new AppError('VALIDATION', { phone: 'VALIDATION' }));

      // 실행
      const res = await testApp.request('/api/broken/1');

      // 확인
      const body = problemDetailsSchema.parse(await res.json());
      expect(body.fields).toEqual({ phone: 'VALIDATION' });
    });
  });

  describe('예상 못 한 에러가 나면', () => {
    it('500 INTERNAL을 받고 에러 메시지와 스택은 응답에 없다', async () => {
      // 준비
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const testApp = appThatThrows(new Error('secret-detail'));

      // 실행
      const res = await testApp.request('/api/broken/1');

      // 확인
      expect(res.status).toBe(500);
      const text = await res.text();
      expect(text).not.toContain('secret-detail');
      expect(text).not.toContain('at ');
      expect(problemDetailsSchema.parse(JSON.parse(text)).code).toBe('INTERNAL');
    });

    it('로그에는 requestId, code, route, 에러 종류 이름만 남고 메시지는 없다', async () => {
      // 준비
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
      const testApp = appThatThrows(new TypeError('secret-detail'));

      // 실행
      const res = await testApp.request('/api/broken/1');

      // 확인
      expect(errorLog).toHaveBeenCalledTimes(1);
      const logged = errorLog.mock.calls[0]?.[0];
      expect(logged).toEqual({
        requestId: res.headers.get('x-request-id'),
        code: 'INTERNAL',
        route: '/api/broken/:id',
        errorName: 'TypeError',
      });
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain('secret-detail');
    });

    it('에러 이름이 짧은 식별자가 아니면 UnknownError로 남긴다', async () => {
      // 준비
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
      const error = new Error('x');
      error.name = '홍길동 010-1234-5678';
      const testApp = appThatThrows(error);

      // 실행
      await testApp.request('/api/broken/1');

      // 확인
      expect(errorLog.mock.calls[0]?.[0]).toMatchObject({ errorName: 'UnknownError' });
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain('010-1234-5678');
    });

    it('원인(cause)이 있는 INTERNAL AppError는 원인의 에러 종류 이름을 남긴다', async () => {
      // 준비
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
      const cause = new RangeError('secret-detail');
      const testApp = appThatThrows(new AppError('INTERNAL', undefined, { cause }));

      // 실행
      await testApp.request('/api/broken/1');

      // 확인
      expect(errorLog.mock.calls[0]?.[0]).toMatchObject({
        code: 'INTERNAL',
        errorName: 'RangeError',
      });
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain('secret-detail');
    });

    it('Error가 아닌 값을 던지면 NonError로 남긴다', async () => {
      // 준비
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
      const testApp = appThatThrows('secret-string');

      // 실행
      await testApp.request('/api/broken/1');

      // 확인
      expect(errorLog.mock.calls[0]?.[0]).toMatchObject({ errorName: 'NonError' });
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain('secret-string');
    });
  });

  describe('예상한 실패(4xx)는', () => {
    it('로그에 에러 종류 이름을 남기지 않는다', async () => {
      // 준비
      const warnLog = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const testApp = appThatThrows(new AppError('SLOT_TAKEN'));

      // 실행
      await testApp.request('/api/broken/1');

      // 확인
      expect(Object.keys(warnLog.mock.calls[0]?.[0] ?? {}).sort()).toEqual([
        'code',
        'requestId',
        'route',
      ]);
    });
  });

  describe('정상 응답도', () => {
    it('X-Request-Id 헤더가 있다', async () => {
      // 실행
      const res = await app.request('/api/health');

      // 확인
      expect(res.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
    });
  });
});
