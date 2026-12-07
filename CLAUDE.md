# Isoroom (아이소룸)

인스타그램으로 홍보하는 작은 대여 공간(첫 대상: 음악 연습실)을 **3D 모형에서 직접 골라 계좌이체로 예약**하는 웹 서비스. 지금은 POC 단계이고, 진행 상황은 GitHub 마일스톤 M0~M6과 에픽 이슈 #1~#7에 있다.

## 먼저 읽을 것

- **지금 상태와 다음 할 일: `docs/handoff.md`** (세션이 끝날 때마다 고쳐 쓴다)
- 무엇을 왜: `docs/product/prd.md` · 단계별 할 일: `docs/product/roadmap.md`
- 구조: `docs/architecture/overview.md` · 데이터: `docs/architecture/data-model.md` · 3D: `docs/architecture/3d.md`
- 결정과 이유: `docs/adr/README.md`
- 폴더별 코딩 규칙: `.claude/rules/`. **새 파일을 만들기 전에** 그 폴더에 해당하는 규칙 파일을 먼저 읽는다 (규칙은 기존 파일을 열 때만 자동으로 붙을 수 있다).

문서끼리 어긋나면 **절대 규칙 > ADR > `.claude/rules` > `docs/architecture` > PRD** 순서로 따른다. 모순을 발견하면 추측해서 고르지 말고 멈춰서 사람에게 묻는다.

## 기술 스택

Cloudflare Worker 하나에 화면·API·DB·파일·정기 작업을 올린다.

- 화면: Vite + React SPA, TanStack Router·Query, Zustand, Zod + react-hook-form, Tailwind v4, shadcn/ui(Base UI), React Three Fiber 9.8 + drei 10.7 + three r187 (WebGL2)
- 서버: Hono (RPC 클라이언트 `hc`), D1 + Drizzle, R2, Cron 5분, Resend 메일, Turnstile, Cloudflare Access(관리자)
- 도구: pnpm, TypeScript strict, Oxlint + Oxfmt, lefthook, Vitest, Playwright, GitHub Actions, Workers Builds

## 명령어

`db:migrate:local`은 M1에서 만든다. 그 전에는 실행하지 말 것. Node는 `.nvmrc`(26), pnpm은 `packageManager`에 고정.

```bash
pnpm dev                 # 로컬 개발 (화면 + Worker)
pnpm lint                # Oxlint
pnpm lint:fixtures       # 우리 린트 규칙이 정말 막는지 (lint-fixtures/)
pnpm format              # Oxfmt
pnpm typecheck           # tsc -b (화면·서버·설정 따로)
pnpm test                # Vitest (Workers 환경 + 화면 + 도구)
pnpm test:coverage       # 커버리지 (services·shared 90% 기준)
pnpm test:e2e            # Playwright (모바일·PC)
pnpm db:migrate:local    # 로컬 D1 마이그레이션
```

## 구조

```text
src/shared/   화면·서버 공통 순수 코드: Zod 스키마, 상수, 에러 코드, 한국 시간(kst.ts), 표시용 계산
src/worker/   서버: routes → services(예약 판정은 여기에만) → repositories(DB)
src/client/   화면: routes(페이지가 조립) → features(기능별, 서로 import 금지) → api·shared(ui·components·hooks·lib·icons)·three
tests/        worker(통합), e2e(Playwright)
```

## 절대 규칙

1. **같은 시간이 두 번 팔리면 안 된다.**
   - 예약은 bookings 1줄 + slots N줄 + 상태 기록을 batch로 한 번에 저장하고, 중복은 `slots` UNIQUE(room_id, date, hour)가 막는다. 저장 전 검사만으로 막으려 하지 않는다.
   - 상태 변경은 `UPDATE … WHERE id = ? AND status = <예상 상태> [AND 기한 조건]` 한 문장으로 하고, 바뀐 줄이 0이면 `INVALID_STATE`. "읽고 확인한 뒤 쓰기"로 처리하지 않는다.
