# 개발 규칙

> 이 문서의 내용은 다음 단계에서 `.claude/rules/*.md`로 옮겨지고, 그 뒤로는 그 파일들이 규칙의 원본이 됩니다.

## 개발 환경


린트는 Oxlint, 포맷은 Oxfmt로 한다. 우리가 쓰는 라이브러리(TanStack Query·Router, React Three Fiber, Drizzle)의 전용 규칙이 ESLint 플러그인으로만 나와 있는데, Oxlint는 이를 JS 플러그인으로 그대로 돌릴 수 있다. JS 플러그인은 알파, Oxfmt는 베타라서, 돌지 않는 플러그인이 있으면 그것만 ESLint로 돌린다.

| 항목 | 선택 |
| --- | --- |
| 린트 | Oxlint (타입 기반 규칙 포함) + 라이브러리 JS 플러그인 + 우리 전용 규칙 |
| 포맷 | Oxfmt: 세미콜론 붙임, 작은따옴표, 들여쓰기 2칸, 한 줄 100자, 쓰기 쉼표 항상, Tailwind 클래스 정렬 |
| 타입 검사 | TypeScript `strict` + `noUncheckedIndexedAccess`, 화면용·서버용 tsconfig 분리 |
| 커밋 전 | lefthook: 바뀐 파일만 포맷·린트 |
| 푸시 전 | 타입 검사 + 테스트 |
| CI | GitHub Actions: 린트, 포맷 확인, `tsc --noEmit`, Vitest |
| 배포 | Cloudflare Workers Builds (main → production, 브랜치 → preview) |
| 패키지 | pnpm, Node 버전 고정 |
| 에디터 | VS Code Oxc 확장, 저장 시 포맷 (`.vscode/settings.json` 공유) |

## 라이브러리 전용 규칙


| 라이브러리 | 규칙 | 막는 사고 | 방식 |
| --- | --- | --- | --- |
| React Hooks | rules-of-hooks, exhaustive-deps | 훅 호출·의존성 실수 | Oxlint 내장 |
| TanStack Query | `@tanstack/eslint-plugin-query` recommended | queryKey 누락으로 다른 날짜 예약 현황이 섞임 | JS 플러그인 |
| TanStack Router | `@tanstack/eslint-plugin-router` | 라우트 타입 추론 깨짐 | JS 플러그인 |
| React Three Fiber | `@react-three/eslint-plugin` (no-clone-in-frame-loop, no-new-in-loop) | 매 프레임 객체 생성으로 폰에서 버벅임 | JS 플러그인 |
| Drizzle | `eslint-plugin-drizzle` (where 없는 delete·update 금지) | 예약 데이터 통째 삭제·수정 | JS 플러그인 |
| 접근성 | jsx-a11y | 버튼 이름·이미지 대체 텍스트 누락 | Oxlint 내장 |
| Vitest | vitest 규칙 | 테스트 실수 | Oxlint 내장 |

## 우리 전용 규칙


- 파일·폴더는 kebab-case (`unicorn/filename-case`). 라우트는 코드 기반 정의를 써서 `__root.tsx`·`$roomId.tsx` 같은 파일명 충돌을 피한다.
- 변수·함수·속성은 camelCase, 타입·컴포넌트는 PascalCase. Oxlint에서 바로 강제할 수 없으면 작은 자체 규칙을 만든다. 바인딩(`DB`, `MEDIA_BUCKET`)과 자동 생성 파일은 예외.
- `shared/time/kst.ts` 밖에서 `new Date()`로 날짜 계산 금지 (자정 근처 하루 밀림 버그 방지).
- `routes`가 `repositories`를 직접 부르지 못함, `features/admin`이 `three/`를 불러오지 못함 (계층·번들 크기 보호).

**넣는 순서**: 첫날 Oxlint 기본 규칙·React Hooks·a11y·파일명·계층 규칙과 Oxfmt·lefthook·CI → 라이브러리를 설치할 때마다 그 플러그인 추가 → Drizzle·R3F 규칙은 해당 코드를 쓰기 전에 먼저.

## UI 라이브러리와 디자인 토큰


