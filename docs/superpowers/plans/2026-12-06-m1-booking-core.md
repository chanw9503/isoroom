# M1 예약 핵심(서버) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **상태: 승인됨 (2026-12-06).** 이슈: #34 (PR 1), #35 (PR 2), #36 (PR 3), #37 (PR 4), 상위 에픽 #2. 장부 구조는 [data-model.md](../../architecture/data-model.md)가 원본입니다.

## 한눈에 보기

- **무엇을 만드나**: 예약을 받고, 기록하고, 정리하는 "예약 장부"를 서버에 만듭니다. 화면은 아직 없습니다.
- **왜 필요한가**: 가장 큰 사고는 같은 시간을 두 사람에게 파는 것입니다. 무인 스튜디오라 현장에서 바로잡을 사람이 없습니다. 그래서 화면보다 규칙을 먼저 만들고 테스트로 못 박습니다.
- **끝나면 무엇이 달라지나**: 두 사람이 같은 시간을 동시에 눌러도 한 명만 예약됩니다. 기한이 지나면 자동으로 취소되고 시간이 다시 열립니다. 네이버·전화로 받은 예약도 같은 장부에 넣고, 겹치면 막힙니다.
- **어떻게 확인하나**: 작업마다 적힌 자동 테스트가 통과하는지 봅니다. 마지막에 `booking-rules-reviewer`가 전체를 검토합니다. 화면으로 보는 확인은 M2·M4에서 합니다.

**Goal:** 에픽 #2의 예약 규칙을 서버 API로 만들고, 반드시 테스트할 것 전부를 통과시킨다.

**Architecture:** M0 뼈대 위에 D1 + Drizzle 장부를 붙인다. 판정은 `services/`, DB는 `repositories/`, 입력 검사는 `routes/`(Zod). 저장은 항상 `db.batch` 한 번이고, 겹침은 `slots` UNIQUE가 막는다. 시각은 `kst.ts`의 `Clock`을 주입받아 테스트에서 고정한다.

**Tech Stack:** M0과 같음 + `drizzle-orm`, `drizzle-kit` (작업 2에서 버전 확인. 2026-12-06 기준 npm 최신은 0.45.4 / 0.31.11), Cloudflare Turnstile(테스트 키), Cloudflare Access JWT 검증(Hono 내장 `hono/jwk` 먼저 검토, 안 맞으면 `jose`)

**Spec:** 에픽 #2, [로드맵 M1](../../product/roadmap.md#m1-예약-핵심-서버), [PRD 운영 정책](../../product/prd.md#운영-정책), [데이터 구조](../../architecture/data-model.md), `CLAUDE.md` 절대 규칙, `.claude/rules/{worker,database,testing,error-handling}.md`, ADR 0004·0005·0007·0008·0012·0018·0019·0020

## Global Constraints

- 모든 PR은 **main 대상**. 순서가 있으면 PR 본문에 병합 순서를 적는다. 겹쳐 쌓지 않는다.
- 병합, 배포, Retry build, `--remote` 명령, 비밀값 등록은 **사람만**. AI는 브랜치와 PR까지.
- 실제 스튜디오 이름은 어디에도 쓰지 않는다. 샘플 데이터의 이름은 "샘플 스튜디오".
- 커밋: `✅ test` 가 `✨ feat` 보다 먼저. DB는 `🗃️ db`. 테스트 이름은 한국어 문장.
- 시각은 `src/shared/time/kst.ts`로만. 칸은 `YYYY-MM-DD` + 정수 hour, 순간은 UTC 밀리초 `*_at`.
- 정책 숫자는 `src/shared/constants/policy-defaults.ts`에서만 가져온다.
- 금액은 서버가 계산한 원 단위 정수. 요청 본문의 금액·기한은 받지 않는다(Zod `strict`로 모르는 필드는 `VALIDATION`).
- 로그에는 requestId, bookingId, 에러 코드, 경로 틀만. 이름·연락처(가린 번호 포함)·토큰은 남기지 않는다.
- Node 26: 명령 앞에 `export PATH=/opt/node26/package/bin:$PATH`.

## 이 계획에서 정한 것 (승인 때 확인해 주세요)

