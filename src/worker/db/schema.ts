/**
 * 예약 장부 스키마. 설계 원본: docs/architecture/data-model.md
 * - 칼럼 이름은 Drizzle `casing: 'snake_case'`로 바뀐다 (studioId → studio_id).
 * - 시각 기본값(CURRENT_TIMESTAMP)을 쓰지 않는다. `*_at`은 서버가 kst.ts로 넣는 UTC 밀리초.
 * - 영업시간 같은 정책 값은 CHECK에 넣지 않는다 (SQLite는 CHECK를 바꾸려면 표를 다시 만들어야 함).
 */
import type { Layout3d } from '@shared/schemas/room';
import {
  ACTORS,
  BOOKING_MODES,
  BOOKING_SOURCES,
  BOOKING_STATUSES,
  INQUIRY_STATUSES,
} from '@shared/constants/booking-status';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/** CHECK에 쓰는 'a', 'b' 목록 (값은 이 파일 안의 상수뿐이라 그대로 넣어도 안전) */
const inList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

/** 날짜 형식 YYYY-MM-DD. `2026-12-6`이 다른 칸이 되는 것을 장부가 막는다. */
const DATE_GLOB = sql.raw(`'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`);

/** DB가 받는 예약 상태: POC 상태 + v1에서 쓸 5개 (미리 열어 두어 표를 다시 만들지 않음) */
export const DB_BOOKING_STATUSES = [
  ...BOOKING_STATUSES,
  'payment_checking',
  'refund_pending',
  'refunded',
  'completed',
  'no_show',
] as const;
const SOURCES = BOOKING_SOURCES;

export const studios = sqliteTable('studios', {
  id: text().primaryKey(),
  name: text().notNull(),
  address: text().notNull(),
  bankName: text().notNull(),
  bankAccount: text().notNull(),
  bankHolder: text().notNull(),
  /** 출입 안내(도어락 비밀번호 포함). 확정 상태에서만 내보낸다. */
  doorGuide: text().notNull(),
  ownerPhone: text().notNull(),
  ownerEmail: text().notNull(),
  floorLayout: text({ mode: 'json' }).notNull(),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull(),
});