shadcn/ui(Base UI 기반)를 씁니다. 컴포넌트 코드가 프로젝트 안에 복사되어 직접 고칠 수 있습니다. 색은 월넛·아이보리·피아노 블랙에 강조색 하나를 더하고, 예약 상태별 색은 토큰으로 정합니다. 글꼴은 Pretendard, 터치 영역은 최소 44px입니다. 디자인 시스템 문서는 구현하면서 만듭니다.

## 컴포넌트 규칙


토스 Frontend Fundamentals의 네 기준(가독성, 예측 가능성, 응집도, 결합도)을 따릅니다. 아토믹 디자인은 3단으로 느슨하게만 씁니다.

| 단계 | 위치 | 들어가는 것 |
| --- | --- | --- |
| 기본 부품 | `components/ui/` | shadcn이 만든 Button, Sheet 등. 직접 수정은 최소한 |
| 공용 조합 | `components/common/` | 두 기능 이상에서 쓰는 조합 (TimeRangePicker, StatusBadge) |
| 기능 | `features/<기능>/` | 그 기능 전용 components, hooks, api, utils, constants |

- 처음엔 기능 폴더에 만들고, 두 번째 기능에서 쓰게 될 때 `common/`으로 올립니다.
- `hooks/`는 React 상태·효과를 쓰는 것(`use-` 로 시작), `lib/`는 React 없는 순수 함수, 예약 규칙은 `shared/`나 서버 `services/`에 둡니다.
- 이름: 파일 `booking-sheet.tsx`, 컴포넌트 `BookingSheet`, Props `BookingSheetProps`, 훅 `useAvailableSlots`. 받는 이벤트는 `onSelect`, 안의 함수는 `handleSelect`. boolean은 `is`/`has`/`can`. 생김새가 아니라 역할로 이름 짓습니다.
- 파일 분리: export 컴포넌트는 파일당 하나, 함께 실행되지 않는 코드는 컴포넌트를 나눔, 로직은 훅으로 빼고 컴포넌트는 그리기에 집중, 150줄쯤 넘으면 나눌지 봅니다. index.ts 재수출 파일은 만들지 않습니다.
- 복잡한 조건과 숫자에는 이름을 붙이고, props는 3단계 넘게 내려보내지 않으며(조합이나 Zustand 사용), 중복이 두 번일 때까지는 공통화하지 않습니다.

## AI 에이전트 세팅 (Claude Code)


Claude Code만 쓰므로 규칙 원본은 `CLAUDE.md` 하나에 둡니다.

| 파일 | 역할 |
| --- | --- |
| `CLAUDE.md` | 200줄 이하. 프로젝트 요약, 명령어, 이름 규칙, 절대 규칙(KST는 `kst.ts`로만, 예약은 slots와 함께 저장, 운영 DB·배포 직접 실행 금지), TDD와 완료 전 검사 |
| `CLAUDE.local.md` | 개인 메모, git 제외 |
| `.claude/rules/` | 해당 폴더 작업 때만 읽힘: worker, database, three-3d, frontend-components, testing |
| `.claude/settings.json` | 파일 수정 후 Oxfmt·Oxlint 자동 실행 훅. pnpm·로컬 D1·테스트 허용, 배포·원격 D1은 확인 후, `.dev.vars`·`.env` 읽기 금지 |
| `.claude/agents/` | booking-rules-reviewer(읽기 전용, 중복 예약·시간·상태 규칙 검사), mobile-perf-checker(폰 화면 3D 성능 측정) |
| `.claude/skills/` | `/new-component`, `/db-migration`, `/add-room`, `/verify-mobile`, `/deploy`(사람만 실행) |
| 플러그인 | 토스 `frontend-fundamentals`의 `/frontend-fundamentals:review`로 프론트 리뷰 |
| `.mcp.json` | Cloudflare, shadcn MCP 후보. 연결 전에 확인 |
| `docs/` | `prd.md`, `adr/`(결정 기록), `superpowers/`(설계·구현 계획) |

## 에러 처리


에러는 예상한 에러(이미 예약된 시간, 마감, 입력 오류)와 예상 못 한 에러(버그, 장애) 두 가지로 나눕니다. 예상한 에러는 코드로 구분해 손님이 이해할 수 있는 말로 보여 주고, 예상 못 한 에러는 "잠시 후 다시 시도해 주세요"와 문의 코드만 보여 줍니다. 규칙 파일은 `.claude/rules/error-handling.md`입니다.

