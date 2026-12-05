---
paths:
  - "src/worker/db/**"
  - "src/worker/repositories/**"
  - "migrations/**"
  - "seed/**"
  - "drizzle.config.ts"
---

# DB 규칙 (D1 + Drizzle)

설계: `docs/architecture/data-model.md`

- **중복 예약은 DB가 막는다.** `slots`의 UNIQUE(room_id, date, hour)를 절대 없애거나 우회하지 않는다.
- 예약 생성·승인·복구는 bookings + slots를 `db.batch([...])`로 한 번에. 하나라도 실패하면 전부 실패해야 한다.
- UNIQUE 위반은 repositories에서 `AppError('SLOT_TAKEN')`으로 바꾼다.
- 취소·만료·거절은 해당 예약의 slots를 지워 시간을 푼다.
- 모든 테이블에 `studio_id`. 조회는 항상 `studio_id` 조건을 포함한다 (나중에 여러 업체를 받기 위해).
- 칼럼은 snake_case, 코드는 camelCase (Drizzle `casing: "snake_case"`).
- `where` 없는 `delete`·`update` 금지 (Drizzle 린트 규칙).
- 날짜·시각은 문자열·정수로 저장한다. DB의 날짜 함수로 계산하지 않는다.

## 마이그레이션

- 스키마는 `src/worker/db/schema.ts`에서만 바꾸고 `drizzle-kit generate`로 SQL을 만든다. SQL 파일을 손으로 고치지 않는다.
- 로컬에서 적용하고 테스트까지 돌린 뒤 커밋한다 (`🗃️ db:` 커밋).
- 운영 DB(`--remote`)에 적용하는 것은 사람이 한다.
- 데이터를 지우는 마이그레이션은 PR에 이유와 되돌리는 방법을 적는다.
