import { Hono } from 'hono';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { getFloorLayout, getRoom, listRooms } from '../services/rooms';

/** 손님용 방 정보 */
export const publicRooms = new Hono<AppEnv>()
  .get('/rooms', async (c) => {
    const db = getDb(c.env);
    const [rooms, floorLayout] = await Promise.all([
      listRooms(db, c.env.STUDIO_ID),
      getFloorLayout(db, c.env.STUDIO_ID),
    ]);
    return c.json({ rooms, floorLayout });
  })
  .get('/rooms/:roomId', async (c) => {
    const room = await getRoom(getDb(c.env), c.env.STUDIO_ID, c.req.param('roomId'));
    return c.json(room);
  });
