---
name: db-migration
description: D1 테이블·컬럼·인덱스를 바꿀 때 쓴다. Drizzle 스키마 수정부터 생성된 SQL 확인, 로컬 적용, 테스트까지 순서대로 진행한다.
argument-hint: <무엇을 왜 바꾸는지>
---

# DB 바꾸기

기준: `.claude/rules/database.md`, `docs/architecture/data-model.md`, ADR 0019 (운영 DB는 사람만)

1. **설계 먼저**: 바꿀 내용과 이유를 `docs/architecture/data-model.md`에 적는다. 예약 규칙에 닿으면 계획 문서와 테스트 목록이 필요하다.
2. **테스트 먼저**: 새 제약이 막아야 할 상황을 테스트로 쓴다 (예: UNIQUE 위반 → 정해진 에러 코드). `✅ test` 커밋.
3. **스키마 수정**: `src/worker/db/` Drizzle 스키마. 모든 표에 `studio_id`, 시각은 `*_at` UTC 밀리초 정수, `CURRENT_TIMESTAMP` 금지.
4. **SQL 생성과 읽기**: drizzle-kit으로 `migrations/`에 생성한 뒤 SQL을 직접 읽는다.
   - 테이블을 다시 만드는(DROP·복사) 문장이 있으면 멈추고 사람에게 알린다. FK가 있는 표에서 데이터가 지워질 수 있다.
   - 오래된 코드와 같이 돌아가는지 확인한다 (expand → contract 순서).
5. **로컬 적용과 테스트**: `pnpm db:migrate:local`, `pnpm test`. 제약 에러는 `map-db-error.ts`에 코드로 연결한다.
6. **PR**: "DB 변경" 칸에 생성된 SQL 요약, DROP 여부, 운영 적용 순서(병합 전/후)를 적는다. **`--remote` 명령은 실행하지 않는다** — 운영 적용은 사람이 한다.
