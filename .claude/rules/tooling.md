---
paths:
  - "package.json"
  - ".oxlintrc.json"
  - ".oxfmtrc.json"
  - "lefthook.yml"
  - "tsconfig*.json"
  - "vite.config.ts"
  - "wrangler.jsonc"
  - ".github/workflows/**"
  - ".claude/settings.json"
---

# 개발 도구 규칙

결정: `docs/adr/0009-oxlint-oxfmt.md`

| 항목 | 설정 |
| --- | --- |
| 린트 | Oxlint + 라이브러리 JS 플러그인 + 우리 규칙. 안 도는 플러그인만 ESLint로 따로 |
| 포맷 | Oxfmt: 세미콜론, 작은따옴표, 2칸, 100자, 끝 쉼표 항상, Tailwind 클래스 정렬 |
| 타입 | TypeScript `strict` + `noUncheckedIndexedAccess`, 화면·서버 tsconfig 분리 |
| 커밋 전 | lefthook `pre-commit`: 바뀐 파일만 포맷·린트 / `commit-msg`: 깃모지 형식 |
| 푸시 전 | typecheck + test |
| CI | GitHub Actions: lint, format 확인, `tsc --noEmit`, Vitest |
| 배포 | Workers Builds (main → 운영, 브랜치 → 미리보기). 직접 `wrangler deploy` 금지 |
| 패키지 | pnpm, Node 버전 고정 |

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

- 파일·폴더 kebab-case (`unicorn/filename-case`). 라우트는 코드로 정의해 `$roomId.tsx` 같은 파일명을 쓰지 않는다.
- 변수·함수·속성 camelCase, 타입·컴포넌트 PascalCase. 바인딩(`DB`)과 자동 생성 파일은 예외.
- `shared/time/kst.ts` 밖에서 `new Date()` 금지.
- `routes` → `repositories` import 금지, `features/*` 간 import 금지, `features/admin` → `three/` import 금지.

## 의존성

- 새 패키지는 이유를 PR에 적는다. 같은 일을 하는 패키지가 이미 있으면 추가하지 않는다.
- 업데이트는 `⬆️ deps:` 커밋으로 따로.
