---
paths:
  - "tests/**"
  - "src/**/*.test.ts"
  - "src/**/*.test.tsx"
  - "src/worker/services/**"
  - "src/worker/repositories/**"
  - "src/shared/**"
  - "src/client/test/**"
  - "docs/superpowers/plans/**"
  - "vitest.config.ts"
  - "playwright.config.ts"
---

# 테스트 규칙

전략 원본: `docs/engineering/tdd-strategy.md` · 결정: `docs/adr/0020-tdd-strategy.md`

## 순서

1. **테스트 목록 먼저.** 기능마다 `docs/engineering/test-plans/test-plan-template.md` 양식으로 목록을 계획 문서나 이슈에 쓴다. 계획이 필요한 일(예약 규칙, DB, 3D, 새 화면)은 계획 승인 때 사람이 목록을 확인한다.
2. 목록 한 줄 → 실패하는 테스트 → 실행해서 **맞는 이유로** 실패하는지 출력으로 확인.
3. `✅ test(…)` 커밋.
4. 최소 구현 → 초록. **이 단계에서 테스트 파일을 고치지 않는다.** 테스트가 틀렸다고 생각되면 멈추고 이유를 적어 사람에게 묻는다.
5. 정리 → 초록 확인 → `✨ feat(…)` 커밋. 목록에 체크, 새 상황은 목록에 추가.

- 버그: 재현하는 실패 테스트(`✅ test`) → 고침(`🐛 fix`).
- 리팩터링: 새 테스트 없음. 전후 모두 초록. 테스트가 없던 곳이면 현재 동작을 고정하는 테스트부터.
- 탐색(스파이크): 버리는 브랜치, 병합 안 함.
- 린트 규칙: 어긴 예제(`lint-fixtures/`) 먼저 → 실패 확인 → 설정.

## 층과 도구

| 층 | 대상 | 도구 |
| --- | --- | --- |
| 단위 | `shared/` 순수 함수 | Vitest |
| 통합: 서버 규칙 (가장 많이) | `services` + `repositories` + 로컬 D1 | Vitest + `@cloudflare/vitest-pool-workers` (`cloudflareTest()` 플러그인) |
| 통합: API 계약 | 상태 코드, Problem Details, 입력 검사, 인증 | 정상은 `testClient`, 잘못된 요청은 `app.request` |
| 통합: 화면 | 훅, 폼, 에러 코드별 처리 | Testing Library + MSW |
| 사용자 흐름 (적게) | 예약 한 바퀴 모바일·PC, 2D | Playwright |

테스트하지 않는 것: 외부 라이브러리 동작, 배치·색, 내부 구현 세부, 큰 화면 스냅숏, 3D 모양·fps(측정으로).

## 쓰는 법

- 이름은 한국어 문장: `describe('기능')` → `describe('상황')` → `it('결과')`. "~한다"로 끝내고 "~해야 한다"는 쓰지 않는다. 에러 코드는 그대로.
- 본문은 `// 준비` → `// 실행` → `// 확인`. 테스트 하나에 행동 하나.
- 시각은 `fixedClock`으로 고정 (`kst.ts`). 실제 시계에 기대지 않는다.
- 데이터는 `tests/support/builders.ts`의 `make*`·`insert*`로 그 테스트 안에서 만든다. 다른 테스트의 데이터에 기대지 않는다.
- **D1은 테스트 파일 단위로만 분리된다.** 같은 파일 안에서는 `beforeEach`로 표를 비우거나 서로 다른 방·날짜를 쓴다.
- 마이그레이션: 설정에서 `readD1Migrations('migrations')` → 셋업 파일에서 `applyD1Migrations`.
- 동시성은 `Promise.all`로 같은 요청을 동시에 보내 확인한다.
- MSW: 기본 응답은 `src/client/test/msw/handlers.ts` 한 곳(공용 Zod 스키마·에러 코드 사용), 에러는 테스트 안에서 `server.use`, `onUnhandledRequest: 'error'`, `afterEach(resetHandlers)`. 운영 코드에서 MSW를 import하지 않는다.
- 화면·E2E는 역할과 이름으로 찾는다 (`getByRole('button', { name: '예약 신청' })`). E2E는 자동 대기 확인만, `waitForTimeout` 금지. 날짜는 "오늘 기준 내일"처럼 상대적으로.

## 금지

- 테스트 삭제, 이미 쓴 테스트의 `skip`, 기대값을 결과에 맞춰 고치기 (`it.todo`·`test.fixme`는 아직 안 쓴 목록 줄에만)
- 실제 외부 서비스 호출 (메일, Turnstile은 테스트 키·가짜 채널)
- 가끔 실패하는 테스트를 재시도로 덮기 (이슈로 만들고 고친다)

## 반드시 테스트할 것

- 같은 방·시간 동시 신청 중 하나만 성공 / 신청 칸 중 하나라도 차면 아무것도 저장 안 됨
- 늦은 입금 확인: 기한 지난 예약의 칸을 새 손님이 잡은 뒤 옛 예약 확인은 거절
- 같은 번호 동시 대기 신청 중 하나만 성공 (`010…` = `+82…`)
- 같은 `Idempotency-Key` 두 번 → 예약 하나, 같은 응답 / 본문 다르면 `IDEMPOTENCY_MISMATCH`
- 사장님 빠른 입력과 웹 신청의 충돌
- 기한 경계, 자정·월말, 아트홀 정리 시간과 승인 마감
- 허용되지 않은 상태 전환 → `INVALID_STATE`
- DB 제약별 에러 변환
- 관리자 API 인증 없음·위조·만료 → 401 / 토큰 없거나 틀린 예약 확인 → 404
- 에러 코드마다 HTTP 상태와 Problem Details 형식
- 화면: 에러 코드별 문구, `handledCodes` 처리 (`SLOT_TAKEN` → 대안 시간)
- E2E: 모바일·PC 예약 한 바퀴, 3D 끈 상태 2D 한 바퀴

## 기준

- 커버리지: `src/worker/services`, `src/shared` 90% 이상 (Istanbul. Workers 테스트 환경은 V8 미지원). 나머지는 숫자 목표 없음.
- 단위 + 서버 통합 전체 30초 이내.
