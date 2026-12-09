import { MAX_PHOTOS_PER_ROOM } from '@shared/constants/room-photos';
import { fixedClock } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { roomMedia } from '@worker/db/schema';
import {
  deleteRoomPhoto,
  listPhotoRooms,
  listRoomPhotos,
  reorderRoomPhotos,
  updateRoomPhotoCaption,
  uploadRoomPhoto,
} from '@worker/services/room-photos';
import { getRoom, listRooms } from '@worker/services/rooms';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { insertRoom, insertStudio } from '../../support/builders';
import { fakeJpeg, fakeWebp, photoSet } from '../../support/photo-files';

const clock = fixedClock('2026-12-08 13:00');

async function setup() {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id, name: '피아노 1' });
  return { db, studio, room };
}

type Setup = Awaited<ReturnType<typeof setup>>;

function upload(
  { db, studio, room }: Setup,
  over: Partial<Parameters<typeof uploadRoomPhoto>[3]> = {},
) {
  return uploadRoomPhoto(db, env.MEDIA, clock, {
    studioId: studio.id,
    roomId: room.id,
    id: crypto.randomUUID(),
    caption: null,
    files: photoSet(),
    ...over,
  });
}

/** R2에 있는 이 방의 파일 이름들 */
async function storedKeys(roomId: string): Promise<string[]> {
  const listed = await env.MEDIA.list({ prefix: `rooms/${roomId}/` });
  return listed.objects.map((o) => o.key).sort();
}

