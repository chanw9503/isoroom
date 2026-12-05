# M0 기반 세팅 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

## 한눈에 보기

- **무엇을 만드나**: 기능은 없지만 인터넷 주소로 열리는 "빈 앱"과, 규칙을 어기면 자동으로 막히는 작업 환경을 만듭니다.
- **왜 필요한가**: 이후 단계는 AI가 대부분 코드를 씁니다. 규칙을 문서로만 두지 않고 검사기·훅·CI로 강제해야 지켜집니다.
- **끝나면 무엇이 달라지나**: PR을 올리면 자동 검사가 돌고 미리보기 주소가 생깁니다. 규칙을 어긴 코드와 형식이 틀린 커밋은 거절됩니다. AI가 파일을 고치면 자동으로 정리되고, 배포·병합 명령은 막힙니다.
- **어떻게 확인하나**: 미리보기 주소를 폰으로 열어 "서버 연결 정상"을 봅니다. 아래 작업마다 적힌 확인 방법을 따릅니다.

**Goal:** 규칙이 자동으로 지켜지는 빈 앱을 Cloudflare 미리보기에 배포한다.

**Architecture:** Worker 하나에 Vite React SPA(정적 파일)와 Hono API(`/api/*`)를 올린다. 서버 테스트는 Cloudflare Workers 테스트 환경에서, 화면 순수 로직은 jsdom에서, 사용자 흐름은 Playwright로 돌린다. 규칙은 Oxlint(우리 JS 플러그인 포함)·Oxfmt·lefthook·CI·Claude Code 훅으로 강제한다.

**Tech Stack:** Node 26, pnpm 12, TypeScript 7, Vite 8, React 19.3, Hono 4.13, Cloudflare Vite plugin 1.72, Wrangler 4.171, TanStack Router 1.170·Query 5.108, Zod 4, Tailwind 4.3, shadcn/ui(Base UI), Vitest 5.1, Playwright 1.65, Oxlint 1.96, Oxfmt 0.81, lefthook 2.3

**Spec:** 에픽 이슈 #1, `docs/product/roadmap.md`(M0), `CLAUDE.md`, `.claude/rules/*`, `docs/engineering/tdd-strategy.md`

## Global Constraints

- 버전 고정 (2026-12-05 npm 기준 확인):
  - `.nvmrc` = `26`, `packageManager` = `pnpm@12.26.0`
  - `typescript` 7.0.x, `vite` 8.4.x, `@vitejs/plugin-react` 6.3.x
  - `@cloudflare/vite-plugin` **1.72.x** (2.x는 RC이고 Wrangler 배포를 지원하지 않음), `wrangler` 4.171.x
  - `hono` 4.13.x, `react`·`react-dom` 19.3.x, `@tanstack/react-router` 1.170.x, `@tanstack/react-query` 5.108.x, `zod` 4.x
  - `tailwindcss`·`@tailwindcss/vite` 4.3.x, `shadcn` CLI 4.24.x, `sonner` 2.0.x, `pretendard` 1.3.x
  - `vitest`·`@vitest/coverage-istanbul` **5.1.x**, `@cloudflare/vitest-plugin` **1.10.x** (`@cloudflare/vitest-pool-workers`는 이 이름으로 바뀌었고 Vitest 5를 지원), `jsdom` 31.x, `@testing-library/react` 16.3.x, `@testing-library/user-event` 14.6.x, `@testing-library/jest-dom` **8.0.x**
  - (작업 1에서 변경: 처음 계획은 옛 이름 패키지 때문에 Vitest 4.1·jest-dom 7이었다)
  - `@playwright/test` 1.65.x, `oxlint` 1.96.x, `oxfmt` 0.81.x, `lefthook` 2.3.x, `@tanstack/eslint-plugin-query` 5.108.x, `@tanstack/eslint-plugin-router` 1.162.x
- Worker 이름은 `isoroom` (Cloudflare에 이미 만들어진 Worker와 같아야 빌드가 됨).
- D1·R2 연결은 처음 쓰는 단계로 미룬다 (D1은 M1, R2는 M2). 만들려면 사람이 Cloudflare 계정에서 생성해야 하고, 쓰기 전에는 필요 없다.
- `kst.ts`·`fixedClock`·테스트 데이터 builders도 시간과 DB를 처음 쓰는 M1에서 만든다.
- 서버 API는 모두 `/api` 아래. JSON 필드는 camelCase. 에러 응답은 `application/problem+json`.
- 커밋은 `.claude/rules/commits.md` 형식, 테스트 커밋(`✅ test`)이 구현 커밋보다 먼저. 작업마다 브랜치 하나, PR 하나. 병합은 사람.
- 테스트 이름은 한국어 문장 (`describe` 기능 → 상황, `it` 결과).

## Review Focus

이 계획의 테스트가 직접 다루지 않으면 사람이 처음 쓸 때 걸릴 만한 것들과, 그것을 막는 테스트를 둔 작업:

1. **화면 주소를 직접 열거나 새로고침** (인스타 링크로 `/s/…`에 바로 들어옴): 앱이 떠야 하고, `/api/…`의 없는 주소는 HTML이 아니라 Problem Details여야 한다 → 작업 6의 E2E.
2. **서버가 JSON이 아닌 응답을 줌** (Cloudflare 502 HTML, 빈 본문): 화면이 깨지지 않고 "잠시 후 다시 시도해 주세요" → 작업 5의 `parseResponse` 테스트.
3. **깃모지 뒤 보이지 않는 문자(`U+FE0F`) 유무**: 키보드마다 `⚡️`/`⚡`가 다르게 입력됨, 둘 다 통과 → 작업 2.
4. **예상 못 한 에러의 내부 내용 유출**: 에러 메시지·스택이 응답과 로그에 나가지 않음 → 작업 3.
5. **훅이 처리할 수 없는 파일을 받음** (`.md`, 이미지, 지워진 파일): 실패 없이 넘어감 → 작업 7.