| 무엇 | 정한 값 | 이유 |
| --- | --- | --- |
| 예약 상태 이름 | bookings: `pending_payment`(입금 대기), `confirmed`(확정), `expired`(만료), `cancelled`(취소) | "문의"는 예약이 아니라 `inquiries` 표의 상태로 둔다 (승인하면 그때 예약이 생김) |
| 문의 상태 이름 | inquiries: `open`, `approved`, `rejected` | 위와 같음 |
| 누가 바꿨나 | `guest`, `owner`, `system` | booking_events |
| 예약 출처 | `web`, `naver`, `phone`, `dm`, `walk_in`, `other` | PRD 빠른 입력 |
| 예약번호 | 숫자 8자리 무작위, UNIQUE. 겹치면 새 번호로 최대 3번 다시 시도 | 입금자명 "이름 + 뒤 4자리"와 맞음 |
| "오늘부터 14일" | 오늘 포함 14일 (오늘 ~ 오늘+13일) | 경계 테스트로 고정 |
| 시간 칸 | 10시 칸 ~ 21시 칸 (마지막 이용은 21~22시) | 영업 10~22시, [시작, 끝) |
| 관리자 API | 인증 없거나 틀리면 401. Access 설정(M4) 전까지 운영에서는 전부 거절 | 기본은 거부 |

## 사람이 정한 것 (2026-12-06)

1. **로그에 전화번호를 남기지 않는다.** 가리지도 않고 아예 뺀다 (절대 규칙 7). 로드맵·에픽 #2의 "가려서 남기기" 문구를 고친다 (작업 12).
2. **아트홀 정리 시간은 끝난 뒤 1시간만** (ADR 0018). 준비 시간은 막지 않는다. 에픽 #2의 "앞뒤" 문구를 고친다 (작업 12).
3. **정리 칸은 영업시간 안일 때만 잡는다.** 홀 20~22시 예약은 20, 21시 칸만 잡는다.
4. **아트홀 승인만 금액을 받는다.** 손님 요청은 금액을 받지 않고, 관리자 인증을 통과한 승인 요청만 사장님이 정한 금액을 받는다. `.claude/rules/worker.md`에 이 예외를 한 줄 적는다 (작업 11).

## Review Focus

테스트 목록이 놓치기 쉬운데 실제로 걸릴 만한 것과, 그것을 막는 테스트를 둔 작업:

1. **자정·월말에 날짜가 밀림** (서버는 UTC): 12/31 23:30에 신청한 1/1 10시 예약이 한국 날짜로 저장된다 → 작업 1, 5.
2. **느린 인터넷에서 신청을 두 번 누름**: 같은 키면 예약 하나, 같은 응답 → 작업 6.
3. **전화번호를 여러 모양으로 씀** (`010 1234 5678`, `+82-10-…`, `82 10…`, 숫자 아닌 글자): 같은 번호로 보고, 휴대폰이 아니면 `VALIDATION` → 작업 1.
4. **늦은 입금 확인**: 기한 지난 예약을 사장님이 확인하면 거절 (그 칸을 다른 손님이 잡았을 수 있음) → 작업 9.
5. **아트홀 정리 칸과 다음 예약이 겹침**: 홀 14~16시 예약 뒤 16시 칸을 다른 사람이 신청하면 `SLOT_TAKEN` → 작업 11.

---

## PR 묶음 (4개, 모두 main 대상, 이 순서로 병합)

작업 12개를 PR 4개로 묶습니다. 이슈도 PR마다 하나씩 4개를 만들고, 작업은 이슈 안의 체크 목록으로 둡니다. 커밋은 작업마다 `✅ test` → `✨ feat` 순서를 지킵니다.

| PR | 담는 작업 | 끝나면 되는 것 | 병합 전 사람이 할 일 |
| --- | --- | --- | --- |
| 1. 장부와 기본 계산 | 이 계획 문서, 1, 2, 3 | 한국 시간·정책 계산, 표 8개, 샘플 방 6개, 방 정보 API | D1 만들기 → DB id 알려주기 → 병합 직전 운영 DB에 표 만들기 |
| 2. 손님 기능 | 4, 5, 6, 7, 8 | 빈 시간 보기, 예약 신청, 내 예약 확인, 아트홀 문의 | Turnstile 위젯 만들기, 비밀 키 등록 |
| 3. 사장님 기능 | 9, 10, 11 | 관리자 인증, 입금 확인·취소, 빠른 입력, 문의 승인·거절 | 없음 |
| 4. 자동 만료와 마무리 | 12 | 5분 자동 만료, 전체 검토, 문서 정리 | 없음 |

PR 2·3·4는 앞 PR이 병합된 뒤 최신 main에서 새로 갈라집니다 (겹쳐 쌓지 않음).

## 시작 전 사람이 할 일

