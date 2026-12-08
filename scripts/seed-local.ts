/**
 * 리앙 스튜디오(seed/lien-musicstudio.json)를 **로컬** D1에 넣는다. 운영 DB에는 넣지 않는다 (사람이 따로 결정).
 * 실행: pnpm db:seed:local (먼저 pnpm db:migrate:local)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

// src/shared/schemas/room.ts의 layout3dSchema와 같은 모양 (scripts는 src를 import하지 않는다)
const layout3dSchema = z.object({
  x: z.number(),
  z: z.number(),
  width: z.number().positive(),
  depth: z.number().positive(),
});

// src/shared/schemas/room.ts의 floorDoorSchema와 같은 모양
const floorDoorSchema = z.object({
  x: z.number(),
  z: z.number(),
  length: z.number().positive(),
  axis: z.enum(['x', 'z']),
  kind: z.enum(['room', 'entrance']),
});

// 손님 화면에 나가는 width·depth·doors는 검사하고, 벽·창문 같은 나머지는 그대로 둔다
const floorLayoutSchema = z.looseObject({
  width: z.number().positive(),
  depth: z.number().positive(),
  doors: z.array(floorDoorSchema),
});

const roomSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+_[a-z0-9-]+$/),
  name: z.string().min(1),
  kind: z.enum(['practice', 'hall']),
  bookingMode: z.enum(['instant', 'inquiry']),
  capacity: z.number().int().positive(),
  hourlyRate: z.number().int().nonnegative(),
  equipment: z.array(z.string()),
  layout3d: layout3dSchema,
  // 방 안 3D 배치. 형식 검사는 src/shared/schemas/room-scene.ts가 하고
  // (샘플 6개는 그 테스트가 검사), 여기서는 JSON 객체인지만 본다
  scene: z.looseObject({}).optional(),
  sortOrder: z.number().int(),
});

export const seedSchema = z
  .object({
    studio: z.object({
      id: z.string().regex(/^[a-z0-9-]+$/),
      name: z.string().min(1),
      address: z.string().min(1),
      bankName: z.string().min(1),
      bankAccount: z.string().min(1),
      bankHolder: z.string().min(1),
      doorGuide: z.string().min(1),
      ownerPhone: z.string().regex(/^01\d{8,9}$/),
      ownerEmail: z.email(),
      floorLayout: floorLayoutSchema,
    }),
    rooms: z.array(roomSchema).min(1),
  })
  .refine((seed) => seed.rooms.every((room) => room.id.startsWith(`${seed.studio.id}_`)), {
    message: '방 id는 "<업체 id>_"로 시작해야 한다',
    path: ['rooms'],
  });

export type Seed = z.infer<typeof seedSchema>;

/** SQL 문자열 값. 작은따옴표는 두 번 쓴다. */
function q(value: string | number | boolean): string {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? '1' : '0';
  return `'${value.replaceAll("'", "''")}'`;
}

const json = (value: unknown) => q(JSON.stringify(value));

/** 샘플 데이터를 INSERT 문으로 바꾼다. `at`은 만든 시각(UTC 밀리초). */
export function seedToSql(seed: Seed, at: number): string {
  const s = seed.studio;
  const lines = [
    `INSERT INTO studios (id, name, address, bank_name, bank_account, bank_holder, door_guide, owner_phone, owner_email, floor_layout, created_at, updated_at) VALUES (${[s.id, s.name, s.address, s.bankName, s.bankAccount, s.bankHolder, s.doorGuide, s.ownerPhone, s.ownerEmail].map(q).join(', ')}, ${json(s.floorLayout)}, ${at}, ${at});`,
    ...seed.rooms.map(
      (r) =>
        `INSERT INTO rooms (id, studio_id, name, kind, booking_mode, capacity, hourly_rate, equipment, layout_3d, scene_3d, sort_order, is_active, created_at, updated_at) VALUES (${[r.id, s.id, r.name, r.kind, r.bookingMode, r.capacity, r.hourlyRate].map(q).join(', ')}, ${json(r.equipment)}, ${json(r.layout3d)}, ${r.scene ? json(r.scene) : 'NULL'}, ${r.sortOrder}, 1, ${at}, ${at});`,
    ),
  ];
  return `${lines.join('\n')}\n`;
}

if (import.meta.main) {
  const seed = seedSchema.parse(JSON.parse(readFileSync('seed/lien-musicstudio.json', 'utf8')));
  const file = join(mkdtempSync(join(tmpdir(), 'isoroom-seed-')), 'seed.sql');
  // 스크립트에서 시각은 이것 하나뿐이라 kst.ts를 끌어오지 않는다 (scripts/는 린트 규칙 밖)
  writeFileSync(file, seedToSql(seed, Date.now()));
  execFileSync(
    'pnpm',
    ['exec', 'wrangler', 'd1', 'execute', 'isoroom', '--local', `--file=${file}`],
    {
      stdio: 'inherit',
    },
  );
}
