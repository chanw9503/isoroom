import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

/** 방 3D 배치 칸(scene_3d)을 더하는 마이그레이션 번호 */
const SCENE_MIGRATION = '0002';

describe('마이그레이션', () => {
  describe('방 3D 배치 칸 더하기', () => {
    it('적용 뒤 기존 방 줄 수가 그대로이고 scene_3d는 비어 있다', async () => {
      // 준비: 배치 칸이 생기기 전 장부에 업체 하나와 방 두 개
      const db = env.MIGRATION_TEST_DB;
      const before = env.TEST_MIGRATIONS.filter((m) => m.name < SCENE_MIGRATION);
      await applyD1Migrations(db, before);
      await db.batch([
        db.prepare(
          `INSERT INTO studios (id, name, address, bank_name, bank_account, bank_holder, door_guide, owner_phone, owner_email, floor_layout, created_at, updated_at)
           VALUES ('s', '업체', '주소', '은행', '000', '예금주', '안내', '01000000000', 'a@example.com', '{}', 0, 0)`,
        ),
        ...['s_a', 's_b'].map((id) =>
          db
            .prepare(
              `INSERT INTO rooms (id, studio_id, name, kind, booking_mode, capacity, hourly_rate, equipment, layout_3d, sort_order, is_active, created_at, updated_at)
               VALUES (?, 's', '방', 'practice', 'instant', 2, 8000, '[]', '{"x":0,"z":0,"width":3,"depth":3}', 0, 1, 0, 0)`,
            )
            .bind(id),
        ),
      ]);

      // 실행
      await applyD1Migrations(db, env.TEST_MIGRATIONS);

      // 확인
      const rows = await db.prepare('SELECT id, scene_3d FROM rooms ORDER BY id').all();
      expect(rows.results).toEqual([
        { id: 's_a', scene_3d: null },
        { id: 's_b', scene_3d: null },
      ]);
    });
  });
});