| 언제 | 할 일 | AI가 받을 것 |
| --- | --- | --- |
| 작업 2 PR 병합 전 | Cloudflare에서 D1 데이터베이스 `isoroom` 만들기 | DB id |
| 작업 2 PR 병합 직전 | 운영 DB에 마이그레이션 적용 (`wrangler d1 migrations apply isoroom --remote`) 후 병합 | 없음 (main 병합 = 자동 배포라서 순서 중요) |
| 작업 6 PR 병합 전 | Cloudflare Turnstile 위젯 만들기, 비밀 키를 Worker 비밀값으로 등록 | 사이트 키(공개 값) |
| 작업 3 이후 아무 때 | 샘플 데이터를 운영 DB에 넣을지 결정 (넣는다면 사람이 실행) | 없음 |

> 작업 1(시간·정책 계산)은 DB가 필요 없어서 D1을 만들기 전에 시작할 수 있습니다.

## 파일 구조

```text
src/shared/time/kst.ts                  Clock, systemClock, fixedClock, 날짜·시각 계산 (new Date는 여기만)
src/shared/constants/policy-defaults.ts 영업시간, 14일, 마감, 기한, 최소 시간, 정리 시간
src/shared/constants/booking-status.ts  상태·출처·행위자 이름
src/shared/phone.ts                     normalizePhone
src/shared/schemas/{booking,inquiry,room,admin}.ts   요청·응답 Zod
src/worker/db/schema.ts · db/client.ts  Drizzle 표 8개, getDb(env)
src/worker/repositories/map-db-error.ts 제약 이름 → AppError
src/worker/repositories/*.ts            rooms, bookings, inquiries (읽기·batch 문장 만들기)
src/worker/services/policy.ts           마감, 기한, 금액, 칸 계산 (판정은 여기)
src/worker/services/{availability,booking,inquiry,admin-booking}.ts
src/worker/middleware/{turnstile,admin-auth}.ts
src/worker/routes/{public-rooms,public-bookings,public-inquiries,admin-bookings,admin-inquiries}.ts
src/worker/jobs/expire-pending-bookings.ts
src/worker/lib/token.ts                 확인 토큰 만들기·해시·상수 시간 비교
migrations/*.sql (drizzle-kit 생성) · drizzle.config.ts · seed/sample-studio.json · scripts/seed-local.ts
tests/support/builders.ts · tests/support/setup-d1.ts
tests/worker/**/*.test.ts               서버 규칙·API 통합 테스트
```

---

### Task 1: 한국 시간과 운영 정책 계산

**한눈에 보기**: 서버가 다른 시간대로 돌아도 날짜가 밀리지 않게, 시간 계산을 한 파일로 모은다. 정책 숫자도 한 곳에 둔다. DB 없이 할 수 있다.

**Files:** Create `src/shared/time/kst.ts`, `src/shared/constants/policy-defaults.ts`, `src/shared/constants/booking-status.ts`, `src/shared/phone.ts`, `src/worker/services/policy.ts` / Test: 각 파일 옆 `*.test.ts`

**Interfaces (Produces):**
- `type KstDate = string` (`YYYY-MM-DD`), `type UtcMs = number`, `type Clock = { now(): UtcMs }`
- `systemClock: Clock`, `fixedClock(kst: \`${KstDate} ${string}\`): Clock` (예: `fixedClock('2026-12-06 13:00')`)
- `slotStartAt(date: KstDate, hour: number): UtcMs`, `kstDateOf(at: UtcMs): KstDate`, `addDays(date: KstDate, days: number): KstDate`
- `POLICY = { openHour: 10, closeHour: 22, bookingWindowDays: 14, webCutoffMinutes: 60, paymentWindowMinutes: 120, paymentBeforeStartMinutes: 30, minHours: { instant: 1, inquiry: 2 }, hallCleanupHours: 1, hallApprovalCutoffMinutes: 30 } as const`
- `normalizePhone(input: string): string | null` → `'01012345678'`, 휴대폰이 아니면 `null`
- `payerName(name: string, bookingCode: string): string` (`src/shared/`, 화면도 표시에 씀)
- services/policy.ts: `paymentDeadlineAt(basedAt: UtcMs, startAt: UtcMs): UtcMs`, `priceOf(hourlyRate: number, hours: number): number`, `assertBookable(input: { date; hours: number[]; bookingMode: 'instant' | 'inquiry' }, clock: Clock): void` (어기면 `VALIDATION` 또는 `BOOKING_CLOSED`), `occupiedHours(bookingMode, hours: number[]): number[]` (홀이면 정리 칸 추가)

**테스트 목록**