---

## 파일 구조

```text
.nvmrc · package.json · pnpm-lock.yaml · tsconfig.json · tsconfig.app.json · tsconfig.worker.json · tsconfig.node.json
vite.config.ts · vitest.config.ts · playwright.config.ts · wrangler.jsonc · worker-configuration.d.ts(생성)
.oxlintrc.json · .oxfmtrc.json · lefthook.yml · components.json(shadcn) · .dev.vars.example
index.html
src/shared/errors/error-codes.ts          에러 코드 ↔ HTTP 상태 (유일한 원본)
src/shared/errors/problem-details.ts      Problem Details Zod 스키마
src/worker/index.ts                       fetch + scheduled 진입점
src/worker/app.ts                         createBaseApp(), app, AppType
src/worker/env.ts                         AppEnv
src/worker/errors/app-error.ts            AppError
src/worker/errors/on-error.ts             handleError, handleNotFound
src/worker/middleware/request-id.ts       requestId
src/worker/lib/logger.ts                  허용 필드만 남기는 로그
src/client/main.tsx · app.tsx · router.tsx
src/client/api/api-client.ts              hc 클라이언트, ApiError, parseResponse
src/client/api/error-messages.ts          코드 → 한국어 문구, toMessage
src/client/api/query-client.ts            createQueryClient, shouldRetryQuery
src/client/api/query-register.d.ts        TanStack Query Register
src/client/api/queries/health-queries.ts
src/client/routes/root-layout.tsx · home-page.tsx · not-found-page.tsx · route-error-state.tsx
src/client/components/ui/*                shadcn (button, sonner)
src/client/styles/tokens.css · index.css
scripts/check-commit-msg.ts · scripts/check-lint-fixtures.ts
tools/oxlint-plugin-isoroom/index.js      우리 규칙 (no-raw-date, import-boundaries)
lint-fixtures/**                          일부러 규칙을 어긴 예제
tests/e2e/home.spec.ts
.github/workflows/ci.yml
.claude/settings.json · .claude/hooks/format-and-lint.mjs · .claude/agents/*.md · .claude/skills/*/SKILL.md
```

---

### Task 1: 앱 뼈대와 서버 테스트 환경

**한눈에 보기**: `pnpm dev`를 켜면 화면에 "서버 연결 정상"이 보이고, 서버 테스트가 실제 Cloudflare 환경을 흉내 내 돈다. Cloudflare 자동 빌드가 성공한다.

**Files:**
- Create: `.nvmrc`, `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.worker.json`, `tsconfig.node.json`, `vite.config.ts`, `vitest.config.ts`, `wrangler.jsonc`, `index.html`, `.dev.vars.example`, `src/worker/index.ts`, `src/worker/app.ts`, `src/worker/env.ts`, `src/client/main.tsx`, `src/client/app.tsx`
- Test: `src/worker/app.test.ts`
- Modify: `docs/product/roadmap.md` (M0의 D1·R2 → M1·M2로 이동 메모)

**Interfaces:**
- Produces:
  - `src/worker/env.ts`: `export type AppEnv = { Bindings: Env; Variables: { requestId: string } }` (`Env`는 `wrangler types`가 만드는 `worker-configuration.d.ts`)
  - `src/worker/app.ts`: `export function createBaseApp(): Hono<AppEnv>` (공통 미들웨어·에러 처리를 붙이는 자리, 작업 3에서 채움), `export const app` (= `createBaseApp().basePath('/api').get('/health', …)`), `export type AppType = typeof app`
  - `GET /api/health` → `200 { "status": "ok" }`
  - `src/worker/index.ts`: `export default { fetch: app.fetch, scheduled } satisfies ExportedHandler<Env>` (scheduled는 아직 비어 있음)
  - `package.json` 스크립트: `dev`(vite), `build`(vite build), `deploy`(`vite build && wrangler deploy`), `preview`, `typecheck`(`tsc -b`), `test`(`vitest run`), `test:watch`, `types`(`wrangler types`)

- [ ] **Step 1: 프로젝트 파일 만들기**
  - `wrangler.jsonc`: `name: "isoroom"`, `main: "src/worker/index.ts"`, `compatibility_date: "2026-12-01"`, `assets: { not_found_handling: "single-page-application", run_worker_first: ["/api/*"] }`, `triggers: { crons: ["*/5 * * * *"] }`, `observability: { enabled: true }`
  - `vite.config.ts`: `react()`, `cloudflare()`
  - `vitest.config.ts`: Vitest `test.projects` 두 개
    - `worker`: `cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })`, include `src/worker/**/*.test.ts`, `src/shared/**/*.test.ts`, `tests/worker/**/*.test.ts`
    - `client`: `environment: 'jsdom'`, include `src/client/**/*.test.{ts,tsx}` (작업 5에서 셋업 파일 추가)
  - tsconfig: strict + `noUncheckedIndexedAccess`, 경로 별칭 `@shared/*`, `@worker/*`, `@client/*`. app(화면+shared, DOM), worker(서버+shared, `worker-configuration.d.ts` + `@cloudflare/vitest-plugin/types`), node(설정 파일)
  - `pnpm types`로 `worker-configuration.d.ts` 생성 후 커밋

