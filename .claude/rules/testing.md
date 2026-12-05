---
paths:
  - "tests/**"
  - "src/**/*.test.ts"
  - "src/**/*.test.tsx"
  - "vitest.config.ts"
  - "playwright.config.ts"
---

# 테스트 규칙

- **테스트 먼저.** 실패하는 테스트를 쓰고, 통과시키고, 정리한다.
- 테스트 파일은 대상 파일 옆에 (`use-booking-form.test.ts`). 여러 모듈을 거치는 서버 통합 테스트는 `tests/worker/`, 브라우저 흐름은 `tests/e2e/`.
- 서버 테스트는 실제 Workers 환경(`@cloudflare/vitest-pool-workers`)과 로컬 D1로. DB를 가짜로 바꾸지 않는다.
- 시간이 걸린 테스트는 시각을 고정한다 (`kst.ts`의 현재 시각 주입). 실제 시계에 기대지 않는다.

## 반드시 테스트할 것

- 같은 방·시간에 동시에 들어온 신청 중 하나만 성공
- 사장님 빠른 입력과 웹 신청의 충돌
- 기한 경계 (min(신청+2h, 시작−30분)), 자정·월말
- 허용되지 않은 상태 전환 전부 → `INVALID_STATE`
- 에러 코드마다 HTTP 상태와 Problem Details 형식
- 화면: 에러 코드별 문구, `handledCodes` 처리 (`SLOT_TAKEN` → 대안 시간 제안)

## E2E

- 모바일(iPhone·Galaxy 크기 + 터치)과 PC 두 환경에서 예약 한 바퀴가 통과해야 한다.
- 3D를 끈 상태(2D)에서도 같은 흐름이 통과해야 한다.
