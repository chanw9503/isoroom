# 아키텍처 개요

프로젝트 하나, Cloudflare Worker 하나에 화면(client)·서버(worker)·공통(shared) 세 덩어리를 두고, 서버는 라우트 → 서비스 → 저장소 3층으로 나눈다. 예약 규칙은 서비스에만 있고, 알림은 채널을 갈아 끼울 수 있게 분리한다.

```mermaid
flowchart LR
  guest[손님 폰·PC] --> worker
  owner[사장님] -->|Cloudflare Access| admin[사장님 Worker<br/>isoroom-admin, 같은 코드]
  admin --> d1
  subgraph worker[Cloudflare Worker 하나]
    spa[정적 화면 SPA]
    api[Hono API<br/>routes → services → repositories]
    cron[Cron 5분]
  end
  api --> d1[(D1 예약 데이터)]
  api --> r2[(R2 사진·모델)]
  api --> mail[Resend 메일]
  cron --> d1
```

## 기술 스택과 비용

화면, API, DB, 파일, 정기 작업을 모두 Cloudflare Worker 하나에 올려 한 번에 배포하고, POC와 첫 스튜디오 운영은 무료 한도 안에서 0원으로 간다.

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| 언어 | TypeScript (화면·서버 공통) | 타입과 검증 규칙 공유 |
| 화면 | React + Vite (SPA) | Cloudflare 공식 템플릿(React + Hono + Vite 플러그인) |
| 3D | React Three Fiber + drei | glTF 불러오기, 만질 때만 그리기, 그림자 한 번 굽기 |
| 스타일·반응형 | Tailwind CSS | 폰 기준 반응형 배치 |
| 화면 이동 | TanStack Router (SPA) | 방·날짜·시간을 주소에 타입 안전하게 담음. 나중에 TanStack Start(SSR)로 옮기기 쉬움 |
| 서버 데이터 / 화면 상태 | TanStack Query / URL·Zustand | 예약 현황 캐시 / 선택한 방·날짜·시간은 URL, 시트 열림 같은 잠깐 상태는 Zustand |
| 입력 검증 | Zod + react-hook-form | 화면과 API가 같은 규칙 사용 |
| API | Hono (+ RPC 클라이언트) | 가볍고 Workers에 맞음 |
| DB | D1 (SQLite) + Drizzle ORM | 마이그레이션 관리, 위치 힌트 apac |
| 파일 | R2 | 방 사진·영상, 텍스처, glTF |
| 정기 작업 | Cron Triggers (5분마다) | 미입금 만료 |
| 알림 | POC: Resend 메일 (무료, 하루 100통) / v1: 솔라피 문자 추가 | notifier로 채널 교체. 문자는 SMS 18원·LMS 45원, 발신번호 등록 필요 |
| 봇 차단 | Turnstile | 신청·문의 폼 |
| 사장님 인증 | POC·v1: Cloudflare Access / 플랫폼: Better Auth | 무료 플랜 CPU 10ms 제한 때문에 비밀번호 해시를 피함 |
| 테스트 | Vitest (Workers 환경) + Playwright | 중복 예약 차단·만료는 자동 테스트 필수 |
| 로그·백업 | Workers Logs / D1 Time Travel | 무료 3일 보관 / 무료 7일 되돌리기 |
| 도메인 | 국내 업체에서 .kr 구매, 네임서버만 Cloudflare | Cloudflare 등록 대행에서 .kr 미확인 |

**비용**

| 단계 | Cloudflare | 그 외 |
| --- | --- | --- |
| POC | 0원 | 메일 무료(Resend), 도메인 연 1\~2만원 (메일 인증에 필요) |
| v1 첫 스튜디오 운영 | 0원 (무료 한도 안) | 문자 건당 18\~45원, 도메인 연 1\~2만원 |
| 플랫폼 | 월 5달러 | 문자·알림톡 |

**알아둘 제약**

- D1 데이터는 한국 서버라고 보장할 수 없다(아시아태평양 권역 힌트만 가능). 개인정보처리방침에 국외 이전을 적는다.
- `/api/*` 요청이 화면 HTML로 새지 않게 `run_worker_first = ["/api/*"]`를 설정한다.
- Cloudflare 무료 플랜 약관은 영상 같은 대용량 파일 전송을 지원하지 않는다고 밝힌다. 방 영상은 짧고 작게 제한하거나 인스타·유튜브 링크로 건다 (미결).

