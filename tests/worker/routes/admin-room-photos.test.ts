import { PHOTO_WIDTHS } from '@shared/constants/room-photos';
import {
  adminPhotoRoomListSchema,
  adminRoomPhotoListSchema,
  adminRoomPhotoSchema,
} from '@shared/schemas/room-photo';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';

import { insertRoom, insertStudio } from '../../support/builders';
import { photoSet } from '../../support/photo-files';

/** 사장님 Worker를 내 컴퓨터에서 띄운 상태 (인증 건너뛰기는 localhost에서만 켜진다) */
const ownerEnv = { ...env, ADMIN_ENABLED: '1', ADMIN_AUTH_BYPASS: 'local' };

function uploadForm(id = crypto.randomUUID(), caption?: string): FormData {
  const form = new FormData();
  form.set('id', id);
  if (caption !== undefined) form.set('caption', caption);
  const files = photoSet();
  for (const w of PHOTO_WIDTHS) form.set(`w${w}`, new File([files[w]], `${w}.webp`));
  return form;
}

describe('사장님 방 사진 API', () => {
  beforeAll(async () => {
    await insertStudio(getDb(env), { id: env.STUDIO_ID });
  });

  async function room(name = '피아노 1') {
    return insertRoom(getDb(env), { studioId: env.STUDIO_ID, name });
  }

  it('올리면 사진을 돌려주고, 목록에 보인다', async () => {
    // 준비
    const target = await room();
    const id = crypto.randomUUID();

    // 실행
    const res = await app.request(
      `/api/admin/rooms/${target.id}/photos`,
      { method: 'POST', body: uploadForm(id, '방 전체') },
      ownerEnv,
    );

    // 확인
    expect(res.status).toBe(200);
    expect(adminRoomPhotoSchema.parse(await res.json())).toMatchObject({ id, caption: '방 전체' });
    const list = await app.request(`/api/admin/rooms/${target.id}/photos`, {}, ownerEnv);
    expect(adminRoomPhotoListSchema.parse(await list.json()).photos.map((p) => p.id)).toEqual([id]);
  });

  it('파일 칸이 빠지면 400 VALIDATION과 그 칸 이름을 준다', async () => {
    // 준비
    const target = await room();
    const form = uploadForm();
    form.delete('w1920');

    // 실행
    const res = await app.request(
      `/api/admin/rooms/${target.id}/photos`,
      { method: 'POST', body: form },
      ownerEnv,
    );

    // 확인
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'VALIDATION', fields: { w1920: 'VALIDATION' } });
  });

  it('본문이 세 벌 상한의 합보다 크면 읽기 전에 400 VALIDATION', async () => {
    // 준비
    const target = await room();
    const form = uploadForm();
    form.set('w1920', new File([new Uint8Array(900 * 1024)], 'big.webp'));

    // 실행
    const res = await app.request(
      `/api/admin/rooms/${target.id}/photos`,
      { method: 'POST', body: form },
      ownerEnv,
    );

    // 확인
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'VALIDATION' });
  });

  it('id가 UUID 모양이 아니면 400 VALIDATION', async () => {
    // 준비
    const target = await room();

    // 실행
    const res = await app.request(
      `/api/admin/rooms/${target.id}/photos`,
      { method: 'POST', body: uploadForm('../../etc') },
      ownerEnv,
    );

    // 확인
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ fields: { id: 'VALIDATION' } });
  });

  it('순서 바꾸기, 설명 고치기, 지우기가 된다', async () => {
    // 준비
    const target = await room();
    const base = `/api/admin/rooms/${target.id}/photos`;
    const json = { 'Content-Type': 'application/json' };
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    await app.request(base, { method: 'POST', body: uploadForm(a) }, ownerEnv);
    await app.request(base, { method: 'POST', body: uploadForm(b) }, ownerEnv);

    // 실행
    const reordered = await app.request(
      `${base}/order`,
      { method: 'PUT', headers: json, body: JSON.stringify({ photoIds: [b, a] }) },
      ownerEnv,
    );
    const captioned = await app.request(
      `${base}/${a}`,
      { method: 'PATCH', headers: json, body: JSON.stringify({ caption: '  피아노 정면 ' }) },
      ownerEnv,
    );
    const deleted = await app.request(`${base}/${b}`, { method: 'DELETE' }, ownerEnv);

    // 확인
    expect(adminRoomPhotoListSchema.parse(await reordered.json()).photos.map((p) => p.id)).toEqual([
      b,
      a,
    ]);
    expect(adminRoomPhotoSchema.parse(await captioned.json()).caption).toBe('피아노 정면');
    expect(deleted.status).toBe(204);
    const list = await app.request(base, {}, ownerEnv);
    expect(adminRoomPhotoListSchema.parse(await list.json()).photos.map((p) => p.id)).toEqual([a]);
  });

  it('사진 메뉴의 방 목록을 준다', async () => {
    // 준비
    const target = await room('관현악 A');

    // 실행
    const res = await app.request('/api/admin/room-photos', {}, ownerEnv);

    // 확인
    expect(res.status).toBe(200);
    expect(adminPhotoRoomListSchema.parse(await res.json()).rooms).toContainEqual({
      roomId: target.id,
      name: '관현악 A',
      photoCount: 0,
      coverSrc: null,
    });
  });

  it('없는 방이면 404 NOT_FOUND', async () => {
    // 실행
    const res = await app.request('/api/admin/rooms/no-such-room/photos', {}, ownerEnv);

    // 확인
    expect(res.status).toBe(404);
  });

  it('사장님 인증이 없으면 401', async () => {
    // 준비
    const target = await room();

    // 실행
    const res = await app.request(
      `/api/admin/rooms/${target.id}/photos`,
      { method: 'POST', body: uploadForm() },
      { ...env, ADMIN_ENABLED: '1' },
    );

    // 확인
    expect(res.status).toBe(401);
  });

  it('손님 Worker(ADMIN_ENABLED 없음)에서는 사진을 올릴 수 없다', async () => {
    // 준비
    const target = await room();

    // 실행
    const res = await app.request(
      `/api/admin/rooms/${target.id}/photos`,
      { method: 'POST', body: uploadForm() },
      { ...env, ADMIN_AUTH_BYPASS: 'local' },
    );

    // 확인
    expect(res.status).toBe(401);
  });
});
