import { describe, expect, it } from 'vitest';

import type { ProblemDetails } from '@shared/errors/problem-details';

import { ApiError, parseResponse } from './api-client';

function problemResponse(body: ProblemDetails): Response {
  return new Response(JSON.stringify(body), {
    status: body.status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

async function catchError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('실패해야 하는데 성공했습니다');
}

describe('서버 응답 해석', () => {
  it('204(본문 없음) 성공은 본문을 읽지 않고 undefined로 끝난다', async () => {
    // 준비
    const response = new Response(null, { status: 204 });

    // 실행·확인
    await expect(parseResponse<void>(Promise.resolve(response))).resolves.toBeUndefined();
  });

  it('Problem Details 404는 NOT_FOUND ApiError가 된다', async () => {
    // 준비
    const response = problemResponse({
      type: 'about:blank',
      title: 'NOT_FOUND',
      status: 404,
      code: 'NOT_FOUND',
      requestId: 'req-1',
    });

    // 실행
    const error = await catchError(parseResponse(Promise.resolve(response)));

    // 확인
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'NOT_FOUND', status: 404, requestId: 'req-1' });
  });

  it('fields가 있으면 ApiError에 담긴다', async () => {
    // 준비
    const response = problemResponse({
      type: 'about:blank',
      title: 'VALIDATION',
      status: 400,
      code: 'VALIDATION',
      requestId: 'req-2',
      fields: { phone: 'VALIDATION' },
    });

    // 실행
    const error = await catchError(parseResponse(Promise.resolve(response)));

    // 확인
    expect(error).toMatchObject({ code: 'VALIDATION', fields: { phone: 'VALIDATION' } });
  });

  it('JSON이 아닌 502 응답은 INTERNAL ApiError가 된다', async () => {
    // 준비
    const response = new Response('<html>Bad gateway</html>', { status: 502 });

    // 실행
    const error = await catchError(parseResponse(Promise.resolve(response)));

    // 확인
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'INTERNAL', status: 502, requestId: null });
  });

  it('형식이 다른 JSON 에러는 INTERNAL ApiError가 된다', async () => {
    // 준비
    const response = new Response(JSON.stringify({ message: 'oops' }), { status: 400 });

    // 실행
    const error = await catchError(parseResponse(Promise.resolve(response)));

    // 확인
    expect(error).toMatchObject({ code: 'INTERNAL', status: 400 });
  });

  it('네트워크 실패는 NETWORK ApiError가 된다', async () => {
    // 실행
    const error = await catchError(parseResponse(Promise.reject(new TypeError('Failed to fetch'))));

    // 확인
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'NETWORK', status: 0 });
  });

  it('성공 응답은 JSON 본문을 돌려준다', async () => {
    // 준비
    const response = Response.json({ status: 'ok' });

    // 실행
    const body = await parseResponse<{ status: string }>(Promise.resolve(response));

    // 확인
    expect(body).toEqual({ status: 'ok' });
  });
});
