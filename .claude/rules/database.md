---
paths:
  - "src/worker/db/**"
  - "src/worker/repositories/**"
  - "src/worker/services/**"
  - "src/worker/jobs/**"
  - "migrations/**"
  - "seed/**"
  - "drizzle.config.ts"
---

# DB 규칙 (D1 + Drizzle)

설계: `docs/architecture/data-model.md`

## 중복과 원자성

- **중복 예약은 DB가 막는다.** `slots`의 UNIQUE(room_id, date, hour)를 없애거나 우회하지 않는다.
- 예약 생성·승인·복구·취소·만료는 bookings, slots, booking_events, messages를 `db.batch([...])`로 한 번에. D1 batch는 하나라도 실패하면 전부 되돌려진다.
- 상태 변경은 조건부 UPDATE(`WHERE status = <예상>`). 자세한 것은 `worker.md`의 상태 전환.
- 번호당 입금 대기 1건, 중복 신청 방지 키도 DB 제약(부분 UNIQUE, UNIQUE)으로 막는다.

## DB 에러 변환

- `repositories/map-db-error.ts` 한 곳에서 **제약 이름별로** 바꾼다. Drizzle 에러는 `cause`의 메시지(`UNIQUE constraint failed: slots.…`)를 본다.

| 제약 | 코드 |
| --- | --- |
| slots (room_id, date, hour) | `SLOT_TAKEN` |
| bookings 입금 대기 연락처 | `PENDING_LIMIT` |
| bookings idempotency_key | 원래 예약 반환 (에러 아님) |
| 그 밖 | `INTERNAL` (로그 남김) |

- 제약마다 변환 테스트를 둔다.

## 데이터 형식

- 모든 테이블에 `studio_id` (slots, booking_events, messages 포함). 조회는 항상 `studio_id` 조건을 포함한다.
  - 예외: 손님 로그인 표(users, sessions, accounts, verifications, rate_limits)와 회원 탈퇴의 연결 비우기. 계정은 업체에 묶이지 않는다 (ADR 38).
- 칼럼 snake_case, 코드 camelCase (Drizzle `casing: "snake_case"`).
- 칸은 문자열·정수, 순간은 UTC 밀리초 정수 `*_at`. **`CURRENT_TIMESTAMP`, `sql\`now\`` 같은 DB 기본값을 쓰지 않는다.** 시각은 `kst.ts`의 `now()`로 넣는다.
- 금액은 원 단위 정수.
- `where` 없는 `delete`·`update` 금지 (Drizzle 린트 규칙).

## 마이그레이션

- 스키마는 `src/worker/db/schema.ts`에서만 바꾸고 `drizzle-kit generate`로 SQL을 만든다. Drizzle `out`과 wrangler `migrations_dir`는 둘 다 `migrations/`.
- **생성된 SQL은 반드시 읽는다.** 칼럼 변경 때 테이블을 다시 만드는(DROP·재생성) SQL이 나오면 PR에 표시한다. D1은 외래 키를 항상 검사하고, 부모 테이블을 지우면 ON DELETE CASCADE로 자식(slots, 기록)까지 지워질 수 있다.
- 필요하면 생성된 SQL을 손으로 고칠 수 있다 (예: `PRAGMA defer_foreign_keys = on`). 고친 줄에는 이유 주석을 단다.
- 로컬에서 적용하고, 샘플 데이터로 바뀌기 전후 행 수를 비교하고, 테스트를 돌린 뒤 커밋한다 (`🗃️ db:` 커밋).
- 운영 적용은 사람이 한다. 순서: 예전 코드와도 맞는 변경을 운영에 먼저 적용 → PR 병합. 칼럼 삭제·이름 변경은 "추가 → 전환 → 삭제"를 각각 다른 PR로 (ADR 0019).