## 서버 3층


| 층 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| routes (Hono) | 주소·요청 받기, Zod 입력 검사, 사장님 인증 확인, 응답 모양 | 예약 규칙 판단 |
| services | 예약 규칙 전부: 빈 시간 계산, 신청·확정·만료·취소, 상태 전환 검사, 알림 요청 | SQL 직접 작성, HTTP 다루기 |
| repositories | D1 읽기·쓰기 (Drizzle), 예약 + 칸을 한 묶음(batch)으로 저장 | 규칙 판단 |

알림은 `notifier` 하나를 거친다. POC는 메일 채널(Resend)만 끼우고, v1에서 문자·알림톡 채널을 추가한다. 문구 템플릿은 채널과 상관없이 한 곳에 둔다. 알림이 실패해도 예약은 성공하고, 실패는 messages 테이블에 남긴다.

## 폴더 구조


```text
isoroom/
├─ CLAUDE.md                   # AI 에이전트 공통 규칙 (200줄 이하)
├─ CLAUDE.local.md             # 개인 메모 (git 제외)
├─ .claude/
│  ├─ settings.json            # 권한, Oxfmt·Oxlint 자동 실행 훅
│  ├─ rules/                   # worker, database, frontend-components, data-fetching,
│  │                           # error-handling, three-3d, testing (폴더별로만 읽힘)
│  ├─ agents/                  # booking-rules-reviewer, mobile-perf-checker
│  └─ skills/                  # new-component, db-migration, add-room, verify-mobile, deploy
├─ .mcp.json
├─ docs/                       # product/, architecture/, adr/, superpowers/ (아래 문서 구성)
├─ wrangler.jsonc              # Worker 설정: D1·R2, Cron, run_worker_first
├─ vite.config.ts · drizzle.config.ts · .oxlintrc.json · .oxfmtrc.json · lefthook.yml
├─ migrations/                 # drizzle-kit이 만드는 SQL
├─ seed/
│  └─ lien-musicstudio.json    # 방·요금·층 배치(벽·문·창)·가구 → 3D와 2D 평면도의 원본
├─ public/                     # 글꼴, WebP 텍스처, images/ (사진), decoders/ (meshopt, 직접 호스팅)
├─ src/
│  ├─ shared/                  # 화면·서버 공통 (런타임 의존 없음)
│  │  ├─ schemas/              # booking.ts, inquiry.ts, room.ts (Zod)
│  │  ├─ constants/            # booking-status.ts, policy-defaults.ts
│  │  ├─ errors/error-codes.ts # 에러 코드 ↔ HTTP 상태 (한 곳에서만 정의)
│  │  └─ time/kst.ts           # 한국 시간 계산 (new Date()는 여기서만)
│  ├─ worker/                  # 서버
│  │  ├─ index.ts              # fetch + scheduled(Cron) 진입점
│  │  ├─ app.ts                # Hono 앱, 라우트 묶기, AppType 내보내기
│  │  ├─ routes/               # public-rooms, public-bookings, public-inquiries,
│  │  │                        # admin-bookings, admin-inquiries, telemetry (3D 성능 수집)
│  │  ├─ services/             # 예약 규칙은 여기에만: availability, booking, inquiry
│  │  ├─ repositories/         # DB 접근, UNIQUE 위반 → SLOT_TAKEN 변환
│  │  ├─ db/                   # schema.ts, client.ts
│  │  ├─ errors/               # app-error.ts, problem-details.ts, on-error.ts
│  │  ├─ notify/               # notifier.ts, email-channel.ts, templates/
│  │  ├─ middleware/           # admin-auth, turnstile, request-id
│  │  └─ jobs/                 # expire-pending-bookings.ts, retry-failed-messages.ts
│  └─ client/                  # 화면 (React SPA)
│     ├─ main.tsx · app.tsx · router.tsx   # 라우트 = URL이 방·날짜·시간을 가짐
│     ├─ routes/               # 페이지: 미리 불러오기와 기능 조립 (guest-layout은 3D를 lazy로)
│     ├─ api/                  # api-client.ts (hc + ApiError), query-client.ts (중앙 에러·재시도),
│     │                        # error-messages.ts, queries/ (여러 기능이 같이 쓰는 쿼리: 빈 시간 등)
│     ├─ shared/               # 화면 공용 (기능을 모름, ADR 0034)
│     │  ├─ ui/                # shadcn 원본 (기본 부품)
│     │  ├─ components/        # 공용 조합: status-badge, date-calendar, site-header …
│     │  ├─ hooks/             # use-is-desktop, use-clock, use-copy
│     │  ├─ lib/               # React 없는 순수 함수: cn.ts, kst-format.ts, money.ts
│     │  └─ icons/             # 직접 그린 SVG 아이콘 (하나에 파일 하나)
│     ├─ stores/               # ui-store.ts (시트 열림, 마우스 올린 방 등 잠깐 상태)
│     ├─ features/             # 기능별: components/ hooks/ api/ utils/ constants.ts
│     │  ├─ floor-view/        # floor-view.tsx → -desktop / -mobile, floor-plan-svg.tsx (2D 첫 화면)
│     │  ├─ room-view/         # room-view.tsx → -desktop(3단) / -mobile(탭+시트), gallery.tsx
│     │  ├─ booking/           # booking-form, day-timetable, date-picker(-desktop/-mobile),
│     │  │                     # deposit-guide, booking-lookup, api/(slot-queries, booking-mutations)
│     │  ├─ inquiry/           # 아트홀 문의
│     │  └─ admin/             # admin-shell·timetable (-desktop/-mobile), quick-booking-dialog (3D 없음)
│     ├─ three/                # 3D (따로 불러옴, admin에서 import 금지)
│     │  ├─ canvas/            # app-canvas.tsx (앱에 하나), scene-slot.tsx, quality-tier.ts,
│     │  │                     # context-loss.ts, frame-sampler.ts
│     │  ├─ scene/             # venue-scene.tsx, room-builder.tsx (JSON → 방), room-status-inlay.tsx
│     │  ├─ furniture/         # 피아노·의자 등 (반복은 인스턴싱)
│     │  ├─ figures/           # player-figure.tsx (연주하는 사람, 자세 2~3개)
│     │  ├─ controls/          # camera-rig.tsx, tap-guard.ts (8px 넘으면 드래그)
│     │  ├─ materials.ts       # 공용 재질
│     │  └─ budgets.ts         # 성능 예산 상수
│     └─ styles/               # tokens.css (색·상태 색·글꼴)
└─ tests/
   ├─ worker/                  # 중복 예약·만료·상태 전환·에러 코드 (Vitest, Workers 환경)
   └─ e2e/                     # 예약 한 바퀴: mobile(iPhone·Galaxy+터치) / desktop (Playwright)
```

