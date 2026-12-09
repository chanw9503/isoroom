# 다음 세션 인수인계

새 세션은 이 문서를 먼저 읽고, 그다음 [CLAUDE.md](../CLAUDE.md)의 "먼저 읽을 것"을 따른다. 세션이 끝날 때마다 이 문서를 새 상태로 고쳐 쓴다 (기록은 git에 남는다).

- 마지막 갱신: 2026-12-09, 랜딩을 첫 주소로 옮기는 PR(`feat/landing-home`)을 올린 뒤 (병합 전)
- main: `1eb4c5b` (PR #84 병합) 이후 병합분은 git log 참고

## 랜딩이 첫 주소 (ADR 40, PR 올림)

- **주소:** `/`는 홍보용 랜딩, 사진 목록·배치 예약 목록은 `/rooms`. 옛 링크 `/?date=…&hour=…&room=…&view=…`는 같은 조건으로 `/rooms`, `/landing`은 `/`로 넘어간다(뒤로 가기에 안 남음).
- **링크:** "층 지도로 가기"·"빈 시간 보기" 등은 `/rooms`, 머리말 로고와 정책 페이지 뒤로 가기는 `/`(랜딩).
- **묶음:** 랜딩을 첫 묶음에 넣고 예약 목록을 따로 받는다. 랜딩 글꼴 CSS가 모든 페이지의 첫 CSS에 들어간다(gzip 약 +27kB). 수치는 PR에.
- **연출:** 여는 장면을 빛줄기 → 옆으로 퍼짐 → 흐린 가장자리로 벽이 열림 → 글자 차례로(약 2.2초). 2560 같은 아주 넓은 PC에서 방 고르기 구역은 카드 4장 폭으로 가운데.
- **사람이 할 일:** 인스타그램 프로필 링크를 첫 주소로 두기, 인앱 브라우저에서 여는 연출 한 번 보기.

## 손님 로그인 (ADR 38, 진행 중)

- **결정 (사장님, 2026-12-08):** 예약·아트홀 문의 전에 로그인 필수. 이메일 6자리 코드(5분, 한 번, 3번 틀리면 버림), 비밀번호 없음, 세션 7일 자동 연장. Better Auth 1.7.30 + D1, Workers 무료 플랜. 구경(층 지도·방·빈 시간)은 로그인 없이.
- **PR 4개 (쌓아 올림, 같이 병합):** #105 메일(Resend·로컬 메일함) → #106 서버 로그인(표 4개 + `customer_id`, 마이그레이션 0003) → #107 로그인 화면 → #108 내 예약(계정)·회원 탈퇴·이용약관. 병합 순서대로 기준 브랜치를 main으로 바꾼다.
- **사람이 먼저 할 일:** 도메인 사기, Resend 가입·도메인 인증(SPF·DKIM), 비밀값 `RESEND_API_KEY`·`BETTER_AUTH_SECRET`·`MAIL_FROM` 등록(운영·미리보기), 운영 DB에 0003을 #106 병합 **전에** 적용. 배포 뒤 일주일 동안 Cloudflare "Exceeded CPU Time Limits"를 본다(계속 나오면 유료 플랜 월 5달러).
- **사람이 확인할 것:** 인스타그램 앱 안 브라우저에서 메일 앱에 다녀온 뒤 코드 단계로 돌아오는지, 코드 자동 채우기. e2e는 이 작업 환경에서 Turnstile 검증 서버가 막혀 못 돌렸다(CI에서 확인).
- **법 문구:** 이용약관(`/policy/terms`)과 처리방침의 회원 항목은 초안. 오픈 전에 전문가 확인.
- **미룬 것:** 오래된 `rate_limits`·`verifications`·`sessions` 줄을 Cron으로 지우기, 탈퇴와 신청이 겹칠 때 FK로 INTERNAL, `/me/bookings` 페이지 나누기, 로그인 게이트의 제목 포커스를 각 폼 ref로, 로그인 화면 코드 나누기(lazy), 사장님 화면 역할 나누기(사장님/직원, 직원이 생기면).

## 한눈에 보기 (M4까지)

- **지금:** M4 사장님 화면의 코드 작업은 끝났다. 첫 계획 [m4-owner-admin](superpowers/plans/2026-12-07-m4-owner-admin.md)(#67·#68·#70·#66)에 이어, 두 번째 계획 [m4-owner-board](superpowers/plans/2026-12-07-m4-owner-board.md)(ADR 33)의 PR 4개도 main에 있다. 작업 이슈 #72~#75 닫힘. DB 변경 없음.
- **예약판으로 되는 것 (ADR 33):**
  - 하루 보기: 방 × 시간 판. 예약 막대(확정·입금 대기 색 구분, 남은 시간 표시), 위쪽 요약(오늘 예약 수, 가장 급한 입금 대기).
  - 주 보기: "하루 / 주" 전환(주소 `view=week`). 날짜를 누르면 그 날 하루 보기.
  - 빠른 입력: 빈 칸을 누르거나 끌어서 시간을 고르고 저장. 저장 뒤 "되돌리기".
  - 빠른 입력을 "입금 기다림"으로 저장 (#84). 이름·연락처 필수(사장님 결정). 기한과 입금자명은 서버가 손님 신청과 같게 정한다. 같은 번호의 입금 대기가 있으면 `PENDING_LIMIT`, 시작 30분 전이 지났으면 `BOOKING_CLOSED`를 창 안에 안내.
- **남은 시간 표시는 한 곳에서:** `pending.ts`(`deadlineLeft`, `leftTone`)와 `kst-format.ts`(`deadlineLabel`, `leftLabel`). 예약판·급한 카드·목록이 같이 쓴다.
- **PR 전 점검 (사용자 요청):** 매 PR마다 `design-reviewer` → `frontend-reviewer` → (서버가 바뀌면) `booking-rules-reviewer` → 반영 → `/simplify` → `pre-pr.mjs check`. 리뷰에서 받아들인 것과 거절한 것은 PR의 AI 활용 칸에 적었다.
- **다음:** 사람이 사장님 Worker와 Access 설정(아직이면) → 폰으로 입금 확인·빠른 입력(확정·입금 대기)·아트홀 승인 한 번씩 (M4 완료 기준) → 에픽 #5 닫기 → M5 메일.
- **확인:** 로컬은 `pnpm dev` 뒤 `http://localhost:5173/admin` (`.dev.vars`의 `ADMIN_AUTH_BYPASS=local`). 운영은 사장님 Worker 주소에서 이메일 코드로 로그인한 뒤 같은 화면.
- **주의:** M3 실제 기기 확인(사람)은 아직이다. 아래 "사람이 할 일" 참고.
- **함께 진행 중:** 다른 작업에서 화면 공통 폴더 정리(`refactor/client-shared-folders`)를 main 기준으로 올린다. 병합되면 `@client/…` import 경로가 바뀔 수 있다.

## M4 예약판 다음에 미룬 것

- `/simplify`에서 미룸: 입금 대기 필수값을 Zod 분기 스키마(`discriminatedUnion('status')`)로 표현, 창 안 안내 상자를 공통 부품으로(빠른 입력·아트홀 승인 폼이 같은 모양을 따로 가짐), 연락처 정리·입금 대기 칸 만들기 헬퍼(신청·문의 승인·빠른 입력 세 곳).

## 봇 검사(Turnstile)는 계속 쓴다

사용자가 한때 "봇 쓰지 말자"고 했지만, 원리를 듣고 **그대로 쓰기로 정했다** (2026-12-07). 사람이 운영에 위젯을 만들고, 빌드 변수 `VITE_TURNSTILE_SITE_KEY`와 서버 비밀값 `TURNSTILE_SECRET`을 넣은 뒤 다시 빌드했다.

## M3에서 병합한 것

| PR | 무엇 |
| --- | --- |
| #60 | M3-1 3D 바탕: 캔버스 하나, 기기 등급, 깨짐 대응, 프레임 측정, CI 첫 화면 묶음 검사, ADR 29 |
| #61 | M3-2 방 배치 데이터(`scene_3d`, 마이그레이션 0002), 방 보기 API `scene3d`, 가구·악기 코드로 그리기, 합치기·인스턴스, 돌려 보기 |

## M3 PR 3(#62)에 들어간 것

- 고른 시간이 예약됨·예약 중이면 방 그림 왼쪽 아래 안내. "다음 빈 시간"을 누르면 그 시간으로 시간 고르기.
- 연주하는 마네킹: 그랜드·업라이트 → 피아노 치기, 보면대 반원 → 서서 연주. 자세 3개를 모프로 오감. 15fps로 10초, 고사양만 계속, 동작 줄이기·숨김·깨짐이면 정지.
- 성능 기록 `POST /api/telemetry/3d`: 정한 칸만 로그 한 줄 (ADR 30, 절대 규칙 7의 하나뿐인 예외. 사람이 결정).
- PC 3D 위 휠은 당겨 보기 (승인된 계획대로. PR 2에서는 페이지 스크롤로 잘못 두었음).

## 사용자와 일하는 방식

[CLAUDE.md](../CLAUDE.md)와 `.claude/rules/`가 원본이다. 그 밖에 이 사용자가 대화에서 정한 것:

- 답은 한국어, 쉬운 말로. 비개발자도 이해하게. 한 단계씩 진행하고 단계마다 보여준다.
- **꼼꼼하게.** 만들기 전에 무엇을 쓸지 먼저 정하고(부품, 라이브러리, 디자인 시스템), 정한 것을 문서에 남긴다.
- 포트폴리오 프로젝트다. "AI를 잘 쓴 과정"이 보이게 PR의 **AI 활용** 칸과 [ai-mistakes.md](ai-mistakes.md)를 채운다.
- 실제 스튜디오 이름은 어디에도 쓰지 않는다 (문서, 코드, 시안, 커밋).
- PR은 **항상 main을 대상**으로 연다. 겹쳐 쌓은 PR은 main에 안 들어간 채 닫힌 적이 있다 (M0, #30으로 수습). 순서가 있으면 PR 본문에 병합 순서를 적는다.
- 병합과 배포는 사람만 한다. **Cloudflare의 "Retry build"도 배포다.** AI가 누르지 않는다 (ADR 0019, 권한 검사가 실제로 막았다). 설정 변경은 사람이 맡긴 경우에만 한다.
- 디자인 판단은 사람이 한다. 시안은 실제 크기로 띄워 직접 보고 나서 보여준다.

## 결정된 것 (링크만)

| 무엇 | 어디 |
| --- | --- |
| 제품, 범위 | [PRD](product/prd.md), [로드맵](product/roadmap.md) |
| 구조, 데이터, 3D | [overview](architecture/overview.md), [data-model](architecture/data-model.md), [3d](architecture/3d.md) |
| 결정 기록 | [ADR 목록](adr/README.md). 최신은 [ADR 33 사장님 예약판](adr/0033-owner-room-time-board.md), [ADR 31 사장님 전용 주소](adr/0031-separate-admin-worker.md), [ADR 30 3D 성능 기록은 정해진 숫자만 로그에](adr/0030-3d-performance-log.md), [ADR 29 가구·악기·사람도 코드로](adr/0029-procedural-furniture-and-people.md) |
| 화면 부품 목록 | [component-inventory](design/component-inventory.md) |
| 디자인 시스템 (토큰, 브랜드 북, 부품 미리보기 14개) | https://claude.ai/artifact/VdCg2kMPNtnFWxUMvvGERK |
| 시안 캔버스 (예약 흐름, M2 PR 2·3 시안 포함) | https://claude.ai/artifact/TaxTondPAKRA333d7cXuQp |
| M4 예약판 계획 (PR 4개, 테스트 목록) | [2026-12-07-m4-owner-board](superpowers/plans/2026-12-07-m4-owner-board.md) |
| M4 계획 (PR 4개, 테스트 목록) | [2026-12-07-m4-owner-admin](superpowers/plans/2026-12-07-m4-owner-admin.md) |
| M4 사장님 화면 시안 (폰 A1~A6·C1~C4, PC B1~B4) | 시안 캔버스의 "M4 사장님 화면 (시안)" |
| M3 계획 (PR 3개, 테스트 목록) | [2026-12-07-m3-room-3d](superpowers/plans/2026-12-07-m3-room-3d.md) |
| M3 3D 시안 (실제로 돌아가는 샘플 방 6개) | https://claude.ai/artifact/SYC3f87rrAwePQLFoiuAQe |
| M2 계획 (PR 3개, 테스트 목록) | [2026-12-06-m2-guest-booking](superpowers/plans/2026-12-06-m2-guest-booking.md) |
| M1 계획 (PR 4개, 테스트 목록) | [2026-12-06-m1-booking-core](superpowers/plans/2026-12-06-m1-booking-core.md) |
| 홈 층 지도 계획 | [2026-12-06-home-floor-view](superpowers/plans/2026-12-06-home-floor-view.md) |
| M0 계획 (계획 문서의 예) | [2026-12-05-m0-foundation](superpowers/plans/2026-12-05-m0-foundation.md) |

디자인 시스템과 `src/client/styles/tokens.css`는 같은 이름과 값이다. 하나를 바꾸면 다른 하나도 바꾸고, 값이 바뀌면 ADR부터 쓴다.

## 사람이 할 일 (대기 중)

| 언제 | 할 일 |
| --- | --- |
| 실제 방 정보가 오면 | 배치(`scene`)를 실제 방에 맞게 고치기 (사진과 비교) |
| 사진이 준비되면 | R2 저장소 만들기, 실제 방 사진·방 이름·인원·가격 주기 (작은 PR로 붙임) |
| M4 PR 1 병합 뒤 (아직이면) | 사장님 Worker 만들기: Workers Builds에 같은 저장소로 `isoroom-admin` 추가, 빌드 변수 `CLOUDFLARE_ENV=admin`. 비밀값 `BOOKING_TOKEN_SECRET`, `TURNSTILE_SECRET`을 손님 Worker와 같은 값으로 등록. 설정 → 도메인 → Cloudflare Access 켜고 사장님 이메일만 허용 (ADR 31) |
| M3 끝난 뒤 | 실제 기기(Galaxy A15급, iPhone 11, 인스타그램 앱 안 브라우저)에서 3D 방 돌려 보기와 예약 한 바퀴. 에픽 #4 닫기 |
| M5 | Resend 도메인 인증 |
| 아무 때나 | GitHub 저장소 설정에서 "병합 후 브랜치 자동 삭제" 켜기 |

## 열린 작은 일

- M1 리뷰의 참고 사항 (급하지 않음): 봇 검사가 중복 방지 키 재요청 처리보다 먼저 돌아서, 5분 넘게 지난 재시도는 원래 결과 대신 `BOT_CHECK_FAILED`를 받을 수 있다 (M2 화면에서 재시도 안내로 다룬다). 문의 중복 방지 키 UNIQUE는 업체를 가리지 않는다 (업체가 여럿이 될 때 다시 볼 것). 자동 만료 한도 50건은 코드 안 숫자다.

- [PR #27](https://github.com/chanw9503/isoroom/pull/27)의 "나중으로 미룬 작은 지적" 12건. 그중 M2 전에 볼 것: CI에서 `pnpm build`를 안 돌림, 첫 화면 JS 619kB(압축 185kB, M0 때 501kB·158kB에서 늘었음. 3D가 들어가기 전에 볼 것), 동시 실패 때 토스트가 겹침.
- `pnpm-workspace.yaml`의 `minimumReleaseAgeExclude` 목록 정리 (설치 당시 너무 새 버전이라 예외로 둔 것).
- Cloudflare 빌드 로그에 "Packages awaiting approval: @tanstack/react-router skills". 빌드는 성공한다. 무엇인지 확인하고 `pnpm approve` 여부를 사람에게 묻는다.
- 심볼(로고)은 초안이다. 따로 다듬는다.
- 관현악실 보면대 6개가 반원으로 붙어 검은 띠처럼 보인다 (시안과 같은 모양. 사람이 거슬리면 간격을 넓힌다).
- 3D 묶음(방 보기에서만 받음)이 953kB / gzip 252kB다. 실제 기기에서 첫 3D까지 시간을 재 볼 것.

## 알아둘 함정

- **클래스 합치기는 `@client/shared/lib/cn`만 쓴다.** 기본 `cn`은 `text-body`(크기)와 `text-danger`(색)를 같은 종류로 보고 색을 지운다. 글자 크기 이름을 바꾸면 `shared/lib/cn.ts`의 목록도 바꾼다 (테스트가 잡는다).
- **글자 크기 토큰 이름은 shadcn 색 이름과 겹치면 안 된다** (`secondary`, `input` 등). 겹치면 `text-<이름>`이 크기와 색을 함께 바꾼다. `tokens.test.ts`가 잡는다.
- 테스트에서 CSS 원문을 `?raw`로 읽으려면 `vitest.config.ts` client 프로젝트의 `css.include`에 그 파일이 있어야 한다 (없으면 빈 문자열).
- 버튼에 `outline-none`을 넣으면 Tailwind v4에서 `focus-visible:outline-2`가 보이지 않는다.
- 디자인 시스템 산출물을 고칠 때: 바꾼 파일만 보내고, 목차 파일(`project/design-system.json`)은 마지막에 다시 읽은 뒤 `lastChange`만 고친다. 바로 앞 버전과 비교해 사람이 손으로 고친 곳이 있으면 지키고 알린다.
- Node 26이 `/opt/node26/package/bin`에 있으면 명령 앞에 `export PATH=/opt/node26/package/bin:$PATH`. 없는 작업 공간도 있었다 (Node 22로 돌아감).
- **DB 칸을 더하는 PR은 운영 DB 마이그레이션을 병합 전에** 해야 한다. 새 코드가 그 칸을 읽으므로 순서가 바뀌면 방 보기가 500이 된다 (PR #61 때 실제로 겪음).
- 3D 화면 사진은 Playwright Chrome에 `--use-angle=swiftshader --enable-unsafe-swiftshader`를 줘야 그려진다. 예약된 시간 화면은 `page.route`로 빈 시간표 응답을 바꿔 찍는다.
- **`wrangler.jsonc`에 `secrets.required`가 있으면 Wrangler는 `vars`나 `required`에 적힌 이름만 `.dev.vars`에서 읽는다.** 로컬 전용 값을 새로 쓰면 `scripts/local-dev-worker.ts`(개발 서버에서만)에 빈 자리를 둔다. `wrangler.jsonc`에는 넣지 않는다 (`ADMIN_AUTH_BYPASS`가 이것 때문에 무시되어 로컬 사장님 화면이 "로그인이 필요해요"만 보였다).
- 사장님 화면 테스트에서 확인 창(`alertdialog`)이 떠 있으면 뒤 화면은 보조 기술에서 가려진다. 뒤의 줄을 찾으려면 `{ hidden: true }`.
- 사장님 Worker 설정은 `env.admin`에 있고 위쪽 값을 물려받지 않는다 (`vars`, D1 다시 적음). `scripts/wrangler-config.test.ts`가 지킨다.
- **로컬에서는 예약 신청·문의 흐름 테스트(e2e)가 제출 단계에서 실패한다.** 이 작업 공간에서 서버가 Turnstile 확인 주소에 닿지 못하기 때문이다 (화면에 "잠시 후 다시 시도해 주세요."). CI에서는 통과한다. 실패 원인이 이것인지는 `test-results/*/error-context.md`로 확인한다.
- 같은 손님(연락처)에게 입금 대기 예약이 있으면 아트홀 승인도 `PENDING_LIMIT`로 막힌다. 로컬에서 승인 화면을 여러 번 찍을 때는 문의마다 연락처를 다르게 넣는다.
- 흐름 테스트(`tests/e2e/`)는 `src/shared`를 import할 수 없다 (tsconfig.node 범위 밖). 날짜는 화면의 주 띠에서 고른다.
- **겹쳐 쌓은 PR은 아래 PR이 병합되면 위 PR의 대상을 main으로 바꾼다.** 안 바꾸면 위 PR이 이미 병합된 브랜치로 들어간다 (M4 #82가 그랬고 #83으로 다시 올림).
- 입금 대기 예약은 DB 제약상 연락처(`phone_normalized`)와 기한이 꼭 있어야 한다 (`bookings_pending_fields`). 입금 대기를 만드는 새 경로를 더할 때 확인한다.
- React Compiler 린트: `form.watch` 대신 `useEffect` 안의 `form.subscribe`. 렌더 중 ref 읽기 금지. 쿼리 키에 쓰는 값은 모두 키에 넣는다(토큰 포함).