- [ ] **Step 2: 실패하는 테스트 쓰기** (`src/worker/app.test.ts`)

```ts
describe('서버 상태 확인', () => {
  it('GET /api/health는 200과 status ok를 준다', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});
```

- [ ] **Step 3: 실패 확인** — `pnpm test --project worker` → `/api/health` 라우트가 없어 404로 FAIL
- [ ] **Step 4: 커밋** — `✅ test(worker): 서버 상태 확인 테스트`
- [ ] **Step 5: `app`의 `/health` 라우트와 `index.ts` 구현**
- [ ] **Step 6: 통과 확인** — `pnpm test --project worker` PASS, `pnpm typecheck` 통과
- [ ] **Step 7: 화면 연결** — `app.tsx`가 `/api/health`를 불러 `"서버 연결 정상"`을 보여준다 (작업 5에서 쿼리 클라이언트로 교체). `pnpm dev` → 브라우저에서 문구 확인
- [ ] **Step 8: 커밋** — `✨ feat(worker): 앱 뼈대와 서버 상태 확인 API`, 문서 수정은 `📝 docs: D1·R2 연결 시점을 M1·M2로 조정`
- [ ] **Step 9 (사람): Cloudflare 빌드 설정 변경** — Workers & Pages → isoroom → Settings → Build
  - Build command `pnpm run build` / Deploy command `npx wrangler deploy` / Non-production branch deploy command `npx wrangler versions upload`
  - Non-production branch builds 켜기 (PR마다 미리보기 주소)
  - Build variable `NODE_VERSION=26` (빌드 이미지가 `.nvmrc`를 읽지 않을 경우)
  - PR의 미리보기 빌드가 성공하는지 확인

---

### Task 2: 자동 검사 (린트·포맷·커밋 형식)

**한눈에 보기**: 규칙을 어긴 코드는 저장할 때, 형식이 틀린 커밋 메시지는 커밋할 때 거절된다. 각 규칙이 정말 막는지 "일부러 어긴 예제"로 확인한다.

**Files:**
- Create: `.oxlintrc.json`, `.oxfmtrc.json`, `lefthook.yml`, `tools/oxlint-plugin-isoroom/index.js`, `scripts/check-commit-msg.ts`, `scripts/check-lint-fixtures.ts`, `lint-fixtures/**`
- Test: `scripts/check-commit-msg.test.ts`, `lint-fixtures/**` (예제 자체가 테스트)
- Modify: `vitest.config.ts` (`tools` 프로젝트 추가: node 환경, include `scripts/**/*.test.ts`, `tools/**/*.test.ts`, `.claude/hooks/**/*.test.ts`), `package.json` (`lint`, `lint:fix`, `lint:fixtures`, `format`, `format:check`, `prepare: lefthook install`)

**Interfaces:**
- Produces:
  - `scripts/check-commit-msg.ts`: `export function checkCommitMessage(message: string): { ok: true } | { ok: false; reason: string }` + 파일 경로 인자를 받아 실패 시 종료 코드 1로 끝나는 실행부
  - 깃모지 ↔ 타입 짝 (`.claude/rules/commits.md` 표와 같음): ✨feat 🐛fix ♻️refactor ⚡️perf 💄ui ✅test 📝docs 🗃️db 🔧chore ⬆️deps 👷ci 🤖ai 🔥remove. 범위는 `[a-z0-9-]+`, 설명은 비어 있으면 안 됨. 비교 전에 `️`를 지운다. `Merge `, `Revert "`로 시작하면 통과.
  - Oxlint 우리 규칙: `isoroom/no-raw-date`(`new Date`, `Date.now`, `.toLocaleString` — `src/shared/time/kst.ts`만 예외), `isoroom/import-boundaries`(`frontend-components.md` 의존 방향 표 + 서버 `routes` → `repositories` 금지), 파일명은 `unicorn/filename-case`(kebabCase)
  - `scripts/check-lint-fixtures.ts`: `lint-fixtures/` 아래 각 파일 첫 줄의 `// expect: <rule>`을 읽고, Oxlint가 그 규칙으로 실패하는지 확인. `// expect: none` 파일은 오류가 없어야 함. 하나라도 어긋나면 종료 코드 1.

- [ ] **Step 1: 실패하는 테스트 쓰기** (`scripts/check-commit-msg.test.ts`)

```ts
describe('커밋 메시지 검사', () => {
  it.each([
    '✨ feat(booking): 예약 신청 API 추가',
    '📝 docs: ADR 18 추가',
    '⚡️ perf(3d): 그리기 호출 줄이기',
    '⚡ perf(3d): 그리기 호출 줄이기',
    'Merge pull request #12 from chanw9503/feat/x',
    'Revert "✨ feat: 무언가"',
  ])('올바른 형식이면 통과한다: %s', (msg) => {
    expect(checkCommitMessage(msg)).toEqual({ ok: true });
  });

  it.each([
    ['fix: 버그 수정', '깃모지'],
    ['✨ fix: 버그 수정', '짝'],
    ['✨ feat(Booking): 예약', '범위'],
    ['✨ feat: ', '설명'],
  ])('형식이 틀리면 이유와 함께 거절한다: %s', (msg, reasonPart) => {
    const result = checkCommitMessage(msg);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toContain(reasonPart);
  });
});
```

