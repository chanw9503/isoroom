import { roomDetailSchema, roomListSchema } from '@shared/schemas/room';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { studios } from '@worker/db/schema';
import { eq } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';

import { insertRoom, insertStudio } from '../../support/builders';

describe('방 정보 API', () => {
  // 이 서버가 맡은 업체 (wrangler.jsonc의 STUDIO_ID). 파일 안 모든 테스트의 바탕
  beforeAll(async () => {
    await insertStudio(getDb(env), { id: env.STUDIO_ID });
  });

  describe('GET /api/rooms', () => {
    it('이 업체의 예약 받는 방만 순서대로 준다', async () => {
      // 준비
      const db = getDb(env);
      const studio = { id: env.STUDIO_ID };
      const other = await insertStudio(db);
      await insertRoom(db, {
        studioId: studio.id,
        id: `${studio.id}_b`,
        name: '피아노 2',
        sortOrder: 2,
      });
      await insertRoom(db, {
        studioId: studio.id,
        id: `${studio.id}_a`,
        name: '피아노 1',
        sortOrder: 1,
      });
      await insertRoom(db, { studioId: studio.id, id: `${studio.id}_off`, isActive: false });
      await insertRoom(db, { studioId: other.id });

      // 실행
      const res = await app.request('/api/rooms', {}, env);

      // 확인
      expect(res.status).toBe(200);
      const body = roomListSchema.parse(await res.json());
      expect(body.rooms.map((r) => r.name)).toEqual(['피아노 1', '피아노 2']);
    });

    it('홈 지도에 그릴 수 있게 방 위치(layout3d)를 함께 준다', async () => {
      // 준비
      const db = getDb(env);
      const layout3d = { x: 10, z: 4, width: 3, depth: 2.5 };
      const room = await insertRoom(db, {
        studioId: env.STUDIO_ID,
        id: `${env.STUDIO_ID}_map`,
        layout3d,
      });

      // 실행
      const res = await app.request('/api/rooms', {}, env);

      // 확인
      const body = roomListSchema.parse(await res.json());
      expect(body.rooms.find((r) => r.id === room.id)?.layout3d).toEqual(layout3d);
    });
    it('홈 지도에 그릴 수 있게 층 크기와 문 위치(floorLayout)를 함께 준다', async () => {
      // 준비: 장부에는 벽·창문도 있지만 손님 화면에는 크기와 문만 나간다
      const db = getDb(env);
      const doors = [
        { x: 10, z: 8.75, length: 0.9, axis: 'z', kind: 'room' },
        { x: 20, z: 8.5, length: 3, axis: 'x', kind: 'entrance' },
      ];
      await db
        .update(studios)
        .set({ floorLayout: { width: 20, depth: 12, doors, walls: [{ a: 1 }], windows: [] } })
        .where(eq(studios.id, env.STUDIO_ID));

      // 실행
      const res = await app.request('/api/rooms', {}, env);

      // 확인
      const body = roomListSchema.parse(await res.json());
      expect(body.floorLayout).toEqual({ width: 20, depth: 12, doors });
    });

    it('방 목록에는 방 안 배치(scene3d)를 넣지 않는다 (첫 화면이 가볍게)', async () => {
      // 준비
      const db = getDb(env);
      await insertRoom(db, {
        studioId: env.STUDIO_ID,
        id: `${env.STUDIO_ID}_list-scene`,
        scene3d: { floor: 'oak', walls: [], items: [] },
      });

      // 실행
      const res = await app.request('/api/rooms', {}, env);

      // 확인
      const body = (await res.json()) as { rooms: Record<string, unknown>[] };
      expect(body.rooms.length).toBeGreaterThan(0);
      expect(body.rooms.every((room) => !('scene3d' in room))).toBe(true);
    });

    it('장부의 층 배치 모양이 틀리면 내용을 내보내지 않고 500 INTERNAL이다', async () => {
      // 준비
      const db = getDb(env);
      await db
        .update(studios)
        .set({ floorLayout: { width: -1, doors: 'x' } })
        .where(eq(studios.id, env.STUDIO_ID));

      // 실행
      const res = await app.request('/api/rooms', {}, env);

      // 확인
      expect(res.status).toBe(500);
      expect(await res.json()).toMatchObject({ code: 'INTERNAL' });
    });
  });

  describe('GET /api/rooms/:roomId', () => {
    it('방 정보를 주고, 계좌·도어락 같은 업체 정보는 넣지 않는다', async () => {
      // 준비
      const db = getDb(env);
      const room = await insertRoom(db, {
        studioId: env.STUDIO_ID,
        id: `${env.STUDIO_ID}_grand`,
        name: '그랜드룸',
        hourlyRate: 15000,
      });

      // 실행
      const res = await app.request(`/api/rooms/${room.id}`, {}, env);

      // 확인
      expect(res.status).toBe(200);
      const text = await res.text();
      const body = roomDetailSchema.parse(JSON.parse(text));
      expect(body).toMatchObject({ id: room.id, name: '그랜드룸', hourlyRate: 15000 });
      expect(text).not.toMatch(/door|bank|도어락/i);
    });

    it('3D로 그릴 방 안 배치(scene3d)를 함께 준다', async () => {
      // 준비
      const db = getDb(env);
      const scene3d = {
        floor: 'oak',
        door: { wall: 'W', at: 2.1, width: 0.85 },
        walls: [{ wall: 'N', kind: 'track', at: 1.5, width: 2.6 }],
        items: [{ kind: 'upright', x: 1.45, z: 0.36, rot: 0 }],
      };
      const room = await insertRoom(db, {
        studioId: env.STUDIO_ID,
        id: `${env.STUDIO_ID}_scene`,
        scene3d,
      });

      // 실행
      const res = await app.request(`/api/rooms/${room.id}`, {}, env);

      // 확인
      const body = roomDetailSchema.parse(await res.json());
      expect(body.scene3d).toEqual(scene3d);
    });

    it('방 안 배치가 없는 방은 scene3d가 null이다', async () => {
      // 준비
      const db = getDb(env);
      const room = await insertRoom(db, { studioId: env.STUDIO_ID, id: `${env.STUDIO_ID}_bare` });

      // 실행
      const res = await app.request(`/api/rooms/${room.id}`, {}, env);

      // 확인
      const body = roomDetailSchema.parse(await res.json());
      expect(body.scene3d).toBeNull();
    });

    it('장부의 방 안 배치 모양이 틀리면 내보내지 않고 null로 준다 (예약은 2D로 계속)', async () => {
      // 준비
      const db = getDb(env);
      const room = await insertRoom(db, {
        studioId: env.STUDIO_ID,
        id: `${env.STUDIO_ID}_broken`,
        scene3d: { floor: 'marble', items: 'x' },
      });

      // 실행
      const res = await app.request(`/api/rooms/${room.id}`, {}, env);

      // 확인
      expect(res.status).toBe(200);
      const body = roomDetailSchema.parse(await res.json());
      expect(body.scene3d).toBeNull();
    });

    it('없는 방은 404 NOT_FOUND다', async () => {
      // 실행
      const res = await app.request('/api/rooms/nope', {}, env);

      // 확인
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({ code: 'NOT_FOUND' });
    });

    it('다른 업체의 방은 404 NOT_FOUND다', async () => {
      // 준비
      const db = getDb(env);
      const other = await insertStudio(db);
      const room = await insertRoom(db, { studioId: other.id });

      // 실행
      const res = await app.request(`/api/rooms/${room.id}`, {}, env);

      // 확인
      expect(res.status).toBe(404);
    });

    it('예약을 받지 않는 방은 404 NOT_FOUND다', async () => {
      // 준비
      const db = getDb(env);
      const room = await insertRoom(db, {
        studioId: env.STUDIO_ID,
        id: `${env.STUDIO_ID}_closed`,
        isActive: false,
      });

      // 실행
      const res = await app.request(`/api/rooms/${room.id}`, {}, env);

      // 확인
      expect(res.status).toBe(404);
    });
  });
});