2. **시간 형식은 두 가지뿐이다.** 예약 칸은 한국 시간 문자열과 정수(`YYYY-MM-DD`, hour), 순간(기한, 만든 시각)은 UTC 밀리초 정수(`*_at`). 둘 다 `src/shared/time/kst.ts`로만 만들고 계산한다. `new Date()`, `Date.now()`, `toLocaleString`은 그 파일 밖에서 쓰지 않는다.
3. 예약 판정(가능 여부, 기한, 상태 전환, 금액)은 `src/worker/services/`에만. 화면은 표시용 계산만 하고 금액·기한을 서버에 보내지 않는다.
4. 에러는 `AppError(code)`로 던지고 `shared/errors/error-codes.ts`에 정의된 코드만 쓴다. 화면에 서버 메시지를 그대로 보여주지 않는다.
5. **운영에 닿는 일은 사람만 한다**: main 푸시, PR 병합, 배포(`wrangler deploy`), 운영 DB(`--remote`), 비밀값 등록, DB 되돌리기. AI는 브랜치와 PR까지만 만든다 (ADR 0019).
6. 비밀값은 파일에 쓰지 않는다. `.dev.vars`, `.env`는 읽지도 않는다.
7. 로그에는 requestId, bookingId, 에러 코드, 경로 틀만 남긴다 (500 `INTERNAL`일 때만 에러 종류 이름 추가, ADR 0021). 이름·연락처·이메일·입금자명·토큰·요청 본문·헤더·에러 메시지·스택은 남기지 않는다. 예외는 3D 성능 기록 API 하나로, 정해진 숫자·단어만 남긴다 (ADR 0030).
8. 3D는 성능 예산(`docs/architecture/3d.md`)을 넘기지 않는다. 3D가 실패해도 예약은 2D로 끝까지 되어야 한다.
9. **검사를 속여서 통과시키지 않는다.** 테스트를 지우거나 `skip`하거나 기대값을 결과에 맞춰 고치지 않는다. 린트 끄기(`oxlint-disable`), `as any`, `@ts-expect-error`는 이유 주석과 PR 설명 없이 쓰지 않는다.

## 일하는 방식

- **계획이 필요한 일**: 예약 규칙, DB 구조, 3D, 새 화면. 설계(`superpowers:brainstorming`, 새 화면은 시안 → `design-reviewer`) → 구현 계획(`superpowers:writing-plans`, `docs/superpowers/plans/`, **테스트 목록 포함**) → 테스트 먼저 → 구현 → PR 전 점검. 문구 수정 같은 작은 일은 바로 한다.
- **모든 PR은 PR 전 점검(`/pre-pr`, `.claude/skills/pre-pr/SKILL.md`)을 거친다**: 디자인·접근성 리뷰 → 코드 리뷰(`frontend-reviewer` 등) → 리뷰 반영 → `/simplify` → 검사. 기록이 없으면 `pre-pr-gate.mjs` 훅이 PR 생성을 막는다. 작은 일도 같다 (필요 없는 단계는 훅이 바뀐 파일을 보고 뺀다).
- 테스트는 `docs/engineering/tdd-strategy.md`를 따른다: 목록 먼저, 한 줄씩 빨강 → 초록 → 정리, `✅ test` 커밋이 `✨ feat` 커밋보다 먼저, 테스트 이름은 한국어 문장.
- 단계를 시작하면 계획의 작업마다 이슈를 만들어 해당 에픽(#1~#7)의 하위 이슈로 연결한다.
- 작업은 브랜치(`feat/…`, `fix/…`, `docs/…`)에서 하고 PR로 올린다.
- "끝났다"고 말하기 전에 lint, typecheck, test를 실제로 돌려 결과를 확인한다.
- 화면을 바꿨으면 모바일과 PC 둘 다 확인한다. 손님 화면은 인스타그램 인앱 브라우저도 고려한다.
- 결정을 바꾸게 되면 코드보다 ADR을 먼저 쓴다.
- 새 패키지는 실제로 있는지, 최근에 관리되는지 확인하고 PR에 이유를 적는다.

## 이름 규칙

`docs/architecture/overview.md#이름-규칙`이 원본이다. 요약: 파일·폴더 kebab-case, 코드 camelCase, 타입·컴포넌트 PascalCase, DB snake_case(Drizzle 변환), 환경 변수 UPPER_SNAKE_CASE.

## 커밋과 글쓰기

- 커밋·PR 제목: `<깃모지> <타입>(<범위>): <설명>` (`.claude/rules/commits.md`). 작성자는 사람, AI는 `Co-Authored-By`로 남긴다.
- 계획·이슈·PR 설명·ADR은 비개발자도 이해할 수 있게 쓴다 (`.claude/rules/writing.md`).
- 설명과 문서는 한국어로 쓴다.
