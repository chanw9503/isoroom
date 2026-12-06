import { Hono } from 'hono';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { getRoom, listRooms } from '../services/rooms';

/** 손님용 방 정보 */
export const publicRooms = new Hono<AppEnv>()
  .get('/rooms', async (c) => {
    const rooms = await listRooms(getDb(c.env), c.env.STUDIO_ID);
    return c.json({ rooms });
  })
  .get('/rooms/:roomId', async (c) => {
    const room = await getRoom(getDb(c.env), c.env.STUDIO_ID, c.req.param('roomId'));
    return c.json(room);
  });
