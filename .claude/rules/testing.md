---
paths:
  - "tests/**"
  - "src/**/*.test.ts"
  - "src/**/*.test.tsx"
  - "src/worker/services/**"
  - "src/worker/repositories/**"
  - "vitest.config.ts"
  - "playwright.config.ts"
---

# 테스트 규칙

- **테스트 먼저.** 실패하는 테스트를 쓰고, 통과시키고, 정리한다.
- 테스트를 지우거나 `skip`하거나 기대값을 결과에 맞춰 고쳐서 통과시키지 않는다. 기대값이 틀렸다고 생각되면 이유를 PR에 쓴다.
- 테스트 파일은 대상 파일 옆에 (`use-booking-form.test.ts`). 여러 모듈을 거치는 서버 통합 테스트는 `tests/worker/`, 브라우저 흐름은 `tests/e2e/`.
- 서버 테스트는 실제 Workers 환경(`@cloudflare/vitest-pool-workers`)과 로컬 D1로. DB를 가짜로 바꾸지 않는다.
- **시각에 의존하는 테스트**는 `kst.ts`의 `now()`를 주입해 시각을 고정한다. 실제 시계에 기대지 않는다.

## 반드시 테스트할 것

- 같은 방·시간에 동시에 들어온 신청 중 하나만 성공
- **늦은 입금 확인**: 기한이 지난 예약의 칸을 새 손님이 잡은 뒤 옛 예약을 확인하면 거절
- 같은 번호의 입금 대기 신청이 동시에 두 개 오면 하나만 성공 (`010…`과 `+82…`는 같은 번호)
- 같은 `Idempotency-Key`로 두 번 보내면 예약은 하나, 같은 응답. 본문이 다르면 `IDEMPOTENCY_MISMATCH`
- 사장님 빠른 입력과 웹 신청의 충돌
- 기한 경계 (min(신청+2h, 시작−30분)), 자정·월말, 아트홀 정리 시간과 승인 마감
- 허용되지 않은 상태 전환 전부 → `INVALID_STATE`
- DB 제약마다 에러 변환 (`SLOT_TAKEN`, `PENDING_LIMIT`)
- 관리자 API: 인증 없음·위조·만료 → 401
- 토큰 없이·틀린 토큰으로 예약 확인 → 404
- 에러 코드마다 HTTP 상태와 Problem Details 형식
- 화면: 에러 코드별 문구, `handledCodes` 처리 (`SLOT_TAKEN` → 대안 시간 제안)

## E2E

- 모바일(iPhone·Galaxy 크기 + 터치)과 PC 두 환경에서 예약 한 바퀴가 통과해야 한다.
- 3D를 끈 상태(2D)에서도 같은 흐름이 통과해야 한다.