*서버 응답*: 표준 형식(RFC 9457 Problem Details)에 `code`, `requestId`, `fields`를 더합니다. 프론트는 `code`만 보고 판단하고, 내부 정보(스택, SQL)는 보내지 않습니다. 에러 코드와 상태는 `shared/errors/error-codes.ts` 한 곳에서 정합니다.

| 상태 | 언제 | 예시 코드 |
| --- | --- | --- |
| 400 | 입력 형식 오류 | VALIDATION |
| 403 | 봇 검사 실패, 권한 없음 | BOT\_CHECK\_FAILED |
| 404 | 대상 없음 | NOT\_FOUND |
| 409 | 다른 요청과 충돌 | SLOT\_TAKEN, PENDING\_LIMIT |
| 422 | 형식은 맞지만 규칙 위반 | BOOKING\_CLOSED, INVALID\_STATE |
| 429 | 요청 과다 | RATE\_LIMITED |
| 500 | 예상 못 한 에러 전부 | INTERNAL |

- services는 `AppError(code)`만 던지고, 응답 변환은 `app.onError` 한 곳에서 합니다. 라우트마다 try/catch로 응답을 만들지 않습니다.
- Zod 검사 실패는 `VALIDATION` + `fields`로, DB UNIQUE 위반은 `SLOT_TAKEN`으로 바꿉니다.
- 로그는 4xx는 warn, 5xx만 error로 남기고, 전화번호는 가립니다. 메일 발송 실패는 예약을 실패시키지 않고 Cron이 다시 보냅니다.

*프론트 처리*: 기본은 중앙 처리, 화면별 대응이 필요한 곳만 직접 처리합니다.

| 상황 | 처리 위치 |
| --- | --- |
| 조회 첫 로딩 실패 | 컴포넌트 (그 자리 에러 화면 + 다시 시도) |
| 보여 주던 데이터 새로 고침 실패 | 중앙 (토스트만) |
| 페이지 전체가 의존하는 조회 | 라우트 에러 화면 |
| 저장·예약 요청 실패 | 중앙 (코드별 문구 토스트) |
| 화면별 대응이 필요한 코드 | 컴포넌트 (`meta.handledCodes`로 중앙 처리 제외) |
| 입력 오류 | 폼 입력칸 아래 |

- `Register`로 에러 타입을 `ApiError`로 등록하고, QueryCache·MutationCache의 `onError`에서 중앙 처리합니다.
- 4xx는 재시도하지 않고, 5xx·네트워크 오류는 조회만 2번까지 재시도합니다. 예약 요청은 자동 재시도 없이 고유 키로 중복을 막습니다.
- 문구는 `toMessage`가 코드별 한국어 표로 바꾸며, 코드를 추가하고 문구를 빠뜨리면 타입 에러가 납니다.
- 에러 경계는 앱 전체, 라우트별, 위젯별(3D 캔버스는 실패 시 2D 전환, 시간표 패널) 3겹입니다.
- 금지: 서버 메시지를 그대로 화면에 표시, `handledCodes`에 넣고 처리하지 않기, 빈 catch, 문자열 throw.

## 데이터 조회와 캐싱 (TanStack Query)


규칙 파일은 `.claude/rules/data-fetching.md`입니다.

*쿼리 키*: 문자열로 직접 쓰지 않고 기능별 `queryOptions` 팩토리(`features/<기능>/api/xxx-queries.ts`, 저장은 `xxx-mutations.ts`)로만 만듭니다. 팩토리 이름은 다른 객체처럼 camelCase(`slotQueries`)입니다. 키는 `도메인 → 업체 → 대상 → {조건}` 순서의 계층이고, 조건은 마지막에 객체 하나로 넣으며 이름은 API 파라미터와 같게 합니다. 컴포넌트에서 키 배열을 직접 쓰는 것은 Oxlint로 막습니다.

| 데이터 | staleTime | 새로 고침 |
| --- | --- | --- |
| 업체·방 정보, 사진 | 1시간 | 안 함 |
| 빈 시간표 (손님) | 30초 | 탭 복귀 시, 화면이 보일 때 1분마다 |
| 내 예약 상태 | 0 | 입금 대기 중일 때만 30초마다 |
| 사장님 시간표 | 15초 | 탭 복귀 시 |