- [ ] **Step 2: 실패 확인** — `pnpm test --project tools` → 모듈 없음으로 FAIL
- [ ] **Step 3: 일부러 어긴 예제 쓰기** (`lint-fixtures/`, 경로는 실제 `src/` 구조를 흉내 냄)
  - `lint-fixtures/src/client/features/booking/raw-date.ts` — `// expect: isoroom/no-raw-date`, `new Date()` 사용
  - `lint-fixtures/src/shared/time/kst.ts` — `// expect: none`, `new Date()` 허용
  - `lint-fixtures/src/client/features/booking/imports-other-feature.ts` — `// expect: isoroom/import-boundaries`, `../room-view/x` 가져옴
  - `lint-fixtures/src/client/features/admin/imports-three.ts` — `// expect: isoroom/import-boundaries`, `../../three/x` 가져옴
  - `lint-fixtures/src/worker/routes/imports-repository.ts` — `// expect: isoroom/import-boundaries`
  - `lint-fixtures/src/client/components/BadName.tsx` — `// expect: unicorn/filename-case`
  - `lint-fixtures/src/client/features/booking/hooks/use-thing.ts` — `// expect: none`, 같은 기능 안·`components`·`shared` 가져오기
- [ ] **Step 4: `pnpm lint:fixtures` 실행** → 규칙이 아직 없어 FAIL 확인
- [ ] **Step 5: 커밋** — `✅ test(ci): 커밋 형식 검사와 린트 규칙 예제`
- [ ] **Step 6: 구현**
  - `checkCommitMessage`
  - `tools/oxlint-plugin-isoroom/index.js` (ESLint 규칙 API 형식. JS 플러그인은 알파라 동작 안 하는 부분은 PR에 기록)
  - `.oxlintrc.json`: categories correctness 오류, plugins `react`·`jsx-a11y`·`unicorn`·`typescript`·`vitest`·`import`, jsPlugins `@tanstack/eslint-plugin-query`·`@tanstack/eslint-plugin-router`·`./tools/oxlint-plugin-isoroom/index.js`, ignorePatterns `lint-fixtures/**`, `worker-configuration.d.ts`, `src/client/components/ui/**` (shadcn이 만든 원본은 고치지 않음)
  - `.oxfmtrc.json`: `semi: true`, `singleQuote: true`, `tabWidth: 2`, `printWidth: 100`, `trailingComma: "all"`, ignore `pnpm-lock.yaml`, `worker-configuration.d.ts`
  - `lefthook.yml`: `pre-commit`(staged 파일만 `oxfmt` → `oxlint --fix`, `stage_fixed: true`), `commit-msg`(`node scripts/check-commit-msg.ts {1}`), `pre-push`(`pnpm typecheck && pnpm test`)
- [ ] **Step 7: 통과 확인** — `pnpm test --project tools` PASS, `pnpm lint:fixtures` PASS, `pnpm lint` 0 오류, `pnpm format:check` 통과
- [ ] **Step 8: 실제로 막히는지 확인** — `git commit --allow-empty -m "fix"` → 거절됨
- [ ] **Step 9: 커밋** — `🔧 chore(ci): Oxlint·Oxfmt·lefthook과 우리 린트 규칙`
- [ ] **Step 10: 강제 안 되는 규칙 기록** — camelCase 이름 규칙 등 Oxlint로 막을 수 없는 항목을 `.claude/rules/tooling.md` "우리 규칙"에 "(강제 안 됨)"으로 표시 → `🤖 ai: 강제 안 되는 린트 규칙 표시`

---

### Task 3: 서버 공통 — 에러 응답

**한눈에 보기**: 서버의 모든 실패가 정해진 형식(Problem Details + 에러 코드 + 문의 코드)으로 나간다. 예상 못 한 에러는 내부 내용을 숨긴다.

**Files:**
- Create: `src/shared/errors/error-codes.ts`, `src/shared/errors/problem-details.ts`, `src/worker/errors/app-error.ts`, `src/worker/errors/on-error.ts`, `src/worker/middleware/request-id.ts`, `src/worker/lib/logger.ts`
- Modify: `src/worker/app.ts` (`createBaseApp`에 request-id, onError, notFound 연결)
- Test: `src/worker/errors/on-error.test.ts`, `src/shared/errors/error-codes.test.ts`

**Interfaces:**
- Produces:
  - `ERROR_DEFINITIONS` (`as const`): `VALIDATION 400`, `UNAUTHENTICATED 401`, `BOT_CHECK_FAILED 403`, `NOT_FOUND 404`, `SLOT_TAKEN 409`, `PENDING_LIMIT 409`, `INVALID_STATE 409`, `IDEMPOTENCY_MISMATCH 409`, `BOOKING_CLOSED 422`, `RATE_LIMITED 429`, `INTERNAL 500`. `export type ErrorCode = keyof typeof ERROR_DEFINITIONS`, `export function statusOf(code: ErrorCode): number`
  - `problemDetailsSchema` (Zod): `{ type: 'about:blank', title: string, status: number, code: ErrorCode, requestId: string, fields?: Record<string, ErrorCode> }`. `title`은 코드 그대로 (화면은 쓰지 않음). `export type ProblemDetails`
  - `class AppError extends Error { constructor(readonly code: ErrorCode, readonly fields?: Record<string, ErrorCode>) }`
  - `handleError(err: unknown, c: Context<AppEnv>): Response`, `handleNotFound(c: Context<AppEnv>): Response` — `Content-Type: application/problem+json`
  - 모든 응답 헤더 `X-Request-Id` (요청마다 `crypto.randomUUID()`)
  - `logger.ts`: `logFailure(entry: { requestId: string; code: ErrorCode; route: string }): void` — 4xx는 `console.warn`, 5xx는 `console.error`, 이 세 필드만 남김

