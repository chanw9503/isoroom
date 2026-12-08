import { PHOTO_MAX_BYTES, PHOTO_WIDTHS, type PhotoWidth } from '@shared/constants/room-photos';
import type { ErrorCode } from '@shared/errors/error-codes';
import {
  reorderRoomPhotosBodySchema,
  updateRoomPhotoBodySchema,
  uploadRoomPhotoFieldsSchema,
} from '@shared/schemas/room-photo';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput, readJson } from '../lib/parse-input';
import {
  deleteRoomPhoto,
  listPhotoRooms,
  listRoomPhotos,
  reorderRoomPhotos,
  updateRoomPhotoCaption,
  uploadRoomPhoto,
} from '../services/room-photos';

type FormBody = Record<string, string | File | (string | File)[]>;

/** 올리기 양식의 파일 세 벌 (칸 이름 w640·w1280·w1920). 빠진 칸은 fields로 알린다 */
async function photoFilesOf(body: FormBody): Promise<Record<PhotoWidth, Uint8Array>> {
  const fields: Record<string, ErrorCode> = {};
  const entries = await Promise.all(
    PHOTO_WIDTHS.map(async (w) => {
      const value = body[`w${w}`];
      if (!(value instanceof File)) {
        fields[`w${w}`] = 'VALIDATION';
        return [w, new Uint8Array()] as const;
      }
      return [w, new Uint8Array(await value.arrayBuffer())] as const;
    }),
  );
  if (Object.keys(fields).length > 0) throw new AppError('VALIDATION', fields);
  return Object.fromEntries(entries) as Record<PhotoWidth, Uint8Array>;
}

/** 세 벌 크기 상한의 합 + 양식 칸 여유 */
const MAX_UPLOAD_BYTES = PHOTO_WIDTHS.reduce((sum, w) => sum + PHOTO_MAX_BYTES[w], 0) + 16 * 1024;

/** 상한을 넘는 본문은 읽기(파싱) 전에 거절한다. 파일마다 상한은 서비스가 다시 확인한다 */
const uploadLimit = bodyLimit({
  maxSize: MAX_UPLOAD_BYTES,
  onError: () => {
    throw new AppError('VALIDATION');
  },
});

/** 사장님 방 사진. 인증은 app.ts에서 /admin/* 전체에 붙인다 (admin-auth). */
export const adminRoomPhotos = new Hono<AppEnv>()
  .get('/admin/room-photos', async (c) => {
    const rooms = await listPhotoRooms(getDb(c.env), c.env.STUDIO_ID);
    return c.json({ rooms });
  })
  .get('/admin/rooms/:roomId/photos', async (c) => {
    const photos = await listRoomPhotos(getDb(c.env), {
      studioId: c.env.STUDIO_ID,
      roomId: c.req.param('roomId'),
    });
    return c.json({ photos });
  })
  .post('/admin/rooms/:roomId/photos', uploadLimit, async (c) => {
    const body: FormBody = await c.req.parseBody({ all: true }).catch(() => {
      throw new AppError('VALIDATION');
    });
    const { id, caption } = parseInput(uploadRoomPhotoFieldsSchema, {
      id: body.id,
      caption: body.caption,
    });
    const photo = await uploadRoomPhoto(getDb(c.env), c.env.MEDIA, systemClock, {
      studioId: c.env.STUDIO_ID,
      roomId: c.req.param('roomId'),
      id,
      caption,
      files: await photoFilesOf(body),
    });
    return c.json(photo);
  })
  .put('/admin/rooms/:roomId/photos/order', async (c) => {
    const { photoIds } = parseInput(reorderRoomPhotosBodySchema, await readJson(c));
    const photos = await reorderRoomPhotos(getDb(c.env), {
      studioId: c.env.STUDIO_ID,
      roomId: c.req.param('roomId'),
      photoIds,
    });
    return c.json({ photos });
  })
  .patch('/admin/rooms/:roomId/photos/:photoId', async (c) => {
    const { caption } = parseInput(updateRoomPhotoBodySchema, await readJson(c));
    const photo = await updateRoomPhotoCaption(getDb(c.env), {
      studioId: c.env.STUDIO_ID,
      roomId: c.req.param('roomId'),
      photoId: c.req.param('photoId'),
      caption,
    });
    return c.json(photo);
  })
  .delete('/admin/rooms/:roomId/photos/:photoId', async (c) => {
    await deleteRoomPhoto(getDb(c.env), c.env.MEDIA, {
      studioId: c.env.STUDIO_ID,
      roomId: c.req.param('roomId'),
      photoId: c.req.param('photoId'),
    });
    return c.body(null, 204);
  });