화면은 기능(features) 단위로 나누고, 여러 기능이 쓰는 3D 부품은 `three/`에 모은다. 어드민은 `three/`를 가져오지 않아 가볍게 열린다(주소별 코드 분할).

## 이름 규칙


| 대상 | 규칙 | 예 |
| --- | --- | --- |
| 폴더·파일 | kebab-case | `booking-service.ts`, `room-view/`, `booking-panel.tsx` |
| 변수·함수·객체 필드·타입의 속성 | camelCase | `roomId`, `depositName`, `expiresAt`, `createBooking()` |
| 타입·인터페이스·React 컴포넌트 이름 | PascalCase | `type Booking`, `BookingPanel` |
| API JSON (요청·응답) | camelCase | `{ "roomId": "p1", "startHour": 14 }` |
| API 주소 | kebab-case, 복수형 | `/api/rooms/:roomId/availability`, `/api/admin/bookings/:id/confirm` |
| DB 테이블·칼럼 | snake\_case (코드에서는 camelCase로만 보임) | Drizzle `casing: "snake_case"`로 자동 변환 |
| 환경 변수·바인딩 | UPPER\_SNAKE\_CASE | `DB`, `MEDIA_BUCKET`, `RESEND_API_KEY` |

코드를 쓰는 사람은 서버·화면 어디서나 camelCase만 본다. DB 칼럼만 SQL 관례인 snake\_case로 두되, 변환은 Drizzle이 맡는다.

## 환경


| 환경 | 주소 | DB | 알림 |
| --- | --- | --- | --- |
| local | `wrangler dev` (localhost) | 로컬 D1 | 발송 대신 콘솔 출력 |
| preview | `*.workers.dev` | preview D1 | 테스트 주소로만 발송 |
| production | 구매한 도메인 | production D1 | 실제 발송 |