- [ ] **Step 1: 실패하는 테스트 쓰기** (`on-error.test.ts`, 테스트 안에서 `createBaseApp()`에 일부러 실패하는 라우트를 붙여 확인)

```ts
describe('에러 응답', () => {
  describe('없는 API 주소를 부르면', () => {
    it('404 NOT_FOUND를 Problem Details 형식으로 받는다', async () => {
      const res = await app.request('/api/no-such-thing');
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toContain('application/problem+json');
      const body = problemDetailsSchema.parse(await res.json());
      expect(body.code).toBe('NOT_FOUND');
      expect(body.requestId).toBe(res.headers.get('x-request-id'));
    });
  });

  describe('AppError를 던지면', () => {
    it.each(Object.keys(ERROR_DEFINITIONS))('%s는 정해진 HTTP 상태로 바뀐다', async (code) => { /* status === statusOf(code) */ });
    it('fields가 있으면 응답에 그대로 담긴다', async () => { /* AppError('VALIDATION', { phone: 'VALIDATION' }) */ });
  });

  describe('예상 못 한 에러가 나면', () => {
    it('500 INTERNAL을 받고 에러 메시지와 스택은 응답에 없다', async () => { /* throw new Error('secret-detail') → 본문에 'secret-detail' 없음 */ });
    it('로그에는 requestId, code, route만 남는다', async () => { /* console.error spy → 인자 객체 키가 정확히 세 개, 'secret-detail' 없음 */ });
  });

  describe('정상 응답도', () => {
    it('X-Request-Id 헤더가 있다', async () => { /* /api/health */ });
  });
});
```

`error-codes.test.ts`: `it('모든 코드의 상태가 400~599 사이다')`, `it('409 코드는 충돌 네 가지다')` (SLOT_TAKEN, PENDING_LIMIT, INVALID_STATE, IDEMPOTENCY_MISMATCH).

- [ ] **Step 2: 실패 확인** — `pnpm test --project worker` FAIL (모듈 없음)
- [ ] **Step 3: 커밋** — `✅ test(worker): 에러 응답 형식 테스트`
- [ ] **Step 4: 구현** — 위 Interfaces대로. `route`는 Hono의 `c.req.routePath` (실제 값이 아닌 경로 틀)
- [ ] **Step 5: 통과 확인** — `pnpm test`, `pnpm lint`, `pnpm typecheck`
- [ ] **Step 6: 커밋** — `✨ feat(worker): Problem Details 에러 응답과 요청 id`

---

### Task 4: UI 기초 (shadcn·디자인 토큰·글꼴)

**한눈에 보기**: 화면에 우리 색(월넛·아이보리·피아노 블랙)과 Pretendard 글꼴이 적용되고, 버튼과 알림 메시지(토스트) 부품을 쓸 수 있다. 보이는 것이라 테스트 대신 화면으로 확인한다.

**Files:**
- Create: `components.json`, `src/client/styles/index.css`, `src/client/styles/tokens.css`, `src/client/components/ui/button.tsx`, `src/client/components/ui/sonner.tsx`, `src/client/lib/cn.ts`
- Modify: `vite.config.ts` (`tailwindcss()` 추가), `src/client/main.tsx` (css import), `.oxfmtrc.json` (`sortTailwindcss: { stylesheet: "src/client/styles/index.css" }`)

**Interfaces:**
- Produces:
  - `tokens.css` CSS 변수: `--color-walnut: #6b4a33`, `--color-ivory: #f7f2e8`, `--color-piano-black: #141414`, `--color-accent: #d9822b`, 상태 색 `--color-status-available: #2f9e6b`, `--color-status-pending: #d49a00`, `--color-status-in-use: #c2410c`. shadcn 의미 토큰(`--background`, `--foreground`, `--primary` …)은 위 색에 연결. Tailwind `@theme`로 `bg-walnut`, `text-status-available` 등 클래스 생성
  - 글꼴: `pretendard` 패키지의 dynamic subset CSS, `font-family: 'Pretendard Variable', Pretendard, system-ui, sans-serif`
  - `cn(...inputs: ClassValue[]): string` (shadcn 기본)

- [ ] **Step 1: Tailwind v4 + shadcn 초기화** — `pnpm dlx shadcn@4.24 init`에서 Base UI 선택, 경로를 `src/client/components/ui`, `src/client/lib`로. `pnpm dlx shadcn@4.24 add button sonner`. 생성된 파일명이 kebab-case인지 확인
- [ ] **Step 2: 토큰과 글꼴 적용** — 위 값 그대로
- [ ] **Step 3: 확인** — `pnpm dev` → 첫 화면 배경 아이보리, 글자 피아노 블랙, Pretendard 적용 (개발자 도구에서 font-family 확인). `pnpm lint`, `pnpm format:check`, `pnpm build` 통과
- [ ] **Step 4: 커밋** — `💄 ui: shadcn·디자인 토큰·Pretendard 적용`

---

### Task 5: 화면 공통 — API 클라이언트·에러 문구·라우터

**한눈에 보기**: 화면이 서버를 부르는 방법이 하나로 정해지고, 실패하면 에러 코드에 맞는 한국어 문구가 뜬다. 없는 화면 주소는 "페이지를 찾을 수 없어요"를 보여준다.