| 우선 | 상황 | 층 |
| --- | --- | --- |
| 높음 | `010-1234-5678`, `+82 10-1234-5678`, `82 10 1234 5678`, `01012345678`은 모두 `01012345678`이 된다 | 단위 |
| 높음 | 휴대폰이 아닌 번호(`02-123-4567`, 글자)는 null이다 | 단위 |
| 높음 | 한국 시각 12/31 23:30은 한국 날짜 12/31이다 (UTC로는 같은 날 14:30) | 단위 |
| 높음 | 1/1 00:10에 본 "오늘"은 1/1이다 (UTC로는 12/31) | 단위 |
| 중간 | 입금 기한은 신청+2시간과 시작−30분 중 빠른 시각이다 (두 갈래가 바뀌는 지점 포함) | 단위 |
| 중간 | 14시 칸을 13:00에 신청하면 된다 / 13:01이면 `BOOKING_CLOSED` | 단위 |
| 중간 | 오늘+13일은 되고 오늘+14일은 `BOOKING_CLOSED` | 단위 |
| 중간 | 9시 칸, 22시 칸은 `VALIDATION` / 21시 칸은 된다 | 단위 |
| 중간 | 이어지지 않은 시간(14, 16)은 `VALIDATION` | 단위 |
| 중간 | 아트홀 1시간 신청은 `VALIDATION` (최소 2시간) | 단위 |
| 중간 | 아트홀 14~16시는 14, 15, 16 칸을 잡는다 / 20~22시는 20, 21만 (정리 칸은 영업시간 안만) | 단위 |
| 중간 | 금액은 요금 × 시간이다 (8,000 × 2 = 16,000) | 단위 |
| 낮음 | 입금자명은 이름 + 예약번호 뒤 4자리다 (`홍길동1234`) | 단위 |

- [ ] 테스트 작성 → `pnpm test --project worker src/shared src/worker/services/policy` 실패 확인 → `✅ test(booking): 한국 시간과 운영 정책 계산`
- [ ] 구현 → 통과 확인, `pnpm lint` 에서 `isoroom/no-raw-date`가 `kst.ts` 밖에서 안 걸림 → `✨ feat(booking): 한국 시간과 운영 정책 계산`
- [ ] PR (main 대상). 커버리지 `src/shared` 90% 이상 확인

---

### Task 2: 예약 장부(DB)와 테스트 준비

**한눈에 보기**: 표 8개를 만들고, "같은 방·날짜·시각은 한 줄만"을 장부 자체가 막게 한다. 장부 에러를 우리 에러 코드로 바꾼다.

**Files:** Create `drizzle.config.ts`, `src/worker/db/schema.ts`, `src/worker/db/client.ts`, `src/worker/repositories/map-db-error.ts`, `migrations/0000_*.sql`(생성), `tests/support/setup-d1.ts`, `tests/support/builders.ts` / Modify `wrangler.jsonc`(D1 바인딩 `DB`, `migrations_dir: "migrations"`, `workers_dev: true`, `preview_urls: true`), `vitest.config.ts`(`readD1Migrations` + 셋업 파일), `package.json`(`db:generate`, `db:migrate:local`), `worker-configuration.d.ts`(재생성) / Test `tests/worker/db/constraints.test.ts`, `src/worker/repositories/map-db-error.test.ts`

**Interfaces (Produces):**
- `getDb(env: Env)` → Drizzle D1 (`casing: 'snake_case'`)
- 표: `studios`, `rooms`(`bookingMode: 'instant' | 'inquiry'`, `hourlyRate`), `roomMedia`, `bookings`(`code` UNIQUE, `idempotencyKey` UNIQUE, `phoneNormalized`, `status`, `depositDeadlineAt`, `tokenHash`, `source`, `amount`, `createdAt`), `slots`(UNIQUE `slots_room_date_hour`), `inquiries`, `bookingEvents`, `messages`
- 부분 UNIQUE 인덱스 `bookings_pending_phone` ON (studio_id, phone_normalized) WHERE status = 'pending_payment'
- `mapDbError(err: unknown): AppError | { idempotencyConflict: true } | never`
- builders: `insertStudio(db, over?)`, `insertRoom(db, over?)`(기본 요금 8,000원, `instant`), `insertBooking(db, over?)`

**테스트 목록**

| 우선 | 상황 | 층 |
| --- | --- | --- |
| 높음 | 같은 방·날짜·시각의 slots를 두 번 넣으면 `SLOT_TAKEN`으로 바뀐다 | 통합 |
| 높음 | 같은 번호로 입금 대기가 두 건이면 `PENDING_LIMIT`으로 바뀐다 | 통합 |
| 높음 | 같은 번호라도 하나가 확정·만료·취소면 함께 들어간다 | 통합 |
| 높음 | 같은 중복 방지 키는 에러가 아니라 "기존 예약" 신호로 바뀐다 | 통합 |
| 높음 | batch 안 한 문장이 실패하면 앞 문장도 전부 되돌려진다 | 통합 |
| 중간 | 모르는 제약 위반은 `INTERNAL`로 바뀐다 | 단위 |