- 전역 기본 staleTime은 30초, 백그라운드 탭에서는 주기 새로 고침을 멈추고, 캐시는 브라우저에 저장하지 않습니다.
- 날짜·방을 바꿀 때는 `keepPreviousData`로 이전 시간표를 유지하고, 방 상세는 목록 데이터를 `initialData`로 먼저 씁니다.
- 라우트 loader에서 `ensureQueryData`로 미리 받고, 3D에서 방에 마우스를 올리거나 날짜를 고를 때 다음 데이터를 미리 받습니다.
- 계산은 컴포넌트 밖에 둔 `select` 함수로 하고, 페이지 필수 데이터만 `useSuspenseQuery`를 씁니다.
- 손님 예약과 사장님 빠른 입력은 낙관적 업데이트 없이 성공 후 무효화합니다. 사장님 "입금 확인"만 낙관적 업데이트 후 실패 시 되돌립니다.
- 서버 데이터는 Query에만, 공유돼야 하는 선택(방, 날짜, 시간)은 URL 파라미터에, 잠깐 쓰는 화면 상태는 Zustand에 둡니다.

## 커밋 메시지

형식은 `<깃모지> <타입>(<범위>): <설명>`입니다. 깃모지는 한눈에 보기 좋고, 타입은 도구(변경 기록 생성, 검사)가 읽기 좋아서 둘 다 씁니다. 설명은 한국어, 범위는 생략할 수 있습니다. PR 제목도 같은 형식을 씁니다.

```text
✨ feat(booking): 예약 신청 API 추가
🐛 fix(3d): 인앱 브라우저에서 화면이 깨진 뒤 2D로 안 바뀌던 문제
📝 docs: ADR 18 추가
```

| 깃모지 | 타입 | 언제 |
| --- | --- | --- |
| ✨ | feat | 새 기능 |
| 🐛 | fix | 버그 수정 |
| ♻️ | refactor | 동작은 그대로, 구조 개선 |
| ⚡️ | perf | 성능 개선 (3D 예산, 번들 크기 등) |
| 💄 | ui | 화면 스타일, 디자인 토큰 |
| ✅ | test | 테스트 추가·수정 |
| 📝 | docs | 문서, ADR |
| 🗃️ | db | 스키마, 마이그레이션, 시드 데이터 |
| 🔧 | chore | 설정 파일, 스크립트 |
| ⬆️ | deps | 의존성 업데이트 |
| 👷 | ci | CI, 배포 파이프라인 |
| 🤖 | ai | `CLAUDE.md`, `.claude/` (규칙, 에이전트, 스킬, 훅) |
| 🔥 | remove | 코드·파일 삭제 |

범위 예: `worker`, `client`, `booking`, `inquiry`, `admin`, `3d`, `ui`, `db`.

- 커밋 하나에는 한 가지 변경만 담습니다.
- AI 에이전트가 만든 커밋에도 같은 규칙을 적용하고, 공동 작성자 표시(`Co-Authored-By`)를 남깁니다.
- M0에서 lefthook `commit-msg` 훅으로 형식을 검사합니다.

## 문서·이슈 작성 원칙

계획, 이슈, PR 설명, ADR은 **비개발자도 이해할 수 있게** 씁니다. 사장님이나 기획자가 읽어도 무엇을 왜 하는지 알 수 있어야 합니다.

- 맨 위에 **한눈에 보기**를 둡니다: 무엇을 만드나, 왜 필요한가, 끝나면 무엇이 달라지나, 어떻게 확인하나.
- 개발 용어는 쉬운 말로 먼저 쓰고, 필요하면 뒤에 붙입니다. 예: "같은 시간이 두 번 팔리지 않게 장부가 막음 (개발: `slots` UNIQUE)".
- 완료 기준은 **누가 봐도 확인할 수 있는 결과**와 **확인 방법**을 짝으로 씁니다.
- 흐름도는 흐름을 이해하는 데 도움이 될 때만 Mermaid로 그립니다. 꾸미기용 그림은 넣지 않습니다.
- 에픽 이슈 양식: 한눈에 보기 → (흐름도) → 범위(하는 것/안 하는 것) → 할 일 → 완료 기준 → 순서 → 걱정되는 점과 대응 → 참고 문서.
