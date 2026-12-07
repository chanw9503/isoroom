---
paths:
  - "package.json"
  - ".oxlintrc.json"
  - ".oxfmtrc.json"
  - "lefthook.yml"
  - "tsconfig*.json"
  - "vite.config.ts"
  - "wrangler.jsonc"
  - ".github/**"
  - ".claude/**"
  - "lint-fixtures/**"
---

# 개발 도구 규칙

결정: `docs/adr/0009-oxlint-oxfmt.md`, `0019-human-merges-and-deploys.md`

| 항목 | 설정 |
| --- | --- |
| 린트 | Oxlint + 라이브러리 JS 플러그인 + 우리 규칙. 안 도는 플러그인만 ESLint로 따로 |
| 포맷 | Oxfmt: 세미콜론, 작은따옴표, 2칸, 100자, 끝 쉼표 항상, Tailwind 클래스 정렬. 문서(`.md`)는 대상 아님 |
| 타입 | TypeScript `strict` + `noUncheckedIndexedAccess`, 화면·서버 tsconfig 분리 |
| 커밋 전 | lefthook `pre-commit`: 바뀐 파일만 포맷·린트 / `commit-msg`: 깃모지 형식 (깃모지 뒤 보이지 않는 문자 `U+FE0F`도 허용) |
| 푸시 전 | typecheck + test |
| CI | GitHub Actions: lint, format 확인, `tsc --noEmit`, Vitest, 린트 규칙 검증, 초기 JS 크기 |
| 배포 | Workers Builds (main → 운영, 브랜치 → 미리보기) |
| 패키지 | pnpm, Node 버전 고정 |

## 규칙이 실제로 막는지 확인

- 우리 규칙마다 **일부러 어긴 예제 파일**을 `lint-fixtures/`에 두고, CI에서 린트가 실패하는지 확인한다 (`pnpm lint:fixtures`). Oxlint가 못 막는 규칙은 작은 JS 플러그인으로 만들거나 목록에 "강제 안 됨"으로 표시한다.
- 손님 첫 화면 JS 크기를 CI에서 재서, 3D 코드가 첫 화면이나 관리자 화면 묶음에 섞이면 실패시킨다.

## 라이브러리 전용 규칙 (켜는 시점: 그 라이브러리를 처음 쓰기 전)

| 라이브러리 | 규칙 | 막는 사고 |
| --- | --- | --- |
| React Hooks | rules-of-hooks, exhaustive-deps | 훅 호출·의존성 실수 |
| TanStack Query | `@tanstack/eslint-plugin-query` recommended | 쿼리 키 누락으로 다른 날짜 예약 현황이 섞임 |
| TanStack Router | `@tanstack/eslint-plugin-router` | 라우트 타입 추론 깨짐 |
| React Three Fiber | `@react-three/eslint-plugin` | 매 프레임 객체 생성으로 폰에서 버벅임 |
| Drizzle | `eslint-plugin-drizzle` | `where` 없는 delete·update로 예약 데이터 통째 삭제 |
| 접근성 | jsx-a11y | 버튼 이름·대체 텍스트 누락 |
| Vitest | vitest 규칙 | 테스트 실수 |

## 우리 규칙

| 규칙 | 강제 방법 |
| --- | --- |
| 파일 이름 kebab-case. 라우트는 코드로 정의해 `$roomId.tsx` 같은 파일명을 쓰지 않는다 | `unicorn/filename-case` |
| 폴더 이름 kebab-case | **강제 안 됨** (리뷰) |
| 변수·함수·속성 camelCase, 타입·컴포넌트 PascalCase. 바인딩(`DB`)과 자동 생성 파일은 예외 | **강제 안 됨** (Oxlint에 이름 규칙 없음. 리뷰) |
| `shared/time/kst.ts` 밖에서 `new Date()`, `Date.now()`, `toLocaleString` 금지 (scripts, tools, 설정 파일은 예외) | `isoroom/no-raw-date` |
| 가져오기 방향: `frontend-components.md`의 표, `shared` → 화면·서버 금지, 화면 → 서버는 `import type`만, 서버 `routes` → `repositories` 금지 | `isoroom/import-boundaries` |

우리 규칙 코드: `tools/oxlint-plugin-isoroom/index.js`. 규칙을 고치면 `lint-fixtures/`에 어긴 예제부터 추가한다.

## Claude Code 권한과 훅 (`.claude/settings.json`)

- 허용: pnpm 스크립트, 로컬 D1, 테스트, 브랜치 푸시, PR 만들기
- 금지: `wrangler deploy`·`versions deploy`·`rollback`·`delete`·`triggers deploy`, `deploy` 스크립트 실행(`pnpm`·`npm`·`yarn`), `--remote`가 들어간 명령, `wrangler secret`·`versions secret`, `d1 time-travel restore`, `gh pr merge`, main 브랜치 푸시, `.dev.vars`·`.env` 읽기. main을 실제로 지키는 것은 GitHub 브랜치 보호다 (명령 규칙은 문자열 비교라 빈틈이 있을 수 있다)
- main 브랜치 보호: PR 필수, CI 통과 필수 (GitHub 설정, 사람이 켬)
- 훅: 파일을 고치면 `.claude/hooks/format-and-lint.mjs`(형식·린트, 남은 오류는 Claude에게 돌려줌), 일을 마칠 때 `run-changed-tests.mjs`(바뀐 부분 테스트), PR을 만들기 전에 `pre-pr-gate.mjs`(PR 전 점검 기록이 없으면 `gh pr create`·`gh api …/pulls`·GitHub MCP PR 생성을 막음, 점검 기록 파일 직접 수정도 막음). 훅을 고치면 같은 이름의 `*.test.ts`도 고친다.
- PR 전 점검 기록: `node .claude/hooks/pre-pr.mjs status|record|skip|check`. 어떤 단계가 필요한지는 `pre-pr-state.mjs`의 `STEPS`가 바뀐 파일로 정한다. 기록은 `.git/isoroom-pre-pr/<브랜치>/`에 남고 커밋되지 않는다.
- 플러그인: 토스 `frontend-fundamentals@toss`를 프로젝트 설정(`enabledPlugins`)으로 켠다. 설정만으로는 설치되지 않으므로 사람마다 한 번 `claude plugin install frontend-fundamentals@toss --scope project`. 외부 스킬 네 개를 `.claude/skills/`에 복사해 두었다 (모두 MIT, 출처와 커밋은 각 `SKILL.md` 끝): Vercel `vercel-react-best-practices`·`vercel-web-design-guidelines`, shadcn 공식 `shadcn`(CLI를 `shadcn@4.24`로 고정, 형식·린트 대상에서 뺌), Emil Kowalski `mobile-native`. 우리 규칙과 다르면 우리 규칙을 따른다.
- `.dev.vars.example`은 읽어도 된다 (공개 테스트 키와 로컬 전용 자리표시 값만 있는 예시). 셸로 비밀 파일을 여는 것도 하지 않는다 — 권한 설정은 `Read` 도구만 막는다.

## 의존성

- 새 패키지는 실제로 있는지, 최근 릴리스와 다운로드 수를 확인하고 PR에 이유를 적는다. 같은 일을 하는 패키지가 있으면 추가하지 않는다.
- 업데이트는 `⬆️ deps:` 커밋으로 따로.
