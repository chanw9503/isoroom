# 다음 세션 인수인계

새 세션은 이 문서를 먼저 읽고, 그다음 [CLAUDE.md](../CLAUDE.md)의 "먼저 읽을 것"을 따른다. 세션이 끝날 때마다 이 문서를 새 상태로 고쳐 쓴다 (기록은 git에 남는다).

- 마지막 갱신: 2026-12-06, M1 PR 1·2 병합 뒤 (PR 3 진행 중)
- main: `d16cb0b` (PR #45 병합)

## 한눈에 보기

- **지금:** M1 예약 핵심(서버)의 절반이 main에 있다. 예약 장부(표 8개, 샘플 방 6개), 한국 시간·정책 계산, 방 정보·빈 시간 조회, 예약 신청, 내 예약 확인, 아트홀 문의가 된다. 손님 첫 화면은 실제 서버 데이터로 그리는 2D 층 지도다 (ADR 25).
- **진행 중:** M1 PR 3 사장님 기능 (관리자 인증, 입금 확인·취소, 빠른 입력, 문의 승인·거절). 이슈 [#36](https://github.com/chanw9503/isoroom/issues/36). 다른 작업이 이 브랜치를 건드리지 않는다.
- **다음:** M1 PR 4 자동 만료와 마무리. 이슈 [#37](https://github.com/chanw9503/isoroom/issues/37). 아래 "PR 4에 넣을 것"을 함께 처리한다.
- **확인:** https://isoroom.chanw9503.workers.dev 의 `/api/health` → `{"status":"ok"}`. 첫 화면 층 지도는 운영 DB에 업체·방 데이터가 있어야 뜬다 (없으면 "불러오지 못했어요"). 샘플 데이터를 운영에 넣었는지는 사람에게 확인한다.
- **주의:** main 병합 = 자동 배포라서 운영에 예약 신청 API(`POST /api/bookings`)가 이미 열려 있다. 아직 입금 확인, 5분 자동 만료(`src/worker/index.ts`의 `scheduled`가 비어 있음), 메일 발송이 없다. 화면에 신청 폼은 없다.

## 오늘 병합한 것 (2026-12-06)

| PR | 무엇 |
| --- | --- |
| #33 | M0 완료 인수인계 문서 |
| #38 | M1-1 예약 장부와 기본 계산: 시간·정책 계산(`kst.ts`, `policy.ts`), 표 8개와 마이그레이션 `0000`, 샘플 방, 방 정보 API |
| #39 | ADR 25 손님 첫 화면은 2D 층 지도, 3D는 방 보기에서만 |
| #40 | M1-2 손님 기능: 빈 시간, 예약 신청(봇 검사, 중복 방지 키), 내 예약 확인(토큰), 아트홀 문의, 방 API에 층 배치 |
| #42 | 홈 2D 층 지도와 날짜·시간 창 (샘플 데이터) |
| #43 | 확인 링크 토큰 ADR 번호를 26으로 |
| #45 | 홈 층 지도를 실제 서버 데이터로. CI 사용자 흐름 테스트 전에 로컬 D1 준비 |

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
| 결정 기록 | [ADR 목록](adr/README.md). 최신은 [ADR 26 확인 링크 토큰은 서버 비밀값으로 계산](adr/0026-booking-token-from-secret.md), [ADR 25 첫 화면은 2D 층 지도](adr/0025-floor-map-home.md) |
| 화면 부품 목록 | [component-inventory](design/component-inventory.md) |
| 디자인 시스템 (토큰, 브랜드 북, 부품 미리보기 14개) | https://claude.ai/artifact/VdCg2kMPNtnFWxUMvvGERK |
| 시안 캔버스 (맨 위 줄이 확정된 예약 흐름 4화면) | https://claude.ai/artifact/TaxTondPAKRA333d7cXuQp |
| M1 계획 (PR 4개, 테스트 목록) | [2026-12-06-m1-booking-core](superpowers/plans/2026-12-06-m1-booking-core.md) |
| 홈 층 지도 계획 | [2026-12-06-home-floor-view](superpowers/plans/2026-12-06-home-floor-view.md) |
| M0 계획 (계획 문서의 예) | [2026-12-05-m0-foundation](superpowers/plans/2026-12-05-m0-foundation.md) |

디자인 시스템과 `src/client/styles/tokens.css`는 같은 이름과 값이다. 하나를 바꾸면 다른 하나도 바꾸고, 값이 바뀌면 ADR부터 쓴다.

## M1 남은 순서

1. **PR 3 사장님 기능** (진행 중, #36). 아트홀 승인만 사장님이 정한 금액을 받는다는 예외를 `.claude/rules/worker.md`에 한 줄 적는다 (계획 작업 11).
2. **PR 4 자동 만료와 마무리** (#37). PR 3 병합 뒤 최신 main에서 갈라진다. 5분 자동 만료, `booking-rules-reviewer`로 M1 전체 검토, 에픽 #2 완료 기준 확인, 이 문서를 M1 완료 상태로 고쳐 쓰기.
3. 작업마다 테스트 먼저(`✅ test` 커밋이 `✨ feat`보다 먼저) → 구현 → `booking-rules-reviewer` 리뷰 → PR.

## PR 4에 넣을 것 (2026-12-06 전체 점검에서 나옴)

사람이 "인수인계만 지금 고치고 나머지는 PR 4에"로 정했다.

- 아트홀 문의에 중복 방지가 없다. 두 번 누르면 문의 2건, 사장님 메일 2통 (`src/worker/routes/public-inquiries.ts`).
- 업체 설정이 없을 때 `NOT_FOUND`를 준다 (`services/booking.ts`, `services/inquiry.ts`, `services/rooms.ts`). 설정 실수이므로 `INTERNAL`이 맞다.
- 봇 검사가 응답의 사이트 주소(hostname)를 확인하지 않는다 (`middleware/turnstile.ts`).
- 테스트 빈틈: 예약번호 3번 연속 겹침(`booking.ts`의 마지막 `INTERNAL`), 문의 저장 실패 처리, 문의 API 경로 테스트 파일.
- 문서 문구: 로드맵의 "전화번호 가리기"(실제는 아예 뺌), "조회할 때 기한 지난 예약 정리"(실제는 조회가 장부를 고치지 않음). PRD의 "기존 신청 확인 링크를 보여준다"(서버는 `PENDING_LIMIT`만 준다). ADR 26의 "비밀값을 바꾸면 이미 보낸 링크가 모두 열리지 않는다"(실제는 저장된 해시로 확인하므로 기존 링크는 열리고, 같은 키 재요청에 같은 링크 주기만 막힌다).

**사람이 정할 것 (정하기 전에 고치지 않는다)**

- 입금자명 길이: 이름을 30자까지 받아 입금자명(이름 + 번호 4자리)이 34자까지 나온다. PRD는 "은행 글자 수 제한 안"이라고 했다. 몇 자로 자를지.
- 아트홀 승인 마감: 시작 31분 전에 승인하면 입금 기한이 "시작 30분 전"이라 손님에게 1분만 남는다 (ADR 18, `policy.ts`의 `paymentDeadlineAt`). PR 3에서 다룰 정책.

## 사람이 할 일 (대기 중)

| 언제 | 할 일 |
| --- | --- |
| M2 | Turnstile 사이트 키(공개 값) 알려 주기 (신청 폼에서 씀). 운영 샘플 데이터를 넣을지 정하기 |
| M2 | R2 저장소 만들기, 실제 방 사진·방 이름·인원·가격 주기, 인스타그램 앱 안 브라우저에서 확인 |
| M4 | Cloudflare Access 설정 |
| M5 | Resend 도메인 인증 |
| 아무 때나 | GitHub 저장소 설정에서 "병합 후 브랜치 자동 삭제" 켜기 (끝난 원격 브랜치가 10개 넘게 남아 있음) |

## 열린 작은 일

- [PR #27](https://github.com/chanw9503/isoroom/pull/27)의 "나중으로 미룬 작은 지적" 12건. 그중 M2 전에 볼 것: CI에서 `pnpm build`를 안 돌림, 첫 화면 JS 619kB(압축 185kB, M0 때 501kB·158kB에서 늘었음. 3D가 들어가기 전에 볼 것), 동시 실패 때 토스트가 겹침.
- `pnpm-workspace.yaml`의 `minimumReleaseAgeExclude` 목록 정리 (설치 당시 너무 새 버전이라 예외로 둔 것).
- Cloudflare 빌드 로그에 "Packages awaiting approval: @tanstack/react-router skills". 빌드는 성공한다. 무엇인지 확인하고 `pnpm approve` 여부를 사람에게 묻는다.
- 심볼(로고)은 초안이다. 따로 다듬는다.
- 홈 화면이 시안과 다른 곳: 헤더의 "내 예약 찾기", 지도의 "복도" 글자가 없고 아래 안내 문구가 다르다. 방 보기(`/rooms/:roomId`)는 아직 "준비 중" 자리다. 모두 M2 범위.
- 기본 부품 중 `input`, `field`, `drawer`, `dialog`, `tabs`, `toggle-group`은 M2에서 처음 쓸 때 디자인 시스템 기준으로 맞춘다 ([부품 목록 마지막 절](design/component-inventory.md)).

## 알아둘 함정

- **클래스 합치기는 `@client/lib/cn`만 쓴다.** 기본 `cn`은 `text-body`(크기)와 `text-danger`(색)를 같은 종류로 보고 색을 지운다. 글자 크기 이름을 바꾸면 `lib/cn.ts`의 목록도 바꾼다 (테스트가 잡는다).
- **글자 크기 토큰 이름은 shadcn 색 이름과 겹치면 안 된다** (`secondary`, `input` 등). 겹치면 `text-<이름>`이 크기와 색을 함께 바꾼다. `tokens.test.ts`가 잡는다.
- 테스트에서 CSS 원문을 `?raw`로 읽으려면 `vitest.config.ts` client 프로젝트의 `css.include`에 그 파일이 있어야 한다 (없으면 빈 문자열).
- 버튼에 `outline-none`을 넣으면 Tailwind v4에서 `focus-visible:outline-2`가 보이지 않는다.
- 디자인 시스템 산출물을 고칠 때: 바꾼 파일만 보내고, 목차 파일(`project/design-system.json`)은 마지막에 다시 읽은 뒤 `lastChange`만 고친다. 바로 앞 버전과 비교해 사람이 손으로 고친 곳이 있으면 지키고 알린다.
- 이 작업 공간에서 Node 26은 `/opt/node26/package/bin`에 있다. 명령 앞에 `export PATH=/opt/node26/package/bin:$PATH`.
