# Isoroom (아이소룸)

인스타그램으로 홍보하는 작은 대여 공간(첫 대상: 음악 연습실)을 **3D 모형에서 직접 골라 계좌이체로 예약**하는 웹 서비스. 지금은 POC 단계이고, 진행 상황은 GitHub 마일스톤 M0~M6과 에픽 이슈 #1~#7에 있다.

## 먼저 읽을 것

- 무엇을 왜: `docs/product/prd.md` · 단계별 할 일: `docs/product/roadmap.md`
- 구조: `docs/architecture/overview.md` · 데이터: `docs/architecture/data-model.md` · 3D: `docs/architecture/3d.md`
- 결정과 이유: `docs/adr/README.md` (결정을 뒤집기 전에 해당 ADR을 읽고, 바꾸려면 새 ADR을 쓴다)
- 폴더별 코딩 규칙: `.claude/rules/` (해당 폴더 파일을 열면 자동으로 읽힌다)

## 기술 스택

Cloudflare Worker 하나에 화면·API·DB·파일·정기 작업을 올린다.

- 화면: Vite + React SPA, TanStack Router·Query, Zustand, Zod + react-hook-form, Tailwind v4, shadcn/ui(Base UI), React Three Fiber 9.8 + drei 10.7 + three r187 (WebGL2)
- 서버: Hono (RPC 클라이언트 `hc`), D1 + Drizzle, R2, Cron 5분, Resend 메일, Turnstile, Cloudflare Access(관리자)
- 도구: pnpm, TypeScript strict, Oxlint + Oxfmt, lefthook, Vitest, Playwright, GitHub Actions, Workers Builds

## 명령어

M0에서 만든다. 만들기 전에는 존재하지 않으니 실행하지 말 것.

```bash
pnpm dev                 # 로컬 개발 (화면 + Worker)
pnpm lint                # Oxlint
pnpm format              # Oxfmt
pnpm typecheck           # tsc --noEmit
pnpm test                # Vitest (Workers 환경 + 화면)
pnpm test:e2e            # Playwright (모바일·PC)
pnpm db:migrate:local    # 로컬 D1 마이그레이션
```

## 구조

```text
src/shared/   화면·서버 공통: Zod 스키마, 상수, 에러 코드, 한국 시간(kst.ts)
src/worker/   서버: routes → services(예약 규칙은 여기에만) → repositories(DB)
src/client/   화면: routes(페이지가 조립) → features(기능별, 서로 import 금지) → components·hooks·lib·three
tests/        worker(통합), e2e(Playwright)
```

## 절대 규칙

1. **같은 시간이 두 번 팔리면 안 된다.** 예약은 bookings 1줄 + slots N줄을 batch로 한 번에 저장하고, 중복은 `slots` UNIQUE(room_id, date, hour)가 막는다. 저장 전 검사만으로 막으려 하지 않는다.
2. **날짜·시각은 한국 시간 문자열**(`YYYY-MM-DD`, 정수 hour). 날짜 계산과 `new Date()`는 `src/shared/time/kst.ts`에서만.
3. 예약 규칙은 `src/worker/services/`에만. routes는 검사와 호출, repositories는 DB 접근만.
4. 에러는 `AppError(code)`로 던지고 `shared/errors/error-codes.ts`에 정의된 코드만 쓴다. 화면에 서버 메시지를 그대로 보여주지 않는다.
5. 운영 DB(`--remote`)와 배포(`wrangler deploy`)는 직접 실행하지 않는다. 사람에게 요청한다.
6. 비밀값은 파일에 쓰지 않는다. `.dev.vars`, `.env`는 읽지도 않는다.
7. 손님 개인정보(이름, 연락처)는 로그에 그대로 남기지 않는다. 전화번호는 가린다.
8. 3D는 성능 예산(`docs/architecture/3d.md`)을 넘기지 않는다. 3D가 실패해도 예약은 2D로 끝까지 되어야 한다.

## 일하는 방식

- 새 기능은 계획 먼저: 설계 → 구현 계획(`docs/superpowers/plans/`) → 테스트 먼저 → 구현 → 리뷰.
- 단계 하나를 시작하면 계획의 작업마다 이슈를 만들어 해당 에픽(#1~#7)의 하위 이슈로 연결한다.
- "끝났다"고 말하기 전에 lint, typecheck, test를 실제로 돌려 결과를 확인한다.
- 화면을 바꿨으면 모바일과 PC 둘 다 확인한다. 손님 화면은 인스타그램 인앱 브라우저도 고려한다.
- 예약 규칙(services, repositories)을 바꿨으면 `booking-rules-reviewer` 에이전트로 리뷰한다 (M0에서 추가).
- 결정을 바꾸게 되면 코드보다 ADR을 먼저 쓴다.

## 이름 규칙

| 대상 | 규칙 | 예 |
| --- | --- | --- |
| 파일·폴더 | kebab-case | `booking-service.ts`, `room-view/` |
| 변수·함수·필드, API JSON | camelCase | `roomId`, `createBooking()` |
| 타입·컴포넌트 | PascalCase | `Booking`, `BookingPanel` |
| DB 테이블·칼럼 | snake_case (Drizzle이 자동 변환) | `room_id` |
| 환경 변수·바인딩 | UPPER_SNAKE_CASE | `DB`, `RESEND_API_KEY` |

## 커밋과 글쓰기

- 커밋·PR 제목: `<깃모지> <타입>(<범위>): <설명>` (`.claude/rules/commits.md`). 작성자는 사람, AI는 `Co-Authored-By`로 남긴다.
- 계획·이슈·PR 설명·ADR은 비개발자도 이해할 수 있게 쓴다 (`.claude/rules/writing.md`).
- 설명과 문서는 한국어로 쓴다.
