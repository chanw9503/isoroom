# 테스트 먼저 개발하는 방식 (TDD 전략)

## 한눈에 보기

- **무엇인가**: 이 프로젝트에서 코드를 만들기 전에 "무엇이 되어야 하는지"를 테스트로 먼저 적고, 그 테스트를 통과시키는 방식으로 개발하는 규칙입니다.
- **왜 필요한가**: 코드 대부분을 AI가 씁니다. AI는 코드를 먼저 쓰고 그 코드에 맞춰 테스트를 쓰면, 틀린 동작도 "맞다"고 확인하는 테스트를 만들기 쉽습니다. 테스트를 먼저 쓰고 사람이 확인하면, 테스트가 **요구사항 그 자체**가 됩니다.
- **무엇이 달라지나**: 기능마다 시작 전에 "확인할 것 목록(테스트 목록)"이 생기고, 사람은 그 목록만 보고도 무엇이 만들어질지 알 수 있습니다. GitHub 기록에 테스트 커밋이 구현 커밋보다 먼저 남아, 테스트를 먼저 했다는 것이 보입니다.
- **어떻게 확인하나**: PR마다 테스트 목록과 커밋 순서(`✅ test` → `✨ feat`)를 확인합니다.

결정 기록: [ADR 0020](../adr/0020-tdd-strategy.md) · 바로 쓰는 규칙: [`.claude/rules/testing.md`](../../.claude/rules/testing.md)

## 1. 기본 생각 세 가지