- [ ] 사람이 D1을 만들고 DB id를 알려 준다 (그 전에는 로컬 전용 자리 값으로 진행하고 PR에 표시)
- [ ] 스키마 → `pnpm db:generate` → **생성된 SQL 읽기**(부분 인덱스가 제대로 나왔는지, 없으면 손으로 넣고 이유 주석) → `pnpm db:migrate:local`
- [ ] 테스트 작성 → 실패 확인 → `✅ test(db): 장부 제약과 에러 변환`
- [ ] `mapDbError` 구현 → 통과 → `🗃️ db: 예약 장부 표 8개와 중복 방지 제약`, `🔧 chore: wrangler에 D1 연결과 workers_dev·preview_urls 명시`
- [ ] PR 본문 **DB 변경** 칸: 사람이 병합 직전에 `--remote`로 적용할 명령을 적는다

---

### Task 3: 샘플 데이터와 방 정보 API

**한눈에 보기**: 방 6개(아트홀, 관현악 A·B, 피아노 1·2, 그랜드룸)가 든 샘플 스튜디오를 넣고, 방 목록과 방 정보를 볼 수 있게 한다.

**Files:** Create `seed/sample-studio.json`, `scripts/seed-local.ts`, `src/shared/schemas/room.ts`, `src/worker/repositories/rooms.ts`, `src/worker/routes/public-rooms.ts` / Modify `src/worker/app.ts`, `package.json`(`db:seed:local`) / Test `tests/worker/routes/public-rooms.test.ts`, `scripts/seed-local.test.ts`

**Interfaces (Produces):** `GET /api/rooms` → `{ rooms: RoomSummary[] }`, `GET /api/rooms/:roomId` → `RoomDetail` (계좌·도어락 정보는 **넣지 않음**). `roomSeedSchema`(Zod)로 JSON을 검사한다.

**테스트 목록**: 샘플 JSON이 스키마를 통과한다 / 방 목록은 6개이고 아트홀은 `inquiry` 방식이다 / 없는 방은 404 `NOT_FOUND` / 응답에 계좌·도어락 비밀번호가 없다

- [ ] 테스트 → `✅ test` → 구현 → `🗃️ db: 샘플 스튜디오 데이터`, `✨ feat(booking): 방 목록과 방 정보 API` → PR

---

### Task 4: 빈 시간 조회

**한눈에 보기**: 날짜를 고르면 방 × 시간별로 빈칸 / 입금 대기 / 확정을 보여준다. 기한이 지난 입금 대기는 빈칸으로 계산한다. 조회는 장부를 고치지 않는다.

**Files:** Create `src/worker/services/availability.ts`, `src/shared/schemas/availability.ts` / Modify `src/worker/routes/public-rooms.ts` / Test `tests/worker/services/availability.test.ts`

**Interfaces:** `getAvailability(db, clock, { studioId, date }): Promise<{ date; rooms: { roomId; hours: { hour; state: 'free' | 'pending' | 'booked' }[] }[] }>` · `GET /api/availability?date=YYYY-MM-DD`

