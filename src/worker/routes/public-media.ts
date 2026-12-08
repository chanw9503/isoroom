import { MEDIA_PATH } from '@shared/constants/room-photos';
import { Hono } from 'hono';

import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';

/** 사진은 바뀌면 이름(무작위 id)이 바뀌므로 오래 보관해도 된다 */
const ONE_YEAR_IMMUTABLE = 'public, max-age=31536000, immutable';

/**
 * 방 사진 파일 (/media/rooms/…). 손님 Worker가 R2에서 읽어 보낸다.
 * rooms/ 아래만 내보내고, 그 밖은 있어도 NOT_FOUND.
 */
export const publicMedia = new Hono<AppEnv>().get('/media/rooms/*', async (c) => {
  const key = c.req.path.slice(MEDIA_PATH.length);
  const object = await c.env.MEDIA.get(key);
  if (!object) throw new AppError('NOT_FOUND');
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', ONE_YEAR_IMMUTABLE);
  headers.set('X-Content-Type-Options', 'nosniff');
  // 머리만 맞고 뒤는 아무 내용인 파일이 있어도 브라우저가 실행하지 않게
  headers.set('Content-Security-Policy', "default-src 'none'");
  return new Response(object.body, { headers });
});
