<div align="center">

# isoroom · 아이소룸

**인스타그램으로 홍보하는 작은 음악 연습실을, 폰에서 방을 둘러보고 바로 예약하는 웹 서비스**

방 사진과 3D 배치로 공간을 보여 주고, 빈 시간을 골라 계좌이체로 예약합니다.<br/>
사장님은 폰 하나로 입금을 확인하고 예약판을 관리합니다.

[서비스 보기](https://isoroom.chanw9503.workers.dev) · [설계 결정 41개 (ADR)](docs/adr/README.md) · [PRD](docs/product/prd.md) · [AI로 개발하는 방식](docs/ai-workflow.md)

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Three.js](https://img.shields.io/badge/React_Three_Fiber-WebGL2-000000?logo=threedotjs&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-API-E36002?logo=hono&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers_·_D1_·_R2-F38020?logo=cloudflare&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-1,100+_tests-6E9F18?logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-iPhone_·_PC-2EAD33?logo=playwright&logoColor=white)

</div>

<p align="center">
  <img src="docs/readme/m-landing.webp" width="200" alt="랜딩 첫 화면: 커튼 사이로 빛이 들어오는 무대 연출" />
  <img src="docs/readme/m-rooms.webp" width="200" alt="방 목록: 방 사진과 빈 시간, 예약 버튼" />
  <img src="docs/readme/m-room-3d.webp" width="200" alt="방 보기: 손가락으로 돌려 보는 3D 배치" />
  <img src="docs/readme/m-admin-day.webp" width="200" alt="사장님 화면: 오늘 예약과 입금 대기 목록" />
</p>

## 한눈에 보기

| | |
| --- | --- |
| **문제** | 작은 대여 공간은 예약을 인스타그램 DM·전화·네이버 예약으로 흩어서 받습니다. 손님은 방 크기와 악기를 알기 어렵고, 사장님은 겹치는 예약과 입금 확인에 시간을 씁니다. |
| **해결** | 인스타그램 프로필 링크 하나로 방 사진·3D 배치·빈 시간을 보고, 로그인부터 예약 신청까지 폰에서 끝냅니다. 사장님은 방 × 시간 예약판에서 입금 확인과 빠른 입력을 합니다. |
| **기준** | 손님 대부분이 **인스타그램 앱 안 브라우저**로 들어오므로, 폰과 인앱 브라우저가 첫 번째 기준입니다. |
| **운영비** | 화면·API·DB·파일·정기 작업을 **Cloudflare Worker 하나**에 올려 무료 플랜 안에서 **월 0원**으로 운영합니다. |
| **기간·규모** | 1인 개발 (AI 에이전트와 함께) · PR 70개 넘게 · 설계 결정 기록(ADR) 41개 · 구현 계획 20개 |

## 화면

### 손님

| 랜딩 | 방 목록 | 방 사진 | 3D 배치 |
| :---: | :---: | :---: | :---: |
| <img src="docs/readme/m-landing-hall.webp" width="190" alt="랜딩: 아트홀 소개" /> | <img src="docs/readme/m-rooms.webp" width="190" alt="방 목록" /> | <img src="docs/readme/m-room-photo.webp" width="190" alt="방 사진과 빈 시간" /> | <img src="docs/readme/m-room-3d.webp" width="190" alt="3D 배치 보기" /> |
| 불이 켜지는 무대 연출로 공간의 분위기를 먼저 보여 줍니다 | 사진, 가격, 오늘 빈 시간을 카드 하나에 | 사진 먼저, "3D"를 누르면 배치를 봅니다 | 한 손가락으로 돌리고, 위아래는 페이지 스크롤 |

| 이메일 코드 로그인 | 내 예약 |
| :---: | :---: |
| <img src="docs/readme/m-login-code.webp" width="190" alt="메일로 받은 6자리 코드 입력" /> | <img src="docs/readme/m-my.webp" width="190" alt="다가오는 예약과 지난 예약" /> |
| 비밀번호 없이 메일로 받은 6자리 코드 | 입금 대기·확정·취소 상태를 한곳에서 |

### PC

| 랜딩 | 방 목록 |
| :---: | :---: |
| <img src="docs/readme/pc-landing.webp" alt="PC 랜딩" /> | <img src="docs/readme/pc-rooms.webp" alt="PC 방 목록" /> |
| **방 보기 (3D + 시간 고르기)** | **사장님 주간 예약판** |
| <img src="docs/readme/pc-room-3d.webp" alt="PC 방 보기" /> | <img src="docs/readme/pc-admin-week.webp" alt="PC 사장님 주간 예약판" /> |

> 화면의 방 사진은 Unsplash 예시 사진입니다 ([출처](docs/design/room-photo-credits.md)).

## 시스템 구조

![isoroom 시스템 구조: 손님과 사장님이 각자의 Worker로 들어오고, 두 Worker가 D1·R2를 같이 씁니다. 번호는 1 들어오기, 2 이메일 코드 로그인, 3 예약 저장, 4 사장님 입금 확인, 5 5분마다 만료, 6 자동 배포 순서입니다](docs/readme/architecture.webp)

- **Worker 하나에 다 올립니다.** React 화면(SPA)과 Hono API, 5분마다 도는 정기 작업이 같은 Worker에 있고 한 번에 배포됩니다 ([ADR 1](docs/adr/0001-cloudflare-workers.md)).
- **서버는 3층입니다.** routes(요청 받기, 입력 검사) → services(예약 규칙은 여기에만) → repositories(D1 읽기·쓰기).
- **사장님 화면은 같은 코드를 따로 배포합니다.** 사장님 Worker 전체를 Cloudflare Access로 잠그고, 관리자 API는 그 Worker에서만 열립니다 ([ADR 31](docs/adr/0031-separate-admin-worker.md)).
- 화면과 서버가 같은 Zod 스키마와 에러 코드를 씁니다(`src/shared`). API 타입은 Hono RPC로 화면까지 이어집니다.

> 그림은 Cloudcraft 스타일을 참고해 [docs/readme/architecture.html](docs/readme/architecture.html)에서 SVG로 직접 그렸습니다. 로고는 [Simple Icons](https://simpleicons.org/)를 썼습니다.

## 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| 화면 | React 19, Vite, TanStack Router · Query, Zustand, react-hook-form + Zod, Tailwind CSS v4, shadcn/ui (Base UI) |
| 3D | React Three Fiber 9.8, drei 10.7, three r187 (WebGL2) |
| 서버 | Cloudflare Workers, Hono (+ RPC 클라이언트), Better Auth (이메일 코드 로그인) |
| 데이터 | D1 (SQLite) + Drizzle ORM, R2 (방 사진), Cron Triggers |
| 외부 서비스 | Resend (메일), Turnstile (봇 검사), Cloudflare Access (사장님 인증) |
| 품질 | TypeScript strict, Oxlint + Oxfmt, Vitest (Workers 환경), Playwright (iPhone · PC), lefthook, GitHub Actions |
| AI 개발 | Claude Code: 규칙 파일, 리뷰 에이전트 4종, PR 전 점검 훅 |

## 풀어 낸 문제와 결정

모든 결정은 "맥락 · 결정 · 검토한 대안 · 얻는 것과 감수하는 것"으로 [ADR](docs/adr/README.md)에 남겼습니다. 그중 몇 가지입니다.

### 1. 같은 시간이 두 번 팔리지 않게 하기

D1에는 행 잠금이 없고, 두 손님이 같은 시간을 동시에 누를 수 있습니다. "저장 전에 비어 있는지 검사"는 동시 요청에 뚫립니다.

- 예약 1시간마다 `slots` 한 줄을 만들고 `UNIQUE(room_id, date, hour)`를 겁니다. 예약 1건과 시간 칸 N개를 **batch 한 번**에 저장하고, 위반은 `SLOT_TAKEN`으로 바꿉니다 ([ADR 4](docs/adr/0004-slots-unique.md)).
- 상태 변경(입금 확인, 만료, 취소)은 `UPDATE … WHERE id = ? AND status = <예상 상태>` 한 문장으로 하고, 바뀐 줄이 0이면 거절합니다. 기한이 지난 예약을 사장님이 늦게 확인해도 새 손님의 시간과 겹치지 않습니다.
- 이 규칙들은 실제 D1에서 도는 통합 테스트로 확인합니다.

### 2. 무료 플랜 CPU 10ms 안에서 로그인 만들기

비밀번호는 일부러 느린 해시로 저장해야 해서 요청당 CPU 10ms에 안전하게 넣기 어렵습니다. 메일 속 링크(매직 링크)는 인스타그램 인앱 브라우저에서 다른 앱으로 열려 로그인 쿠키가 갈라집니다.

- **이메일 6자리 코드**로 정했습니다. 손님이 메일을 보고 같은 화면에 코드를 적으면 됩니다. 코드는 5분, 한 번, 3번 틀리면 폐기, 이메일·IP별 횟수 제한 ([ADR 38](docs/adr/0038-login-before-booking.md)).
- Supabase·Clerk 같은 관리형 서비스, PocketBase, Auth.js 등을 비교한 뒤 Better Auth + D1을 골랐습니다.

### 3. 도메인 없이 사장님 화면만 잠그기

`workers.dev` 주소는 Worker 전체만 Cloudflare Access로 잠글 수 있고, `/admin` 경로만 잠그려면 도메인이 필요합니다.

- 같은 코드를 **Worker 두 개**(손님용, 사장님용)로 배포하고 사장님 Worker 전체를 잠갔습니다. 관리자 API는 `ADMIN_ENABLED` 값이 있는 Worker에서만 열려, 설정 실수로 손님 주소에 관리자 API가 열릴 일이 줄었습니다 ([ADR 31](docs/adr/0031-separate-admin-worker.md)).

### 4. 폰과 인앱 브라우저에서 버티는 3D

- 3D 아티스트 없이, 방 크기·문·창·가구를 JSON에 적으면 **코드가 방을 그립니다.** 피아노·보면대·연주하는 사람까지 코드로 그려 모델 파일이 없습니다 ([ADR 15](docs/adr/0015-procedural-3d.md), [ADR 29](docs/adr/0029-procedural-furniture-and-people.md)).
- 첫 화면 묶음에는 3D 코드가 없습니다. CI가 빌드 결과를 검사해 들어가면 막습니다 (`pnpm check:bundle`).
- 캔버스는 앱 전체에 하나, 바뀔 때만 그립니다. 기기 등급을 먼저 정해 화질을 고르고, 실행 중에는 낮추기만 합니다 ([ADR 36](docs/adr/0036-mobile-3d-touch-and-quality.md)).
- 화면이 깨지면(context loss) 사진으로 바꾸고, 3D가 실패해도 **예약은 끝까지** 됩니다. 성능 예산(그리기 호출, 삼각형, 프레임 시간)은 [3D 문서](docs/architecture/3d.md)에 있습니다.

### 5. SPA인데 검색과 링크 미리보기에 보이게 하기

네이버 검색 로봇과 카카오톡·인스타그램 미리보기 로봇은 JS를 거의 돌리지 않습니다. 전면 SSR 이전은 1~2주가 걸리고 위험이 큽니다.

- Worker가 빌드된 HTML을 `HTMLRewriter`로 받아 **주소마다 제목·설명·OG·구조화 데이터를 끼워 넣습니다.** 예약 단계와 사장님 화면은 `noindex`, `robots.txt`·`sitemap.xml`은 Worker가 만듭니다 ([ADR 41](docs/adr/0041-seo-head-from-worker.md)).

### 6. 시간대 버그를 구조로 막기

- 예약 칸은 한국 시간 문자열(`YYYY-MM-DD`)과 정수 시(hour), 기한·만든 시각은 UTC 밀리초 두 형식만 씁니다. 둘 다 `src/shared/time/kst.ts`에서만 만들고, `new Date()`는 그 파일 밖에서 쓰지 못하게 **직접 만든 Oxlint 규칙**이 막습니다 ([ADR 8](docs/adr/0008-kst-strings.md), `tools/oxlint-plugin-isoroom`).

## AI와 함께 개발한 방식

코드와 문서 대부분은 AI 에이전트(Claude Code)가 쓰고, 사람은 **방향을 정하고, 갈림길에서 고르고, 실제 기기에서 검증**했습니다. AI를 믿기보다 AI가 틀릴 수 있다는 전제로 장치를 만들었습니다.

- **규칙:** `CLAUDE.md`의 절대 규칙 9개와 폴더별 규칙 파일(`.claude/rules/`).
- **PR 전 점검:** 모든 PR이 디자인·접근성 리뷰 → 코드 리뷰 → 반영 → 정리 → 검사를 거칩니다. 기록이 없으면 **훅이 PR 생성을 막습니다** (`.claude/hooks/pre-pr-gate.mjs`).
- **전문 리뷰 에이전트:** 디자인·접근성, 프론트엔드 코드, 예약 규칙, 모바일 3D 성능. 모두 읽기 전용입니다.
- **사람만 하는 일:** main 푸시, PR 병합, 배포, 운영 DB, 비밀값 ([ADR 19](docs/adr/0019-human-merges-and-deploys.md)). 권한 설정이 실제로 막습니다.
- **틀린 것 기록:** AI 제안이 틀렸던 사례와 누가 어떻게 잡았는지를 [ai-mistakes.md](docs/ai-mistakes.md)에 남겼습니다. 예를 들어 "입금 확인을 화면에 먼저 반영(낙관적 업데이트)"하자는 제안은 예약 규칙 리뷰 에이전트가 "실패를 보기 전에 앱을 닫으면 입금한 손님이 시간을 잃는다"고 지적해 버렸습니다.

## 테스트와 품질

- **테스트 먼저:** 테스트 목록을 쓰고 빨강 → 초록 → 정리 순서로 진행합니다. 테스트 이름은 한국어 문장입니다 ([TDD 전략](docs/engineering/tdd-strategy.md)).
- **통합 테스트 중심:** Vitest를 실제 Workers 런타임(`@cloudflare/vitest-plugin`)과 D1 위에서 돌립니다. services·shared 커버리지 90% 기준.
- **사용자 흐름:** Playwright로 iPhone(WebKit)과 PC에서 예약·문의·로그인·사장님 화면을 돌립니다.
- **CI:** 형식 → 린트 → 린트 규칙 예제 → 타입 → 테스트·커버리지 → 빌드 → 첫 화면 묶음 검사, 그리고 e2e. 둘 다 통과해야 main에 병합할 수 있습니다.

## 폴더 구조

```text
src/
├─ shared/   화면·서버 공통: Zod 스키마, 상수, 에러 코드, 한국 시간(kst.ts), SEO 값
├─ worker/   서버: routes → services(예약 규칙) → repositories(DB), 인증, 메일, Cron
└─ client/   화면: routes(페이지 조립) → features(기능별) → api · shared · three(3D)
tests/       worker(통합 테스트), e2e(Playwright)
docs/        PRD, 아키텍처, ADR, 구현 계획, AI 작업 기록
seed/        방·요금·층 배치·가구 데이터 (3D와 목록의 원본)
.claude/     AI 에이전트 규칙, 리뷰 에이전트, 훅, 스킬
```

## 로컬에서 실행

Node 26과 pnpm이 필요합니다 (버전은 `.nvmrc`와 `packageManager`에 고정).

```bash
pnpm install
cp .dev.vars.example .dev.vars        # 로컬용 테스트 값만 들어 있습니다
pnpm db:migrate:local && pnpm db:seed:local
pnpm dev                              # http://localhost:5173
```

- 로그인 코드 메일은 실제로 보내지 않고 `http://localhost:5173/api/dev/mails`에 쌓입니다.
- 사장님 화면은 로컬에서 `http://localhost:5173/admin`으로 바로 열립니다.

```bash
pnpm lint && pnpm typecheck && pnpm test   # 린트, 타입, 테스트
pnpm test:e2e                               # Playwright (iPhone · PC)
```

## 문서

| 문서 | 내용 |
| --- | --- |
| [PRD](docs/product/prd.md) · [로드맵](docs/product/roadmap.md) | 무엇을 왜 만드는지, 단계별 범위 |
| [아키텍처](docs/architecture/overview.md) · [데이터 모델](docs/architecture/data-model.md) · [3D](docs/architecture/3d.md) | 구조, 표, 3D 성능 예산 |
| [ADR 목록](docs/adr/README.md) | 설계 결정 41개와 이유 |
| [구현 계획](docs/superpowers/plans/) | 단계별 계획과 테스트 목록 |
| [AI로 개발하는 방식](docs/ai-workflow.md) · [AI가 틀린 것](docs/ai-mistakes.md) | 사람과 AI의 역할, 바로잡은 기록 |