**테스트 목록**: 빈 날짜는 10~21시 모두 free / 입금 대기 칸은 pending, 확정은 booked / **기한 지난 입금 대기 칸은 free이고 장부의 상태는 그대로다** / 아트홀 정리 칸은 booked / 14일 밖 날짜·형식 틀린 날짜는 `VALIDATION`

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(booking): 빈 시간 조회` → PR

---

### Task 5: 예약 신청 규칙 (서비스)

**한눈에 보기**: 가장 위험한 부분. 예약 1건 + 시간칸 여러 개 + 상태 기록 + 보낼 메일 기록을 **한 번에** 저장한다. 한 칸이라도 차 있으면 아무것도 저장되지 않는다.

**Files:** Create `src/worker/services/booking.ts`, `src/worker/repositories/bookings.ts`, `src/worker/lib/token.ts` / Test `tests/worker/services/booking-create.test.ts`, `src/worker/lib/token.test.ts`

**Interfaces (Produces):**
- `createBooking(db, clock, input: CreateBookingInput, opts: { idempotencyKey: string }): Promise<{ booking: BookingPublic; token: string; replayed: boolean }>`
- `CreateBookingInput = { roomId; date; hours: number[]; name; phone; email; headcount }` (금액·기한 없음)
- token.ts: `bookingToken(secret, bookingId): Promise<string>`(HMAC-SHA256, ADR 0025로 바뀜. 처음 계획은 무작위 `newToken`), `hashToken(t): Promise<string>`, `tokenMatches(t, hash): Promise<boolean>`(상수 시간)
- batch 순서: (기한 지난 대기 예약이 그 칸을 잡고 있으면) 조건부 만료 UPDATE + 그 slots 삭제 + 만료 기록 → bookings INSERT → slots INSERT N개 → booking_events INSERT → messages INSERT(손님·사장님 "대기" 2건)

**테스트 목록** ([예시 테스트 계획](../../engineering/test-plans/example-m1-booking-create.md)을 옮겨 다듬음)

| 우선 | 상황 | 층 |
| --- | --- | --- |
| 높음 | 빈 칸 두 시간을 신청하면 입금 대기 1건과 시간칸 2개가 생긴다 | 통합 |
| 높음 | 같은 방·시간에 두 신청이 동시에 오면 하나만 성공하고 나머지는 `SLOT_TAKEN` | 통합 |
| 높음 | 신청 칸 중 한 칸이라도 차 있으면 아무것도 저장되지 않는다 | 통합 |
| 높음 | 기한 지난 대기 예약의 칸이면 옛 예약을 만료시키고 새 예약을 저장한다 (기록도 남음) | 통합 |
| 높음 | 같은 번호로 입금 대기가 있으면 `PENDING_LIMIT` | 통합 |
| 높음 | 같은 번호의 입금 대기가 기한만 지나고 아직 만료 전(자동 작업 전)이면, 옛 예약을 만료시키고 새 신청을 받는다 | 통합 |
| 높음 | 같은 번호(`010…`, `+82…`)의 대기 신청이 동시에 두 개 오면 하나만 성공한다 | 통합 |
| 높음 | 금액은 서버가 계산하고 예약에 고정된다 (나중에 요금이 바뀌어도 그대로) | 통합 |
| 중간 | 12/31 23:30에 신청한 1/1 10시 예약은 날짜가 `2027-01-01`로 저장된다 | 통합 |
| 중간 | 예약 생성과 함께 상태 기록 1건, "대기" 메일 기록 2건이 생긴다 | 통합 |
| 중간 | 아트홀(`inquiry` 방식) 방은 바로 신청할 수 없다 → `VALIDATION` | 통합 |
| 낮음 | 응답의 토큰은 DB에 해시로만 있고, 해시가 맞는 토큰만 통과한다 | 통합·단위 |

- [ ] 테스트 → 실패 확인 (맞는 이유로) → `✅ test(booking): 예약 신청 규칙`
- [ ] 구현 → 통과 → `✨ feat(booking): 예약 신청 한 번에 저장`
- [ ] 요청 처리 시간 측정 (무료 플랜 CPU 10ms). 넘으면 멈추고 사람에게 알림
- [ ] `booking-rules-reviewer` 리뷰 → 받아들인/거절한 지적을 PR **AI 활용** 칸에 → PR

---

### Task 6: 예약 신청 API (봇 검사, 중복 방지 키)

**한눈에 보기**: 화면이 부를 주소를 연다. 봇은 막고, 신청 버튼을 두 번 눌러도 한 건만 생긴다.

**Files:** Create `src/worker/middleware/turnstile.ts`, `src/worker/routes/public-bookings.ts`, `src/shared/schemas/booking.ts` / Modify `src/worker/app.ts`, `wrangler.jsonc`(`TURNSTILE_SECRET` 이름만, 값은 사람이 등록), `.dev.vars.example` / Test `tests/worker/routes/public-bookings-create.test.ts`

**Interfaces:** `POST /api/bookings` (헤더 `Idempotency-Key`, 본문 `CreateBookingInput` + `turnstileToken`) → `201 { booking: BookingPublic, token }`, 같은 키 재요청은 `200`으로 같은 내용

**테스트 목록**: 같은 키로 두 번 보내면 예약은 하나이고 같은 응답 / 키는 같은데 본문이 다르면 409 `IDEMPOTENCY_MISMATCH` / 키가 없으면 `VALIDATION` / 봇 검사 실패는 403 `BOT_CHECK_FAILED` (Turnstile 테스트용 "항상 실패" 키) / 모르는 필드(`amount` 등)나 깨진 JSON은 400 `VALIDATION` + `fields` / 실패 응답은 Problem Details에 `code`, `requestId`가 있다

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(booking): 예약 신청 API` → PR (사람: 병합 전 Turnstile 비밀값 등록)

---

### Task 7: 내 예약 확인

**Files:** Modify `src/worker/routes/public-bookings.ts`, `src/worker/services/booking.ts` / Test `tests/worker/routes/public-bookings-read.test.ts`

**Interfaces:** `GET /api/bookings/:code` (헤더 `X-Booking-Token`) → `BookingPublic` + 입금 안내. 도어락 안내는 `confirmed`일 때만. 응답 헤더 `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`.