describe('방 사진', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('올리기', () => {
    it('세 벌을 올리면 R2에 파일 세 벌, 장부에 한 줄이 생기고 1280 주소를 돌려준다', async () => {
      // 준비
      const s = await setup();
      const id = crypto.randomUUID();

      // 실행
      const photo = await upload(s, { id, caption: '창가 쪽 피아노' });

      // 확인
      expect(photo).toEqual({
        id,
        src: `/media/rooms/${s.room.id}/${id}-1280.webp`,
        caption: '창가 쪽 피아노',
      });
      expect(await storedKeys(s.room.id)).toEqual([
        `rooms/${s.room.id}/${id}-1280.webp`,
        `rooms/${s.room.id}/${id}-1920.webp`,
        `rooms/${s.room.id}/${id}-640.webp`,
      ]);
      const rows = await s.db.select().from(roomMedia).where(eq(roomMedia.roomId, s.room.id));
      expect(rows).toEqual([
        expect.objectContaining({
          id,
          studioId: s.studio.id,
          kind: 'photo',
          r2Key: `rooms/${s.room.id}/${id}-1280.webp`,
          createdAt: clock.now(),
        }),
      ]);
    });

    it('새 사진은 맨 뒤 순서가 된다', async () => {
      // 준비
      const s = await setup();
      const first = await upload(s);

      // 실행
      const second = await upload(s);

      // 확인
      const photos = await listRoomPhotos(s.db, { studioId: s.studio.id, roomId: s.room.id });
      expect(photos.map((p) => p.id)).toEqual([first.id, second.id]);
    });

    it('JPEG 세 벌도 받고 .jpg 이름으로 저장한다', async () => {
      // 준비
      const s = await setup();

      // 실행
      const photo = await upload(s, { files: photoSet(fakeJpeg) });

      // 확인
      expect(photo.src).toMatch(/-1280\.jpg$/);
      const stored = await env.MEDIA.head(photo.src.replace('/media/', ''));
      expect(stored?.httpMetadata?.contentType).toBe('image/jpeg');
    });

    it('같은 id로 다시 보내면 새로 만들지 않고 그 사진을 돌려준다', async () => {
      // 준비
      const s = await setup();
      const first = await upload(s);

      // 실행
      const again = await upload(s, { id: first.id });

      // 확인
      expect(again).toEqual(first);
      expect(await listRoomPhotos(s.db, { studioId: s.studio.id, roomId: s.room.id })).toHaveLength(
        1,
      );
    });

    it('같은 id가 동시에 두 번 와도 장부 한 줄과 파일 세 벌이 남는다', async () => {
      // 준비
      const s = await setup();
      const id = crypto.randomUUID();

      // 실행
      const [a, b] = await Promise.all([upload(s, { id }), upload(s, { id })]);

      // 확인
      expect(a).toEqual(b);
      expect(await listRoomPhotos(s.db, { studioId: s.studio.id, roomId: s.room.id })).toHaveLength(
        1,
      );
      expect(await storedKeys(s.room.id)).toHaveLength(3);
    });

    it('8장째가 같은 id로 동시에 두 번 와도 PHOTO_LIMIT 없이 그 사진을 돌려주고 파일이 남는다', async () => {
      // 준비
      const s = await setup();
      for (let i = 0; i < MAX_PHOTOS_PER_ROOM - 1; i += 1) await upload(s);
      const id = crypto.randomUUID();

      // 실행
      const [a, b] = await Promise.all([upload(s, { id }), upload(s, { id })]);

      // 확인
      expect(a).toEqual(b);
      expect((await storedKeys(s.room.id)).filter((k) => k.includes(id))).toHaveLength(3);
    });

    it('다른 방에 이미 쓴 id면 VALIDATION', async () => {
      // 준비
      const s = await setup();
      const photo = await upload(s);
      const otherRoom = await insertRoom(s.db, { studioId: s.studio.id });

      // 실행·확인
      await expect(upload({ ...s, room: otherRoom }, { id: photo.id })).rejects.toMatchObject({
        code: 'VALIDATION',
        fields: { id: 'VALIDATION' },
      });
      expect(await storedKeys(otherRoom.id)).toEqual([]);
    });

    it('장부 쓰기 실패 뒤 파일 지우기까지 실패해도 원래 이유(INTERNAL)를 알린다', async () => {
      // 준비
      const s = await setup();
      vi.spyOn(s.db, 'run').mockRejectedValue(new Error('D1_ERROR: storage unavailable'));
      vi.spyOn(env.MEDIA, 'delete').mockRejectedValue(new Error('R2 unavailable'));

      // 실행·확인
      await expect(upload(s)).rejects.toMatchObject({ name: 'AppError', code: 'INTERNAL' });
    });

    it('형식이 WebP·JPEG가 아니면 VALIDATION이고 아무것도 저장하지 않는다', async () => {
      // 준비
      const s = await setup();
      const files = { ...photoSet(), 1280: new Uint8Array(2048) };

      // 실행·확인
      await expect(upload(s, { files })).rejects.toMatchObject({
        code: 'VALIDATION',
        fields: { w1280: 'VALIDATION' },
      });
      expect(await storedKeys(s.room.id)).toEqual([]);
    });

    it('세 벌의 형식이 서로 다르면 VALIDATION', async () => {
      // 준비
      const s = await setup();
      const files = { ...photoSet(), 640: fakeJpeg(640, 480) };

      // 실행·확인
      await expect(upload(s, { files })).rejects.toMatchObject({ code: 'VALIDATION' });
    });

    it('가로가 규격과 다르면 VALIDATION', async () => {
      // 준비
      const s = await setup();
      const files = { ...photoSet(), 1920: fakeWebp(2000, 1500) };

      // 실행·확인
      await expect(upload(s, { files })).rejects.toMatchObject({
        code: 'VALIDATION',
        fields: { w1920: 'VALIDATION' },
      });
    });

    it('4:3이 아니면 VALIDATION', async () => {
      // 준비
      const s = await setup();
      const files = { ...photoSet(), 1280: fakeWebp(1280, 720) };

      // 실행·확인
      await expect(upload(s, { files })).rejects.toMatchObject({ code: 'VALIDATION' });
    });

    it('파일 크기 상한을 넘으면 VALIDATION', async () => {
      // 준비
      const s = await setup();
      const files = { ...photoSet(), 640: fakeWebp(640, 480, 80 * 1024 + 1) };

      // 실행·확인
      await expect(upload(s, { files })).rejects.toMatchObject({
        code: 'VALIDATION',
        fields: { w640: 'VALIDATION' },
      });
    });

    it(`${MAX_PHOTOS_PER_ROOM + 1}장째는 PHOTO_LIMIT이고 파일을 남기지 않는다`, async () => {
      // 준비
      const s = await setup();
      for (let i = 0; i < MAX_PHOTOS_PER_ROOM; i += 1) await upload(s);
      const id = crypto.randomUUID();

      // 실행·확인
      await expect(upload(s, { id })).rejects.toMatchObject({ code: 'PHOTO_LIMIT' });
      expect((await storedKeys(s.room.id)).filter((k) => k.includes(id))).toEqual([]);
    });

    it('다른 업체의 방이면 NOT_FOUND', async () => {
      // 준비
      const s = await setup();
      const other = await insertStudio(s.db);

      // 실행·확인
      await expect(upload({ ...s, studio: other })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });

    it('장부 쓰기가 실패하면 올린 파일을 지우고 INTERNAL', async () => {
      // 준비
      const s = await setup();
      vi.spyOn(s.db, 'run').mockRejectedValue(new Error('D1_ERROR: storage unavailable'));

      // 실행·확인
      await expect(upload(s)).rejects.toMatchObject({ code: 'INTERNAL' });
      expect(await storedKeys(s.room.id)).toEqual([]);
    });
  });

  describe('순서 바꾸기', () => {
    it('방의 사진 전부를 새 순서로 바꾼다 (앞이 대표)', async () => {
      // 준비
      const s = await setup();
      const a = await upload(s);
      const b = await upload(s);
      const c = await upload(s);

      // 실행
      const photos = await reorderRoomPhotos(s.db, {
        studioId: s.studio.id,
        roomId: s.room.id,
        photoIds: [c.id, a.id, b.id],
      });

      // 확인
      expect(photos.map((p) => p.id)).toEqual([c.id, a.id, b.id]);
      const again = await listRoomPhotos(s.db, { studioId: s.studio.id, roomId: s.room.id });
      expect(again.map((p) => p.id)).toEqual([c.id, a.id, b.id]);
    });

    it('빠진 사진이 있으면 VALIDATION', async () => {
      // 준비
      const s = await setup();
      const a = await upload(s);
      await upload(s);

      // 실행·확인
      await expect(
        reorderRoomPhotos(s.db, { studioId: s.studio.id, roomId: s.room.id, photoIds: [a.id] }),
      ).rejects.toMatchObject({ code: 'VALIDATION' });
    });

    it('다른 방의 사진이 섞이거나 같은 사진이 두 번 있으면 VALIDATION', async () => {
      // 준비
      const s = await setup();
      const a = await upload(s);
      const b = await upload(s);
      const otherRoom = await insertRoom(s.db, { studioId: s.studio.id });
      const foreign = await upload({ ...s, room: otherRoom });
      const reorder = (photoIds: string[]) =>
        reorderRoomPhotos(s.db, { studioId: s.studio.id, roomId: s.room.id, photoIds });

      // 실행·확인
      await expect(reorder([a.id, foreign.id])).rejects.toMatchObject({ code: 'VALIDATION' });
      await expect(reorder([a.id, a.id])).rejects.toMatchObject({ code: 'VALIDATION' });
      await expect(reorder([b.id, a.id])).resolves.toHaveLength(2);
    });
  });

  describe('설명 고치기', () => {
    it('설명을 바꾸거나 지운다', async () => {
      // 준비
      const s = await setup();
      const photo = await upload(s, { caption: '처음 설명' });
      const target = { studioId: s.studio.id, roomId: s.room.id, photoId: photo.id };

      // 실행
      const changed = await updateRoomPhotoCaption(s.db, { ...target, caption: '새 설명' });
      const cleared = await updateRoomPhotoCaption(s.db, { ...target, caption: null });

      // 확인
      expect(changed.caption).toBe('새 설명');
      expect(cleared.caption).toBeNull();
    });

    it('없는 사진이면 NOT_FOUND', async () => {
      // 준비
      const s = await setup();

      // 실행·확인
      await expect(
        updateRoomPhotoCaption(s.db, {
          studioId: s.studio.id,
          roomId: s.room.id,
          photoId: crypto.randomUUID(),
          caption: '설명',
        }),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });
  });

  describe('지우기', () => {
    it('지우면 장부 줄과 파일 세 벌이 없어진다', async () => {
      // 준비
      const s = await setup();
      const keep = await upload(s);
      const gone = await upload(s);

      // 실행
      await deleteRoomPhoto(s.db, env.MEDIA, {
        studioId: s.studio.id,
        roomId: s.room.id,
        photoId: gone.id,
      });

      // 확인
      const photos = await listRoomPhotos(s.db, { studioId: s.studio.id, roomId: s.room.id });
      expect(photos.map((p) => p.id)).toEqual([keep.id]);
      expect((await storedKeys(s.room.id)).filter((k) => k.includes(gone.id))).toEqual([]);
    });

    it('다른 업체의 사진이면 NOT_FOUND이고 지우지 않는다', async () => {
      // 준비
      const s = await setup();
      const photo = await upload(s);
      const other = await insertStudio(s.db);

      // 실행·확인
      await expect(
        deleteRoomPhoto(s.db, env.MEDIA, {
          studioId: other.id,
          roomId: s.room.id,
          photoId: photo.id,
        }),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
      expect(await storedKeys(s.room.id)).toHaveLength(3);
    });
  });

  describe('사진 메뉴의 방 목록', () => {
    it('예약 받는 방마다 장수와 대표 사진 주소를 준다', async () => {
      // 준비
      const s = await setup();
      const empty = await insertRoom(s.db, {
        studioId: s.studio.id,
        name: '피아노 2',
        sortOrder: 1,
      });
      const cover = await upload(s);
      await upload(s);

      // 실행
      const rooms = await listPhotoRooms(s.db, s.studio.id);

      // 확인
      expect(rooms).toEqual([
        { roomId: s.room.id, name: '피아노 1', photoCount: 2, coverSrc: cover.src },
        { roomId: empty.id, name: '피아노 2', photoCount: 0, coverSrc: null },
      ]);
    });
  });

  describe('손님 방 보기', () => {
    it('사진이 있는 방은 순서대로 주고, 설명이 없으면 "방 이름 사진 n"으로 읽어 준다', async () => {
      // 준비
      const s = await setup();
      const first = await upload(s, { caption: '방 전체' });
      const second = await upload(s);

      // 실행
      const room = await getRoom(s.db, s.studio.id, s.room.id);

      // 확인
      expect(room.photos).toEqual([
        { src: first.src, alt: '방 전체', isSample: false },
        { src: second.src, alt: '피아노 1 사진 2', isSample: false },
      ]);
    });

    it('사진이 없는 방은 빈 목록을 준다', async () => {
      // 준비
      const s = await setup();

      // 실행
      const room = await getRoom(s.db, s.studio.id, s.room.id);

      // 확인
      expect(room.photos).toEqual([]);
    });
  });
  describe('손님 방 목록', () => {
    it('방마다 첫 사진 한 장을 대표 사진으로 준다', async () => {
      // 준비
      const s = await setup();
      const cover = await upload(s, { caption: '방 전체' });
      await upload(s);

      // 실행
      const rooms = await listRooms(s.db, s.studio.id);

      // 확인
      expect(rooms.map((r) => r.coverPhoto)).toEqual([
        { src: cover.src, alt: '방 전체', isSample: false },
      ]);
    });

    it('방이 여럿이면 방마다 자기 첫 사진을 받고, 순서를 바꾸면 대표 사진도 바뀐다', async () => {
      // 준비
      const s = await setup();
      const other = await insertRoom(s.db, {
        studioId: s.studio.id,
        name: '피아노 2',
        sortOrder: 9,
      });
      const first = await upload(s);
      const second = await upload(s);
      const otherCover = await upload({ ...s, room: other });
      await reorderRoomPhotos(s.db, {
        studioId: s.studio.id,
        roomId: s.room.id,
        photoIds: [second.id, first.id],
      });

      // 실행
      const rooms = await listRooms(s.db, s.studio.id);

      // 확인
      expect(rooms.map((r) => [r.id, r.coverPhoto?.src])).toEqual([
        [s.room.id, second.src],
        [other.id, otherCover.src],
      ]);
    });

    it('다른 업체 방의 사진은 대표 사진으로 섞이지 않는다', async () => {
      // 준비: 다른 업체 방에만 사진이 있다
      const s = await setup();
      const otherStudio = await setup();
      await upload(otherStudio);

      // 실행
      const rooms = await listRooms(s.db, s.studio.id);

      // 확인
      expect(rooms.map((r) => r.coverPhoto)).toEqual([null]);
    });

    it('사진이 없는 방은 대표 사진이 없다(null)', async () => {
      // 준비
      const s = await setup();

      // 실행
      const rooms = await listRooms(s.db, s.studio.id);

      // 확인
      expect(rooms.map((r) => r.coverPhoto)).toEqual([null]);
    });
  });
});