사장님 화면은 같은 코드를 `isoroom-admin`이라는 Worker로 한 번 더 배포해 연다 (ADR 31). Cloudflare Access가 그 Worker 전체를 잠그고, Worker도 Access가 넘겨 준 신원(또는 인증 토큰)을 한 번 더 검사한다. 손님 Worker는 `ADMIN_ENABLED`가 없어 `/api/admin/*`을 항상 거절한다. 만료 처리(Cron)는 손님 Worker만 돌린다.

## 화면 방식과 검색 노출


화면은 SSR 프레임워크(TanStack Start 등) 대신 SPA로 만든다. 3D와 예약 패널은 서버 렌더링 이득이 거의 없고, 정적 HTML은 무료지만 서버 렌더링은 무료 플랜의 요청당 CPU 10ms를 쓴다.

| 페이지 | 검색 노출 | 만드는 방식 | 단계 |
| --- | --- | --- | --- |
| 3D 예약 화면, 예약 확인, 어드민 | 필요 없음 (robots.txt로 막음) | SPA | POC |
| 스튜디오 소개 `/s/lien-musicstudio` | 필요 | Hono가 서버에서 완성된 HTML로 (사진·가격·주소·구조화 데이터, sitemap.xml) | 플랫폼 |
| 방 소개 `/s/lien-musicstudio/rooms/piano-1` | 필요 | 위와 같음, "3D로 보고 예약하기" 버튼으로 SPA 연결 | 플랫폼 |

POC에서는 주소를 `#` 없이 깔끔하게(`/s/lien-musicstudio/rooms/piano-1?date=2026-12-06&hour=14`) 만들고, Worker가 주소별로 `og:title`·`og:image`를 끼워 넣어 인스타·카톡 링크 미리보기가 뜨게 한다. 서버 HTML로도 부족해지면 TanStack Start로 옮긴다. 초기 동네 검색은 사장님이 네이버 플레이스에 예약 링크를 거는 것으로 대신한다.

## 모바일과 PC 구조


판단 기준을 셋으로 나눕니다. 화면 폭(`lg` 1024px 하나)은 레이아웃 구조를, 입력 방식(`hover`, `pointer` 미디어쿼리)은 마우스 효과와 3D 조작을, 기기 성능(3D 화질 단계)은 해상도와 애니메이션을 정합니다. User-Agent로 기기를 맞히지 않습니다.

데이터, 로직 훅, 작은 부품, 3D 장면은 공유하고, 구조가 다른 "틀" 컴포넌트만 `-desktop` / `-mobile`로 나눕니다. 틀 파일에는 배치만 있고 로직과 API 호출은 넣지 않습니다. 보이는 쪽만 그리고, 3D 캔버스는 각 틀이 둔 `SceneSlot` 자리를 따라 움직일 뿐 다시 만들어지지 않습니다.

| 화면 | PC | 모바일 | 방식 |
| --- | --- | --- | --- |
| 층 보기 | 3D + 오른쪽 방 목록 패널 | 3D 전체 + 아래 시트 | 파일 나눔 |
| 방 보기 | 갤러리, 3D, 예약 3단 | 3D/사진 탭 + 예약 바텀시트 | 파일 나눔 |
| 날짜 선택 | 달력 팝오버 | 가로 날짜 줄 | 부품만 나눔 |
| 관리자 시간표 | 주간 표 | 날짜별 목록 | 파일 나눔 |
| 관리자 전체 틀 | 왼쪽 메뉴 | 아래 탭 메뉴 | 파일 나눔 |
| 예약·문의 폼, 시간 칸, 갤러리, 입금 안내 |  |  | CSS (`lg:`) |
| 관리자 빠른 입력 | 다이얼로그 | 아래에서 올라오는 창 | 공용 `ResponsiveDialog` |

3D 조작은 마우스면 드래그 회전과 마우스 올리기 하이라이트(올릴 때 미리 불러오기), 터치면 한 손가락은 페이지 스크롤, 두 손가락은 회전, 탭은 선택(화면에 보일 때 미리 불러오기)입니다. Playwright는 모바일과 PC 두 환경에서 예약 한 바퀴를 모두 통과해야 합니다.

## 더 보기

- 데이터 구조와 예약 상태: [data-model.md](data-model.md)
- 3D: [3d.md](3d.md)
- 개발 규칙: [conventions.md](conventions.md)