**테스트 목록**: 맞는 토큰이면 열린다 / 토큰이 없거나 틀리면 404 `NOT_FOUND` (있는 예약인지 알려주지 않음) / 입금 대기에서는 도어락 안내가 없고 확정에서는 있다 / 응답 헤더 두 개가 붙는다

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(booking): 토큰으로 내 예약 확인` → PR

---

### Task 8: 아트홀 문의 접수

**Files:** Create `src/worker/services/inquiry.ts`, `src/worker/routes/public-inquiries.ts`, `src/shared/schemas/inquiry.ts` / Test `tests/worker/services/inquiry-create.test.ts`

**Interfaces:** `POST /api/inquiries` (Turnstile) → `201 { inquiryId }`. inquiries `open` + messages "대기" 2건. 시간을 잡지 않는다.

**테스트 목록**: 문의를 넣으면 `open` 문의 1건과 메일 기록 2건이 생기고 slots는 그대로다 / 연습실(`instant`)로 문의하면 `VALIDATION` / 아트홀 최소 2시간, 14일 범위를 지킨다 / 봇 검사 실패는 403

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(inquiry): 아트홀 문의 접수` → PR

---

### Task 9: 관리자 인증과 입금 확인·취소·목록

**한눈에 보기**: 사장님만 쓰는 주소를 연다. 입금 확인은 **입금 대기이고 기한 전**일 때만 된다.

**Files:** Create `src/worker/middleware/admin-auth.ts`, `src/worker/services/admin-booking.ts`, `src/worker/routes/admin-bookings.ts`, `src/shared/schemas/admin.ts`, `tests/support/access-jwt.ts`(테스트용 키로 JWT 만들기) / Test `tests/worker/middleware/admin-auth.test.ts`, `tests/worker/services/admin-booking.test.ts`

**Interfaces:**
- `adminAuth`: `Cf-Access-Jwt-Assertion` 헤더의 서명·`aud`·만료 검증. 설정값 `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`. 건너뛰기는 `ADMIN_AUTH_BYPASS=local`이고 **`wrangler.jsonc`에는 절대 넣지 않음**
- `GET /api/admin/bookings?date=` (입금 대기 기한 임박순 맨 위), `POST /api/admin/bookings/:id/confirm`, `POST /api/admin/bookings/:id/cancel`
- 각 전환은 조건부 UPDATE 한 문장 + slots 삭제(취소) + 기록 + 메일 기록을 batch로

**테스트 목록**

| 우선 | 상황 | 층 |
| --- | --- | --- |
| 높음 | 인증 헤더 없음 / 서명 위조 / 만료 / aud 다름 → 401 `UNAUTHENTICATED` | 통합 |
| 높음 | 입금 대기·기한 전이면 확정되고 확정 메일 기록이 생긴다 | 통합 |
| 높음 | **기한 지난 예약의 칸을 새 손님이 잡은 뒤 옛 예약을 확인하면 `INVALID_STATE`** | 통합 |
| 높음 | 그림에 없는 전환(만료→확정, 취소→확정, 확정→확정 등) 모두 `INVALID_STATE` | 통합 (표로 전체 조합) |
| 높음 | 같은 예약에 확인과 취소가 동시에 오면 하나만 성공한다 | 통합 |
| 중간 | 취소하면 slots가 지워져 그 시간이 바로 다시 신청된다 | 통합 |
| 중간 | 목록은 입금 대기를 기한 임박순으로 맨 위에 둔다 | 통합 |

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(admin): 관리자 인증과 입금 확인·취소` → `booking-rules-reviewer` → PR

---

### Task 10: 빠른 예약 입력

**Files:** Modify `src/worker/services/admin-booking.ts`, `src/worker/routes/admin-bookings.ts` / Test `tests/worker/services/admin-quick-booking.test.ts`

**Interfaces:** `POST /api/admin/bookings` (`{ roomId, date, hours, source, name?, memo? }`) → 바로 `confirmed`, 메일 기록 없음. 마감(1시간 전)·14일 제한은 적용하지 않고, 영업시간·이어진 시간·최소 시간은 적용한다.

**테스트 목록**: 빈 칸이면 확정 예약이 생기고 메일 기록은 없다 / **같은 칸에 웹 신청과 빠른 입력이 동시에 오면 하나만 성공** / 웹 입금 대기 칸에 빠른 입력하면 `SLOT_TAKEN` / 기한 지난 웹 대기 칸이면 옛 예약을 만료시키고 저장한다 / 출처가 `web`이면 `VALIDATION`

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(admin): 빠른 예약 입력` → `booking-rules-reviewer` → PR