export const rooms = sqliteTable(
  'rooms',
  {
    /** 업체 이름을 앞에 붙인 id. 예) lien-musicstudio_piano-1 */
    id: text().primaryKey(),
    studioId: text()
      .notNull()
      .references(() => studios.id),
    name: text().notNull(),
    kind: text({ enum: ['practice', 'hall'] }).notNull(),
    bookingMode: text({ enum: BOOKING_MODES }).notNull(),
    capacity: integer().notNull(),
    hourlyRate: integer().notNull(),
    equipment: text({ mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    layout3d: text('layout_3d', { mode: 'json' }).$type<Layout3d>().notNull(),
    gltfUrl: text(),
    /**
     * 방 안 3D 배치 (형식: shared/schemas/room-scene.ts). 비어 있으면 화면은 사진 자리.
     * 장부 값은 믿지 않고 내보낼 때 다시 검사하므로 unknown으로 둔다.
     */
    scene3d: text('scene_3d', { mode: 'json' }).$type<unknown>(),
    sortOrder: integer().notNull(),
    isActive: integer({ mode: 'boolean' }).notNull().default(true),
    createdAt: integer().notNull(),
    updatedAt: integer().notNull(),
  },
  (t) => [
    check('rooms_kind', sql`${t.kind} IN (${inList(['practice', 'hall'])})`),
    check('rooms_booking_mode', sql`${t.bookingMode} IN (${inList(BOOKING_MODES)})`),
    check('rooms_capacity', sql`${t.capacity} > 0`),
    check('rooms_hourly_rate', sql`${t.hourlyRate} >= 0`),
  ],
);

export const roomMedia = sqliteTable(
  'room_media',
  {
    id: text().primaryKey(),
    studioId: text()
      .notNull()
      .references(() => studios.id),
    roomId: text()
      .notNull()
      .references(() => rooms.id),
    kind: text({ enum: ['photo', 'video'] }).notNull(),
    r2Key: text().notNull(),
    sortOrder: integer().notNull(),
    caption: text(),
    createdAt: integer().notNull(),
  },
  (t) => [
    uniqueIndex('room_media_r2_key').on(t.r2Key),
    check('room_media_kind', sql`${t.kind} IN (${inList(['photo', 'video'])})`),
  ],
);

/*
 * 손님 로그인 표 (Better Auth, ADR 38). 칸은 Better Auth가 정한 것이고 이름만 우리 규칙(복수형, snake_case)으로 맞춘다.
 * - 손님 계정은 업체에 묶지 않는다 (한 이메일이 한 계정, ADR 38). 그래서 studio_id가 없다.
 * - 시각은 `*_at` UTC 밀리초 정수. Better Auth와는 Date로 주고받으므로 timestamp_ms를 쓴다. DB 기본값은 두지 않는다.
 * - IP·브라우저 정보는 저장하지 않는다 (세션을 만들 때 비움, auth/create-auth.ts).
 */
const msTime = () => integer({ mode: 'timestamp_ms' });

/** 손님 계정 (Better Auth user). 이메일은 소문자로 저장된다 */
export const users = sqliteTable('users', {
  id: text().primaryKey(),
  /** Better Auth 필수 칸. 이름은 예약 때 받으므로 빈 값 */
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: integer({ mode: 'boolean' }).notNull(),
  image: text(),
  createdAt: msTime().notNull(),
  updatedAt: msTime().notNull(),
});

/** 로그인 상태 (Better Auth session). 로그아웃·탈퇴하면 줄이 지워진다 */
export const sessions = sqliteTable(
  'sessions',
  {
    id: text().primaryKey(),
    expiresAt: msTime().notNull(),
    token: text().notNull().unique(),
    createdAt: msTime().notNull(),
    updatedAt: msTime().notNull(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [index('sessions_user').on(t.userId)],
);

/** 로그인 방법 (Better Auth account). 이메일 코드는 쓰지 않고, 카카오 등을 붙일 때 쓴다 */
export const accounts = sqliteTable(
  'accounts',
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: msTime(),
    refreshTokenExpiresAt: msTime(),
    scope: text(),
    password: text(),
    createdAt: msTime().notNull(),
    updatedAt: msTime().notNull(),
  },
  (t) => [index('accounts_user').on(t.userId)],
);

/** 로그인 코드 (Better Auth verification). value는 코드의 해시와 틀린 횟수 */
export const verifications = sqliteTable(
  'verifications',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: msTime().notNull(),
    createdAt: msTime().notNull(),
    updatedAt: msTime().notNull(),
  },
  (t) => [index('verifications_identifier').on(t.identifier)],
);

/** 요청 횟수 제한 (Better Auth rateLimit). isolate마다 따로인 메모리 대신 D1에 둔다 */
export const rateLimits = sqliteTable('rate_limits', {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: integer().notNull(),
});

export const inquiries = sqliteTable(
  'inquiries',
  {
    id: text().primaryKey(),
    studioId: text()
      .notNull()
      .references(() => studios.id),
    roomId: text()
      .notNull()
      .references(() => rooms.id),
    desiredDate: text().notNull(),
    desiredStartHour: integer().notNull(),
    desiredEndHour: integer().notNull(),
    purpose: text().notNull(),
    headcount: integer().notNull(),
    equipmentNote: text(),
    customerName: text(),
    phoneNormalized: text(),
    email: text(),
    status: text({ enum: INQUIRY_STATUSES }).notNull(),
    rejectReason: text(),
    decidedAt: integer(),
    decidedByEmail: text(),
    piiDeletedAt: integer(),
    createdAt: integer().notNull(),
    /** 손님 화면이 문의 한 번마다 만드는 중복 방지 키 (두 번 눌러도 문의 하나). 0001에서 추가 */
    idempotencyKey: text(),
    /** 문의한 손님 계정 (ADR 38). 탈퇴하면 비운다. 0003에서 추가 */
    customerId: text().references(() => users.id),
  },
  (t) => [
    uniqueIndex('inquiries_idempotency_key').on(t.idempotencyKey),
    index('inquiries_customer').on(t.customerId),
    check('inquiries_status', sql`${t.status} IN (${inList(INQUIRY_STATUSES)})`),
    check('inquiries_desired_date', sql`${t.desiredDate} GLOB ${DATE_GLOB}`),
    check(
      'inquiries_desired_hours',
      sql`${t.desiredStartHour} >= 0 AND ${t.desiredStartHour} < ${t.desiredEndHour} AND ${t.desiredEndHour} <= 24`,
    ),
    check(
      'inquiries_contact',
      sql`${t.piiDeletedAt} IS NOT NULL OR (${t.customerName} IS NOT NULL AND ${t.phoneNormalized} IS NOT NULL AND ${t.email} IS NOT NULL)`,
    ),
  ],
);

export const bookings = sqliteTable(
  'bookings',
  {
    id: text().primaryKey(),
    studioId: text()
      .notNull()
      .references(() => studios.id),
    roomId: text()
      .notNull()
      .references(() => rooms.id),
    /** 예약번호 8자리 숫자. 밖에 보이는 유일한 번호 */
    code: text().notNull(),
    date: text().notNull(),
    startHour: integer().notNull(),
    endHour: integer().notNull(),
    status: text({ enum: DB_BOOKING_STATUSES }).notNull(),
    source: text({ enum: SOURCES }).notNull(),
    /** 아트홀 문의에서 생긴 예약이면 그 문의 (문의 하나에 예약 하나) */
    inquiryId: text().references(() => inquiries.id),
    customerName: text(),
    phoneNormalized: text(),
    email: text(),
    headcount: integer(),
    amount: integer().notNull(),
    receivedAmount: integer(),
    payerName: text(),
    depositDeadlineAt: integer(),
    tokenHash: text(),
    idempotencyKey: text(),
    memo: text(),
    piiDeletedAt: integer(),
    createdAt: integer().notNull(),
    updatedAt: integer().notNull(),
    /** 예약한 손님 계정 (ADR 38). 사장님 빠른 입력·이전 예약·탈퇴한 손님은 비어 있다. 0003에서 추가 */
    customerId: text().references(() => users.id),
  },
  (t) => [
    uniqueIndex('bookings_code').on(t.code),
    uniqueIndex('bookings_idempotency_key').on(t.idempotencyKey),
    uniqueIndex('bookings_inquiry_id').on(t.inquiryId),
    // 번호당 입금 대기 1건 (worker.md). 위반은 PENDING_LIMIT
    uniqueIndex('bookings_pending_phone')
      .on(t.studioId, t.phoneNormalized)
      .where(sql`${t.status} = 'pending_payment'`),
    index('bookings_studio_date').on(t.studioId, t.date),
    index('bookings_customer').on(t.customerId),
    index('bookings_pending_deadline')
      .on(t.depositDeadlineAt)
      .where(sql`${t.status} = 'pending_payment'`),
    check('bookings_code_format', sql`length(${t.code}) = 8 AND ${t.code} NOT GLOB '*[^0-9]*'`),
    check('bookings_date_format', sql`${t.date} GLOB ${DATE_GLOB}`),
    check(
      'bookings_hours',
      sql`${t.startHour} >= 0 AND ${t.startHour} < ${t.endHour} AND ${t.endHour} <= 24`,
    ),
    check('bookings_status', sql`${t.status} IN (${inList(DB_BOOKING_STATUSES)})`),
    check('bookings_source', sql`${t.source} IN (${inList(SOURCES)})`),
    check('bookings_amount', sql`${t.amount} >= 0`),
    check(
      'bookings_pending_fields',
      sql`${t.status} <> 'pending_payment' OR (${t.depositDeadlineAt} IS NOT NULL AND ${t.phoneNormalized} IS NOT NULL)`,
    ),
    check(
      'bookings_web_fields',
      sql`${t.source} <> 'web' OR ${t.piiDeletedAt} IS NOT NULL OR (${t.customerName} IS NOT NULL AND ${t.phoneNormalized} IS NOT NULL AND ${t.email} IS NOT NULL AND ${t.payerName} IS NOT NULL AND ${t.tokenHash} IS NOT NULL)`,
    ),
  ],
);

export const slots = sqliteTable(
  'slots',
  {
    roomId: text()
      .notNull()
      .references(() => rooms.id),
    date: text().notNull(),
    hour: integer().notNull(),
    studioId: text()
      .notNull()
      .references(() => studios.id),
    bookingId: text()
      .notNull()
      .references(() => bookings.id),
    isCleanup: integer({ mode: 'boolean' }).notNull().default(false),
  },
  (t) => [
    // 같은 시간이 두 번 팔리지 않게 장부가 막는다 (CLAUDE.md 절대 규칙 1, ADR 0004). 위반은 SLOT_TAKEN
    primaryKey({ name: 'slots_pkey', columns: [t.roomId, t.date, t.hour] }),
    index('slots_booking').on(t.bookingId),
    index('slots_studio_date').on(t.studioId, t.date),
    check('slots_date_format', sql`${t.date} GLOB ${DATE_GLOB}`),
    check('slots_hour', sql`${t.hour} >= 0 AND ${t.hour} <= 23`),
  ],
);

export const bookingEvents = sqliteTable(
  'booking_events',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    studioId: text()
      .notNull()
      .references(() => studios.id),
    bookingId: text()
      .notNull()
      .references(() => bookings.id),
    fromStatus: text(),
    toStatus: text().notNull(),
    actor: text({ enum: ACTORS }).notNull(),
    /** 사장님이 했으면 Access에서 검증된 이메일 */
    actorEmail: text(),
    memo: text(),
    createdAt: integer().notNull(),
  },
  (t) => [
    index('booking_events_booking').on(t.bookingId, t.id),
    check('booking_events_actor', sql`${t.actor} IN (${inList(ACTORS)})`),
  ],
);

export const messages = sqliteTable(
  'messages',
  {
    /** 메일 서비스(Resend)의 중복 방지 키로도 쓴다 */
    id: text().primaryKey(),
    studioId: text()
      .notNull()
      .references(() => studios.id),
    bookingId: text().references(() => bookings.id),
    inquiryId: text().references(() => inquiries.id),
    channel: text({ enum: ['email', 'sms'] }).notNull(),
    recipientRole: text({ enum: ['guest', 'owner'] }).notNull(),
    recipient: text().notNull(),
    /** 메일 종류. 늘어날 때마다 표를 다시 만들지 않도록 CHECK 없이 코드에서 막는다 */
    kind: text().notNull(),
    status: text({ enum: ['queued', 'sent', 'failed'] }).notNull(),
    attempts: integer().notNull().default(0),
    lastAttemptAt: integer(),
    sentAt: integer(),
    createdAt: integer().notNull(),
  },
  (t) => [
    uniqueIndex('messages_booking_kind')
      .on(t.bookingId, t.kind, t.recipientRole)
      .where(sql`${t.bookingId} IS NOT NULL`),
    uniqueIndex('messages_inquiry_kind')
      .on(t.inquiryId, t.kind, t.recipientRole)
      .where(sql`${t.inquiryId} IS NOT NULL`),
    index('messages_status_created').on(t.status, t.createdAt),
    check('messages_channel', sql`${t.channel} IN (${inList(['email', 'sms'])})`),
    check('messages_recipient_role', sql`${t.recipientRole} IN (${inList(['guest', 'owner'])})`),
    check('messages_status', sql`${t.status} IN (${inList(['queued', 'sent', 'failed'])})`),
    check('messages_target', sql`(${t.bookingId} IS NULL) <> (${t.inquiryId} IS NULL)`),
  ],
);