**① 시작 전에 테스트 목록부터.** TDD를 만든 Kent Beck이 정리한 순서도 첫 단계가 "다루고 싶은 테스트 상황의 목록 쓰기"이고, 그다음 목록에서 **딱 하나**를 실제 테스트로 바꾸는 것입니다 ([Canon TDD](https://tidyfirst.substack.com/p/canon-tdd)). 우리도 기능마다 목록을 먼저 쓰고, 사람이 그 목록을 확인한 뒤 시작합니다.

**② 통합 테스트를 가장 많이.** 작은 함수 하나만 따로 보는 테스트보다, 실제로 함께 동작하는 여러 부분을 같이 확인하는 테스트가 비용 대비 믿음을 가장 많이 줍니다 ("Testing Trophy", Kent C. Dodds). 우리에게 통합 테스트란 "예약 규칙 + 실제 로컬 DB", "화면 + 가짜 서버 응답"입니다.

**③ 모든 것을 테스트하지 않는다.** 틀리면 손님이 돈이나 시간을 잃는 곳부터, 깊게 테스트합니다. 배치나 색 같은 것은 테스트하지 않고 눈과 측정으로 확인합니다.

## 2. 어떤 테스트를 어디에 쓰나

```mermaid
flowchart TB
  E2E["사용자 흐름 (Playwright)<br/>적게: 예약 한 바퀴, 2D 대체"]
  INT["통합 (가장 많이)<br/>예약 규칙 + 로컬 DB · API 응답 · 화면 + 가짜 응답"]
  UNIT["단위<br/>한국 시간, 기한, 금액, 번호 정규화"]
  STATIC["정적 검사 (항상)<br/>TypeScript, Oxlint"]
  E2E --- INT --- UNIT --- STATIC
```

| 층 | 대상 | 도구 | 테스트 먼저? | 양 |
| --- | --- | --- | --- | --- |
| 정적 검사 | 타입, 규칙 | TypeScript, Oxlint | 규칙은 "어긴 예제" 먼저 | 항상 |
| 단위 | `shared/`의 순수 함수 (시간, 기한, 금액, 정규화, 표시용 계산) | Vitest | **반드시** | 많이 |
| 통합: 서버 규칙 | `services/` + `repositories/` + 실제 로컬 D1 | Vitest + Workers 테스트 환경 | **반드시** | 가장 많이 |
| 통합: API 계약 | 상태 코드, 에러 형식, 입력 검사, 인증 | Hono `testClient`, `app.request` | **반드시** | 적당히 |
| 통합: 화면 | 훅, 폼, 에러 코드별 화면 처리 | Testing Library + MSW(가짜 응답) | 로직은 반드시, 배치는 아님 | 적당히 |
| 사용자 흐름 | 예약 한 바퀴 (모바일·PC·2D) | Playwright | 단계 시작 때 목표로 먼저 | 적게 |
| 3D | 배치 데이터 → 방 생성 결과, 상태 → 색 | Vitest | 로직만 | 조금 |
| 3D 모양·성능 | 보이는 모습, fps | 측정 에이전트, 예산 검사 | 테스트 안 함 | — |

## 3. 일의 종류별로 시작하는 법

모든 일을 같은 방식으로 시작하지 않습니다. 먼저 "이 일이 어떤 종류인가"를 정하고 아래 표를 따릅니다.

| 일의 종류 | 예 | 시작 순서 | 테스트 |
| --- | --- | --- | --- |
| **예약 규칙 (서버 기능)** | 예약 신청, 입금 확인, 만료 | 테스트 목록 → 계획 승인 → 서버 통합 테스트 하나 → 구현 → 다음 줄 | 통합(규칙) 위주 + API 계약 몇 개 |
| **새 화면** | 예약 패널, 층 보기 | 사용자 행동으로 테스트 목록 → 훅·폼 테스트(MSW) → 구현 → 화면이 다 되면 사용자 흐름 테스트 | 동작만, 배치·색은 안 함 |
| **버그 수정** | 자정에 날짜가 밀림 | **버그를 재현하는 실패 테스트**를 가장 낮은 층에 먼저 → 고침 → 테스트는 남김 | `✅ test: 재현` → `🐛 fix` |
| **구조 개선 (리팩터링)** | 서비스 함수 나누기 | 지금 테스트가 모두 초록인지 확인 → 고침 → 여전히 초록 | 새 테스트 없음. 테스트가 없던 곳이면 현재 동작을 고정하는 테스트를 먼저 추가 |
| **DB 구조 변경** | 칼럼 추가 | 마이그레이션 테스트(빈 DB에 적용되는지, 행 수 유지) → 저장소 테스트 → 변경 | 통합 |
| **3D** | 방 생성, 상태 색 | 로직만 테스트 목록 → 테스트 → 구현. 모양은 화면으로, 성능은 측정 | 로직만 |
| **탐색 (스파이크)** | 새 라이브러리 써보기 | 버리는 브랜치에서 자유롭게 → 병합하지 않음 → 배운 것을 테스트 목록으로 | 없음 |
| **린트 규칙 추가** | "기능끼리 import 금지" | 규칙을 어긴 예제 파일 먼저(`lint-fixtures/`) → 린트가 실패하는지 확인 → 설정 | 린트 실패가 곧 테스트 |
| **문서·설정** | ADR, CI 설정 | 테스트 없음. CI가 검사 | — |

### 단계(마일스톤)를 시작할 때

에픽 이슈의 **완료 기준**을 그 단계의 목표 테스트로 먼저 적어 둡니다. 아직 만들지 않은 것은 `it.todo('...')` / Playwright `test.fixme`로 적어서, CI를 깨뜨리지 않으면서 "남은 일"로 보이게 합니다. 이 목표 테스트가 모두 실제 테스트로 바뀌고 초록이 되면 그 단계가 끝난 것입니다.

> `it.todo`는 "아직 안 쓴 테스트"에만 씁니다. 이미 쓴 테스트를 `skip`으로 끄는 것은 금지입니다 (절대 규칙 9).

## 4. 시작 전에 테스트 목록 쓰기

### 무엇을 넣을지 고르는 질문

기능 하나를 받으면, 코드를 생각하기 전에 아래 질문에 답하며 목록을 만듭니다.

1. **이게 틀리면 누가 무엇을 잃나?** (손님의 돈·시간, 사장님의 매출, 개인정보) → 잃는 게 클수록 먼저, 깊게
2. **정상일 때 어떻게 되어야 하나?** → 성공 사례 1~2개
3. **경계는 어디인가?** (기한 직전·직후, 자정, 14일째, 최소 시간) → 경계값 사례
4. **동시에 일어나면?** (두 사람이 같은 칸, 같은 버튼 두 번) → 동시성 사례
5. **실패하면 무엇을 받아야 하나?** (어떤 에러 코드, 화면에 어떤 문구) → 실패 사례
6. **이미 다른 층에서 확인하고 있나?** → 그렇다면 여기선 빼기

### 넣지 않는 것

- 우리가 만들지 않은 것의 동작: shadcn 부품, TanStack Query 캐시 자체, Drizzle이 SQL을 만드는 방식
- 화면 배치, 색, 글꼴 (눈으로 확인)
- 내부 구현 세부 (어떤 함수를 몇 번 불렀는지, 컴포넌트 내부 상태)
- 큰 화면 통째 스냅숏 (바뀔 때마다 의미 없이 깨짐)
- 3D의 보이는 모습과 fps (측정으로 확인)

### 목록 양식

기능마다 아래 양식을 계획 문서(`docs/superpowers/plans/…`)나 작업 이슈에 적습니다. 양식 원본: [test-plan-template.md](test-plans/test-plan-template.md)

| 우선 | 상황 (한국어 문장) | 층 | 상태 |
| --- | --- | --- | --- |
| 높음 | 같은 칸에 두 신청이 동시에 오면 하나만 성공한다 | 통합(규칙) | [ ] |

- **우선**: 높음(돈·시간·개인정보) / 중간(에러 처리, 경계) / 낮음(편의)
- **상황**은 그대로 테스트 이름이 됩니다.
- 목록은 계획 승인 때 사람이 확인합니다. 진행하면서 떠오른 상황은 목록에 추가하고, PR에 "추가된 줄"로 표시합니다.

**예시**: [M1 예약 신청 (서버)](test-plans/example-m1-booking-create.md) · [M2 예약 패널 (화면)](test-plans/example-m2-booking-panel.md)

## 5. 테스트 코드 쓰는 법

### 이름은 한국어 문장으로

테스트 이름은 사람이 읽는 문서입니다. 실패했을 때 이름만 보고 무엇이 깨졌는지 알 수 있어야 합니다. 그래서 **테스트 이름(`describe`, `it`)은 한국어**로 쓰고, 파일 이름·변수·함수 이름은 영어 규칙을 그대로 따릅니다.

- `describe`는 **기능**, 그 안의 `describe`는 **상황**, `it`은 **결과**를 씁니다.
- 결과는 "~한다", "~를 받는다"처럼 끝냅니다. "~해야 한다(should)"는 쓰지 않습니다.
- 에러 코드처럼 정확한 값은 그대로 씁니다.

```ts
describe('예약 신청', () => {
  describe('같은 방·시간에 두 신청이 동시에 오면', () => {
    it('하나만 성공하고 나머지는 SLOT_TAKEN을 받는다', async () => { /* … */ });
  });

  describe('입금 기한이 지난 예약의 칸이면', () => {
    it('옛 예약을 만료시키고 새 예약을 저장한다', async () => { /* … */ });
  });
});
```

테스트 결과에는 `예약 신청 > 같은 방·시간에 두 신청이 동시에 오면 > 하나만 성공하고 나머지는 SLOT_TAKEN을 받는다`처럼 문장으로 보입니다.

### 한 테스트의 모양: 준비 → 실행 → 확인

```ts
it('기한이 지난 예약은 입금 확인할 수 없다', async () => {
  // 준비: 기한이 15:20인 입금 대기 예약, 지금은 15:21
  const clock = fixedClock('2026-12-06 15:21');
  const booking = await insertBooking(env.DB, {
    status: 'pending',
    depositDeadlineAt: kstInstant('2026-12-06 15:20'),
  });

  // 실행
  const result = confirmDeposit(env.DB, booking.id, { now: clock.now });

  // 확인
  await expect(result).rejects.toMatchObject({ code: 'INVALID_STATE' });
});
```

- 테스트 하나에 확인할 **행동은 하나**. 여러 개를 한 번에 확인하면 실패했을 때 원인을 알기 어렵습니다.
- 시각은 항상 고정합니다 (`fixedClock`). 실제 시계에 기대는 테스트는 밤에만 깨집니다.
- 필요한 데이터는 그 테스트 안에서 만듭니다. 다른 테스트가 만든 데이터에 기대지 않습니다.

### 테스트 데이터 만들기

- `tests/support/builders.ts`에 `makeStudio()`, `makeRoom()`, `makeBooking()`처럼 **기본값이 채워진 데이터를 만드는 함수**를 두고, 테스트는 바꾸고 싶은 값만 넘깁니다.
- DB에 넣는 함수는 `insertRoom(db, overrides)`, `insertBooking(db, overrides)`.
- **같은 파일의 테스트들은 DB를 같이 씁니다.** Cloudflare 테스트 환경은 DB를 테스트 파일 단위로만 분리합니다 ([공식 문서](https://developers.cloudflare.com/workers/testing/vitest-integration/isolation-and-concurrency/)). 그래서 같은 파일 안에서는 테스트마다 다른 방·날짜를 쓰거나, `beforeEach`에서 표를 비웁니다.

### 층별 요령

**서버 규칙 (통합)**
- 실제 Workers 환경과 로컬 D1로 돌립니다. 마이그레이션은 설정 파일에서 `readD1Migrations` → 테스트 시작 시 `applyD1Migrations`로 적용합니다.
- DB를 가짜로 바꾸지 않습니다. 동시성은 `Promise.all`로 같은 요청을 두 번 보내 확인합니다.

**API 계약**
- 정상 요청은 타입이 맞춰진 `testClient`로, **잘못된 요청(모르는 필드, 깨진 JSON, 인증 헤더 없음)은 `app.request`로 직접** 보냅니다. 타입이 있는 클라이언트로는 일부러 잘못된 요청을 만들기 어렵기 때문입니다.
- 확인하는 것: 상태 코드, Problem Details 형식, `code`, `fields`. 응답 문구(`title`)는 확인하지 않습니다.

**화면 (훅·폼)**
- 사용자처럼 찾습니다: `getByRole('button', { name: '예약 신청' })`, `getByLabelText('연락처')`. 화면이 한국어라 테스트도 그대로 읽힙니다.
- 서버 응답은 MSW로 만듭니다.
  - 기본 응답은 `src/client/test/msw/handlers.ts` 한 곳에, 서버와 같이 쓰는 Zod 스키마와 에러 코드 표로 만듭니다 (서버 형식이 바뀌면 타입 에러).
  - 에러 상황은 그 테스트 안에서 `server.use(...)`로 덮어씁니다.
  - 처리되지 않은 요청은 실패로 (`onUnhandledRequest: 'error'`), 테스트마다 `resetHandlers()`.
- 확인하는 것: 사용자가 보는 문구와 상태(버튼 비활성, 대안 시간 제안). 내부 상태는 보지 않습니다.

**사용자 흐름 (Playwright)**
- 모바일(iPhone, Galaxy 크기 + 터치)과 PC 프로젝트를 둡니다 (Playwright `devices`).
- 역할·이름으로 찾고(`getByRole`), 기다릴 때는 자동으로 기다리는 확인(`await expect(…).toBeVisible()`)을 씁니다. `waitForTimeout`은 쓰지 않습니다.
- 날짜는 고정하지 않고 "오늘 기준 내일 14시"처럼 상대적으로 만들고, 시드 데이터는 테스트마다 새로 넣습니다.
- 흐름은 적게: 예약 한 바퀴(모바일·PC), 3D 끈 상태의 2D 한 바퀴, 이미 찬 시간 → 대안 제안.

## 6. AI와 함께 하는 순서

```mermaid
flowchart LR
  A[테스트 목록 작성] --> B[사람이 목록 확인]
  B --> C[목록 한 줄 → 실패하는 테스트]
  C --> D{맞는 이유로 실패?}
  D -->|아니오| C
  D -->|예| E["커밋 ✅ test"]
  E --> F[최소한의 구현]
  F --> G{초록?}
  G -->|아니오| F
  G -->|예| H[정리, 여전히 초록]
  H --> I["커밋 ✨ feat"]
  I --> J{목록이 남았나}
  J -->|예| C
  J -->|아니오| K[PR]
```

1. **목록**: AI가 4장의 질문으로 테스트 목록을 쓰고, 계획 승인 때 사람이 확인합니다.
2. **빨강**: 한 줄만 테스트로 바꾸고 실행합니다. "함수가 없어서"가 아니라 **"중복이 안 막혀서"처럼 맞는 이유로** 실패하는지 출력으로 확인합니다.
3. **테스트 커밋**: `✅ test(booking): 동시 신청은 하나만 성공`
4. **초록**: 통과에 필요한 만큼만 구현합니다. **이 단계에서 테스트 파일은 고치지 않습니다.** 테스트가 틀렸다고 생각되면 멈추고 이유를 적어 사람에게 묻습니다.
5. **정리**: 코드를 다듬고 다시 실행해 초록인지 확인합니다.
6. **구현 커밋**: `✨ feat(booking): 동시 신청 중복 막기`
7. 목록에 체크하고 다음 줄로. 새로 떠오른 상황은 목록에 추가합니다.

M0에서 Claude Code 훅으로 "파일을 고치면 관련 테스트가 자동으로 돈다"를 넣어, 매 단계의 결과가 바로 보이게 합니다.

## 7. 기준과 숫자

| 항목 | 기준 |
| --- | --- |
| 커버리지 | `src/worker/services`, `src/shared`만 90% 이상을 CI에서 강제. 나머지는 숫자 목표 없음. Workers 테스트 환경은 V8 방식을 지원하지 않아 Istanbul 방식으로 잽니다 ([알려진 문제](https://developers.cloudflare.com/workers/testing/vitest-integration/known-issues/)) |
| 속도 | 단위 + 서버 통합 테스트 전체가 로컬에서 30초 안. 넘으면 느린 테스트부터 정리 |
| 불안정한 테스트 | 가끔 실패하는 테스트는 바로 이슈로 만들고 고칩니다. 재시도로 덮지 않습니다 |
| CI | lint, typecheck, test(커버리지 포함)가 PR마다. E2E는 PR마다 모바일 1개 + PC 1개 |

## 참고 자료

- Kent Beck, [Canon TDD](https://tidyfirst.substack.com/p/canon-tdd)
- Kent C. Dodds, [The Testing Trophy and Testing Classifications](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
- Martin Fowler 사이트, [TDD inside the agent loop](https://martinfowler.com/articles/exploring-gen-ai/tdd-in-the-agent-loop.html)
- Simon Willison, [Red/green TDD](https://simonwillison.net/guides/agentic-engineering-patterns/red-green-tdd/)
- Cloudflare, [Workers Vitest 설정](https://developers.cloudflare.com/workers/testing/vitest-integration/configuration/) · [격리와 동시 실행](https://developers.cloudflare.com/workers/testing/vitest-integration/isolation-and-concurrency/) · [알려진 문제](https://developers.cloudflare.com/workers/testing/vitest-integration/known-issues/)
- Hono, [Testing Helper](https://hono.dev/docs/helpers/testing)
- Vitest, [요청 가짜로 만들기 (MSW)](https://vitest.dev/guide/mocking/requests)
- Playwright, [Best Practices](https://playwright.dev/docs/best-practices)
