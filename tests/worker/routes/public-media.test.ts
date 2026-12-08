import { mediaApp } from '@worker/app';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { fakeWebp } from '../../support/photo-files';

describe('사진 내보내기 /media', () => {
  it('R2 파일을 형식에 맞는 Content-Type과 1년 보관 머리말로 보낸다', async () => {
    // 준비
    const key = `rooms/room-media-a/${crypto.randomUUID()}-1280.webp`;
    const file = fakeWebp(1280, 960);
    await env.MEDIA.put(key, file, { httpMetadata: { contentType: 'image/webp' } });

    // 실행
    const res = await mediaApp.request(`/media/${key}`, {}, env);

    // 확인
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(file);
  });

  it('사진 안의 내용이 실행되지 않게 CSP로 막는다', async () => {
    // 준비
    const key = `rooms/room-media-b/${crypto.randomUUID()}-640.webp`;
    await env.MEDIA.put(key, fakeWebp(640, 480), { httpMetadata: { contentType: 'image/webp' } });

    // 실행
    const res = await mediaApp.request(`/media/${key}`, {}, env);

    // 확인
    expect(res.headers.get('Content-Security-Policy')).toBe("default-src 'none'");
  });

  it('없는 파일은 404', async () => {
    // 실행
    const res = await mediaApp.request('/media/rooms/none/nothing-1280.webp', {}, env);

    // 확인
    expect(res.status).toBe(404);
  });

  it('rooms/ 밖의 파일은 있어도 404', async () => {
    // 준비
    await env.MEDIA.put('private/secret.webp', fakeWebp(10, 10));

    // 실행
    const res = await mediaApp.request('/media/private/secret.webp', {}, env);

    // 확인
    expect(res.status).toBe(404);
  });
});