---

### Task 11: 아트홀 문의 승인·거절

**Files:** Modify `src/worker/services/inquiry.ts`, `.claude/rules/worker.md`(승인 금액 예외 한 줄) / Create `src/worker/routes/admin-inquiries.ts` / Test `tests/worker/services/inquiry-decide.test.ts`

**Interfaces:** `POST /api/admin/inquiries/:id/approve` (`{ date, hours, amount }` — 사장님이 금액을 정함) → 문의 `approved` + 예약 `pending_payment`(정리 칸 포함 slots) + 입금 안내 메일 기록, 기한은 **승인 시각** 기준. `POST /api/admin/inquiries/:id/reject` (`{ reason }`) → `rejected` + 메일 기록.

**테스트 목록**: 승인하면 예약과 정리 칸이 잡히고 기한은 승인 시각+2시간과 시작−30분 중 빠른 쪽 / 시작 30분 전부터 승인은 `BOOKING_CLOSED` (29분 전·31분 전 경계) / 정리 칸에 다른 예약이 있으면 `SLOT_TAKEN`이고 문의는 `open` 그대로 / 홀 14~16시 승인 뒤 16시 칸 신청은 `SLOT_TAKEN` / 손님 쪽 신청 주소에 금액을 넣으면 `VALIDATION`이고, 승인 주소는 인증 없이 401 / 이미 승인·거절된 문의는 `INVALID_STATE`이고 예약·시간칸이 하나도 남지 않는다 (예약 INSERT에 "문의가 open일 때만" 조건) / 같은 문의에 승인 두 번 동시 → 하나만 성공

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(inquiry): 아트홀 문의 승인·거절` → `booking-rules-reviewer` → PR

---

### Task 12: 5분 자동 만료와 마무리

**한눈에 보기**: 5분마다 기한 지난 입금 대기를 만료시키고 시간을 연다. 실제로 바뀐 건에만 안내 메일을 기록한다. 마지막으로 전체를 검토하고 문서를 맞춘다.

**Files:** Create `src/worker/jobs/expire-pending-bookings.ts` / Modify `src/worker/index.ts`(`scheduled`), `docs/product/roadmap.md`, 에픽 #2 본문(전화번호 로그 문구, 정리 시간 "앞뒤" 문구), `docs/handoff.md` / Test `tests/worker/jobs/expire-pending-bookings.test.ts`

**Interfaces:** `expirePendingBookings(db, clock): Promise<{ expired: number }>` — 한 건씩 조건부 UPDATE batch, 한 건이 실패해도 나머지는 계속

**테스트 목록**: 기한 지난 대기는 만료되고 slots가 지워지고 만료 메일 기록이 생긴다 / 기한 전 대기·확정은 그대로 / 그 사이 사장님이 확인한 건은 만료되지 않고 메일도 없다 / 한 건이 실패해도 다른 건은 처리된다 / 두 번 돌려도 메일 기록은 한 번만

- [ ] 테스트 → `✅ test` → 구현 → `✨ feat(booking): 5분마다 기한 지난 예약 만료`
- [ ] 전체 `pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage` (services·shared 90%) 실제 실행
- [ ] `booking-rules-reviewer`로 M1 전체 검토 → 에픽 #2 완료 기준 표 체크 → `docs/handoff.md`를 M1 완료 상태로 고쳐 쓰기 → PR

---

## 에픽 #2 완료 기준과 작업 짝

| 완료 기준 | 작업 |
| --- | --- |
| 같은 방·시간 동시 신청 중 정확히 하나만 성공 | 5 |
| 기한 지난 예약의 자리를 새 손님이 잡은 뒤 옛 예약 확인은 거절 | 9 |
| 같은 번호 동시 대기 신청 중 하나만 성공 | 5 |
| 빠른 입력과 웹 신청이 겹치면 나중 것이 거절 | 10 |
| 기한 지난 대기는 바로 빈칸으로 보이고, 자동 작업 후 만료 | 4, 12 |
| 그림에 없는 상태 변경은 모두 거절 | 9, 11 |
| 실패할 때마다 정해진 에러 코드 | 2, 6, 각 작업 |
| 비밀 토큰 없이는 예약 확인이 안 열림 | 7 |
| 예약 규칙 검토 AI가 문제를 찾지 못함 | 5, 9, 10, 11, 12 |

## 이번에 안 하는 것

실제 메일 발송(M5, 지금은 "대기" 기록만) · 화면(M2, M4) · Access 실제 설정(M4, 사람) · 환불·노쇼·복구·시간 막기(v1) · 요청 과다 제한 `RATE_LIMITED`(코드만 있음, M5에서 검토)