**Files:**
- Create: `src/client/api/api-client.ts`, `src/client/api/error-messages.ts`, `src/client/api/query-client.ts`, `src/client/api/query-register.d.ts`, `src/client/api/queries/health-queries.ts`, `src/client/router.tsx`, `src/client/routes/root-layout.tsx`, `src/client/routes/home-page.tsx`, `src/client/routes/not-found-page.tsx`, `src/client/routes/route-error-state.tsx`, `src/client/test/setup.ts`
- Modify: `src/client/app.tsx` (QueryClientProvider + RouterProvider), `vitest.config.ts` (`client` 프로젝트 `setupFiles: ['src/client/test/setup.ts']`, jest-dom)
- Test: `src/client/api/api-client.test.ts`, `src/client/api/error-messages.test.ts`, `src/client/api/query-client.test.ts`

**Interfaces:**
- Consumes: `AppType` (작업 1), `ErrorCode`, `problemDetailsSchema` (작업 3)
- Produces:
  - `export const api = hc<AppType>('/')` → 사용 예 `api.api.health.$get()`
  - `type ClientErrorCode = ErrorCode | 'NETWORK'`
  - `class ApiError extends Error { code: ClientErrorCode; status: number; requestId: string | null; fields?: Record<string, ErrorCode> }`
  - `parseResponse<T>(request: Promise<Response>): Promise<T>` — 성공이면 JSON, Problem Details면 그대로 `ApiError`, JSON이 아니거나 형식이 다르면 `ApiError('INTERNAL', status)`, `fetch`가 거부되면 `ApiError('NETWORK', 0)`
  - `ERROR_MESSAGES satisfies Record<ClientErrorCode, string>`:
    - VALIDATION `입력한 내용을 다시 확인해 주세요.` · UNAUTHENTICATED `다시 로그인해 주세요.` · BOT_CHECK_FAILED `잠시 후 다시 시도해 주세요.` · NOT_FOUND `찾는 내용이 없어요.`
    - SLOT_TAKEN `방금 다른 분이 이 시간을 예약했어요.` · PENDING_LIMIT `입금을 기다리는 예약이 이미 있어요.` · INVALID_STATE `예약 상태가 바뀌었어요. 새로 고침해 주세요.` · IDEMPOTENCY_MISMATCH `이미 처리된 신청이에요. 새로 고침해 주세요.`
    - BOOKING_CLOSED `지금은 예약할 수 없는 시간이에요.` · RATE_LIMITED `요청이 많아요. 잠시 후 다시 시도해 주세요.` · INTERNAL `잠시 후 다시 시도해 주세요.` · NETWORK `인터넷 연결을 확인해 주세요.`
  - `toMessage(error: unknown): string` — `ApiError`가 아니면 INTERNAL 문구
  - `shouldRetryQuery(failureCount: number, error: ApiError): boolean` — 5xx 또는 NETWORK이고 `failureCount < 2`일 때만 true
  - `createQueryClient(): QueryClient` — queries: `staleTime: 30_000`, `retry: shouldRetryQuery` / mutations: `retry: false` / MutationCache `onError`: `meta.silent`이거나 `meta.handledCodes`에 코드가 있으면 넘어가고, 아니면 `toast.error(toMessage(error))` / QueryCache `onError`: `query.state.data !== undefined`일 때만 토스트
  - `query-register.d.ts`: `Register { defaultError: ApiError; mutationMeta: { handledCodes?: ClientErrorCode[]; silent?: boolean } }`
  - `healthQueries.status()` → `queryOptions({ queryKey: ['health'] as const, queryFn: () => parseResponse(api.api.health.$get()) })`
  - 라우트(코드 정의): `/` → `HomePage` ("서버 연결 정상" / 실패 시 `toMessage`), `notFoundComponent` → `NotFoundPage` ("페이지를 찾을 수 없어요"), `errorComponent` → `RouteErrorState` (`toMessage` + 문의 코드 `requestId` 있으면 표시)

- [ ] **Step 1: 실패하는 테스트 쓰기**

```ts
// api-client.test.ts
describe('서버 응답 해석', () => {
  it('Problem Details 404는 NOT_FOUND ApiError가 된다', async () => { /* code, status 404, requestId */ });
  it('fields가 있으면 ApiError에 담긴다', async () => {});
  it('JSON이 아닌 502 응답은 INTERNAL ApiError가 된다', async () => { /* new Response('<html>', { status: 502 }) */ });
  it('형식이 다른 JSON 에러는 INTERNAL ApiError가 된다', async () => {});
  it('네트워크 실패는 NETWORK ApiError가 된다', async () => { /* Promise.reject(new TypeError('Failed to fetch')) */ });
  it('성공 응답은 JSON 본문을 돌려준다', async () => {});
});

// error-messages.test.ts
describe('에러 문구', () => {
  it.each(Object.entries(ERROR_MESSAGES))('%s 코드는 정해진 한국어 문구를 보여준다', (code, message) => {});
  it('ApiError가 아닌 에러는 "잠시 후 다시 시도해 주세요."를 보여준다', () => {});
});

// query-client.test.ts
describe('조회 재시도 규칙', () => {
  it('4xx는 다시 시도하지 않는다', () => { expect(shouldRetryQuery(0, apiError('NOT_FOUND', 404))).toBe(false); });
  it('5xx는 두 번까지 다시 시도한다', () => { /* (0,500) true, (1,500) true, (2,500) false */ });
  it('네트워크 실패도 두 번까지 다시 시도한다', () => {});
});
describe('저장 요청 실패 처리', () => {
  it('저장 요청은 자동으로 다시 시도하지 않는다', () => { /* createQueryClient().getDefaultOptions().mutations?.retry === false */ });
  it('handledCodes에 있는 코드는 중앙 토스트를 띄우지 않는다', async () => { /* sonner toast.error spy */ });
  it('그 밖의 코드는 코드별 문구로 토스트를 띄운다', async () => {});
});
```

- [ ] **Step 2: 실패 확인** — `pnpm test --project client` FAIL
- [ ] **Step 3: 커밋** — `✅ test(client): 서버 응답 해석·에러 문구·재시도 규칙 테스트`
- [ ] **Step 4: 구현** — Interfaces대로. `app.tsx`의 임시 fetch를 `healthQueries`로 교체
- [ ] **Step 5: 통과 확인** — `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm dev`에서 `/` 와 `/no-such-page` 직접 열어 확인
- [ ] **Step 6: 커밋** — `✨ feat(client): API 클라이언트·에러 문구·라우터 기본`

---

### Task 6: CI와 사용자 흐름 테스트, 미리보기

**한눈에 보기**: PR을 올리면 GitHub가 검사·테스트·폰 화면 흐름 테스트를 자동으로 돌리고, 통과해야 병합할 수 있다. 미리보기 주소가 PR에 붙는다.

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/home.spec.ts`, `.github/workflows/ci.yml`
- Modify: `CLAUDE.md` (명령어 절의 "M0에서 만든다"를 "`db:migrate:local`은 M1에서 만든다"로), `package.json` (`test:e2e`, `test:coverage`), `vitest.config.ts` (coverage: provider `istanbul`, include `src/worker/services/**`, `src/shared/**`, thresholds lines·branches·functions·statements 90)

**Interfaces:**
- Consumes: 작업 1의 `/api/health`, 작업 5의 `HomePage`·`NotFoundPage`, 작업 3의 Problem Details
- Produces:
  - Playwright projects: `mobile-safari`(`devices['iPhone 15']`), `mobile-chrome`(`devices['Pixel 7']`), `desktop`(`devices['Desktop Chrome']`). `webServer`: `pnpm dev --port 5173 --strictPort`, `reuseExistingServer: !process.env.CI`
  - CI job 이름: `검사`(install → `format:check` → `lint` → `lint:fixtures` → `typecheck` → `test:coverage`), `사용자 흐름`(chromium·webkit 설치 → `test:e2e --project=mobile-safari --project=desktop`). Node는 `.nvmrc`, pnpm 캐시

- [ ] **Step 1: 실패하는 E2E 쓰기** (`tests/e2e/home.spec.ts`)

```ts
test.describe('첫 화면', () => {
  test('서버 연결 정상이 보인다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('서버 연결 정상')).toBeVisible();
  });
  test('없는 화면 주소를 직접 열면 앱이 뜨고 "페이지를 찾을 수 없어요"를 보여준다', async ({ page }) => {
    await page.goto('/s/no-such-studio');
    await expect(page.getByText('페이지를 찾을 수 없어요')).toBeVisible();
  });
  test('없는 API 주소는 화면이 아니라 Problem Details를 준다', async ({ request }) => {
    const res = await request.get('/api/no-such-thing');
    expect(res.status()).toBe(404);
    expect(res.headers()['content-type']).toContain('application/problem+json');
  });
});
```

- [ ] **Step 2: 실패 확인** — 설정 없이 `pnpm test:e2e` FAIL (설정 파일 없음) → `✅ test(client): 첫 화면 사용자 흐름 테스트`
- [ ] **Step 3: Playwright 설정과 CI 작성**
- [ ] **Step 4: 통과 확인** — 로컬 `pnpm test:e2e` 세 프로젝트 PASS, `pnpm test:coverage` PASS
- [ ] **Step 5: 커밋** — `👷 ci: GitHub Actions 검사와 Playwright 사용자 흐름`
- [ ] **Step 6: PR에서 확인** — 두 job이 돌고 통과, Workers Builds 미리보기 주소가 PR에 붙음, 폰으로 열어 "서버 연결 정상"
- [ ] **Step 7 (사람): main 브랜치 보호** — Settings → Branches → `main`: PR 필수, 상태 검사 `검사`·`사용자 흐름` 필수 (원하면 Claude가 Chrome으로 진행)

---

### Task 7: AI 세팅 마무리

**한눈에 보기**: Claude Code가 파일을 고치면 자동으로 정리·검사되고, 일을 마칠 때 바뀐 부분의 테스트가 돈다. 배포·병합·운영 DB 명령과 비밀 파일 읽기는 막힌다. 예약 규칙 리뷰 AI와 반복 작업 명령이 생긴다.

**Files:**
- Create: `.claude/settings.json`, `.claude/hooks/format-and-lint.mjs`, `.claude/hooks/run-changed-tests.mjs`, `.claude/agents/booking-rules-reviewer.md`, `.claude/agents/mobile-perf-checker.md`, `.claude/skills/new-component/SKILL.md`, `.claude/skills/db-migration/SKILL.md`, `.claude/skills/deploy/SKILL.md`
- Test: `.claude/hooks/format-and-lint.test.ts`
- Modify: `docs/ai-workflow.md` (장치 표의 "(M0)" 표시 정리)

**Interfaces:**
- Produces:
  - `format-and-lint.mjs`: 표준 입력의 훅 JSON에서 `tool_input.file_path`를 읽고, 확장자가 `.ts .tsx .js .mjs .json .css`이고 파일이 있으면 `pnpm exec oxfmt <file>` → `pnpm exec oxlint --fix <file>`. 그 밖은 아무것도 하지 않고 종료 코드 0. 린트 오류가 남으면 종료 코드 2와 오류 내용(stderr)으로 Claude에게 알림
  - `run-changed-tests.mjs` (Stop 훅): `pnpm exec vitest run --changed`, 실패하면 종료 코드 2와 실패 요약
  - `settings.json`:
    - hooks: `PostToolUse` matcher `Edit|Write|MultiEdit` → format-and-lint, `Stop` → run-changed-tests
    - permissions.allow: `Bash(pnpm lint*)`, `Bash(pnpm format*)`, `Bash(pnpm typecheck*)`, `Bash(pnpm test*)`, `Bash(pnpm dev*)`, `Bash(pnpm exec vitest*)`, `Bash(pnpm exec oxlint*)`, `Bash(pnpm exec oxfmt*)`, `Bash(git status*)`, `Bash(git diff*)`, `Bash(git log*)`
    - permissions.deny: `Bash(wrangler deploy*)`, `Bash(npx wrangler deploy*)`, `Bash(pnpm exec wrangler deploy*)`, `Bash(pnpm run deploy*)`, `Bash(*versions deploy*)`, `Bash(*--remote*)`, `Bash(*wrangler secret*)`, `Bash(*time-travel restore*)`, `Bash(gh pr merge*)`, `Bash(git push*main*)`, `Read(./.dev.vars)`, `Read(./.dev.vars.*)`, `Read(./.env)`, `Read(./.env.*)`
  - 에이전트 (frontmatter `name`, `description`, `tools`, `model: inherit`):
    - `booking-rules-reviewer`: tools `Read, Grep, Glob`. CLAUDE.md 절대 규칙 1~3·7과 `worker.md`·`database.md`를 기준으로 바뀐 파일을 검토, 결과는 "위반 / 의심 / 문제없음" 표
    - `mobile-perf-checker`: tools `Read, Grep, Glob, Bash`. `docs/architecture/3d.md` 예산 기준 측정. 측정 스크립트는 M3에서 추가된다고 본문에 명시
  - 스킬: `new-component`(`frontend-components.md` 기준으로 층 정하기 → 파일·Props·테스트 뼈대), `db-migration`(`database.md` 순서), `deploy`(`disable-model-invocation: true`, 사람용 점검 목록: DB 먼저 → PR 병합 → Workers Builds 확인)

- [ ] **Step 1: 실패하는 테스트 쓰기** (`format-and-lint.test.ts`, 임시 폴더의 파일로 스크립트를 실제 실행)

```ts
describe('파일 수정 후 자동 정리 훅', () => {
  it('정리가 필요한 ts 파일을 받으면 형식을 맞춘다', async () => { /* "const a=1" → 'const a = 1;' */ });
  it('md 파일을 받으면 아무것도 하지 않고 성공한다', async () => {});
  it('지워진 파일 경로를 받아도 실패하지 않는다', async () => {});
  it('고칠 수 없는 린트 오류가 남으면 종료 코드 2와 오류 내용을 준다', async () => {});
});
```

- [ ] **Step 2: 실패 확인** — `pnpm test --project tools` FAIL → `✅ test(ai): 자동 정리 훅 테스트`
- [ ] **Step 3: 구현** — 훅 스크립트, `settings.json`, 에이전트, 스킬
- [ ] **Step 4: 통과 확인** — `pnpm test --project tools` PASS
- [ ] **Step 5: 설정 확인** — `claude doctor`에서 건너뛴 규칙 없음. Claude Code 세션에서 `pnpm run deploy` 시도 → 거부됨, `.dev.vars.example`이 아닌 `.dev.vars` 읽기 → 거부됨, 파일 수정 → 자동 정리 확인
- [ ] **Step 6: 커밋** — `🤖 ai: 자동 정리·테스트 훅, 권한, 리뷰 에이전트, 스킬`

---

## M0 완료 확인 (에픽 #1의 완료 기준)

| 기준 | 확인 방법 | 작업 |
| --- | --- | --- |
| 미리보기 주소를 폰으로 열면 "서버 연결 정상" | PR의 미리보기 주소 | 1, 6 |
| PR에 자동 검사가 돌고 통과 표시 | PR 체크 | 6 |
| 규칙을 어긴 코드·형식이 틀린 커밋 거절 | `pnpm lint:fixtures`, 잘못된 커밋 시도 | 2 |
| AI가 파일을 고치면 자동 정리·검사 | Claude Code 세션 | 7 |
| 없는 주소에 한국어 에러 문구 | 브라우저, E2E | 5, 6 |

## 작업 순서와 PR

| 순서 | 작업 | 브랜치 | 먼저 끝나야 할 작업 |
| --- | --- | --- | --- |
| 1 | 앱 뼈대와 서버 테스트 환경 | `feat/m0-app-skeleton` | — |
| 2 | 자동 검사 | `chore/m0-lint-format` | 1 |
| 3 | 서버 공통 에러 응답 | `feat/m0-error-response` | 2 |
| 4 | UI 기초 | `feat/m0-ui-foundation` | 2 |
| 5 | 화면 공통 | `feat/m0-client-foundation` | 3, 4 |
| 6 | CI와 사용자 흐름 | `chore/m0-ci-e2e` | 5 |
| 7 | AI 세팅 마무리 | `chore/m0-ai-setup` | 2 |
