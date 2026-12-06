# 다음 세션 인수인계

새 세션은 이 문서를 먼저 읽고, 그다음 [CLAUDE.md](../CLAUDE.md)의 "먼저 읽을 것"을 따른다. 세션이 끝날 때마다 이 문서를 새 상태로 고쳐 쓴다 (기록은 git에 남는다).

- 마지막 갱신: 2026-12-06, M1 PR 4 올린 뒤 (병합 대기)
- main: `39ceeda` (PR #47 병합)

## 한눈에 보기

- **지금:** M1 예약 핵심(서버)의 코드가 모두 끝났다. PR 1~3은 main에 있고, 마지막 PR 4(자동 만료와 마무리, 이슈 [#37](https://github.com/chanw9503/isoroom/issues/37))가 병합을 기다린다.
- **M1로 되는 것:** 방 정보·빈 시간 조회, 손님 예약 신청과 내 예약 확인(비밀 링크), 아트홀 문의, 사장님 입금 확인·취소·빠른 입력·문의 승인/거절(Cloudflare 로그인 필요), 5분마다 기한 지난 입금 대기 자동 만료. 화면은 아직 홈 층 지도뿐이다 (M2부터).
- **PR 4 병합 전에 사람이 할 일:** 운영 DB에 마이그레이션 `0001`(문의 중복 방지 키 칸)을 먼저 적용한다. 안 하면 병합(=배포) 순간부터 문의 접수가 모두 서버 오류가 된다. 아래 "사람이 할 일" 표 참고.
- **다음:** PR 4 병합 → 에픽 [#2](https://github.com/chanw9503/isoroom/issues/2) 닫기(사람) → M2 손님 화면 계획 쓰기 (`docs/superpowers/plans/`, 테스트 목록 포함).
- **확인:** https://isoroom.chanw9503.workers.dev 의 `/api/health` → `{"status":"ok"}`.
- **주의:** 메일은 아직 실제로 보내지 않는다. 보낼 메일을 `messages` 표에 쌓기만 하고, 보내기는 M5에서 붙인다.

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
| #47 | M1-3 사장님 기능: Cloudflare Access 인증, 입금 확인·취소, 빠른 입력, 아트홀 문의 승인·거절 |

## PR 4에 들어간 것 (병합 대기)

- 5분 자동 만료 (`src/worker/jobs/expire-pending-bookings.ts`, `index.ts`의 `scheduled`). 업체 단위로 한 번에 50건, 건마다 조건부 batch. 한 건이 실패해도 나머지는 계속하고, 실패는 로그로 남긴다.
- 아트홀 문의 중복 방지 키 (`Idempotency-Key` 머리글 필수, 마이그레이션 `0001`).
- 봇 검사가 사이트 주소(hostname)까지 확인. 업체 설정이 없으면 `NOT_FOUND` 대신 `INTERNAL`.
- 사람이 정한 정책 두 가지 ([ADR 27](adr/0027-hall-cutoff-and-payer-name.md)): 아트홀 승인은 **시작 1시간 전까지**, 입금자명은 **이름 앞 3자 + 번호 뒤 4자리(최대 7자)**.
- 빈 테스트 채우기(예약번호 세 번 겹침, 문의 API 경로, 자동 만료와 새 신청 동시 실행 등)와 문서 문구 바로잡기(로드맵, PRD, ADR 26, 에픽 #2 본문).
- `booking-rules-reviewer`로 M1 전체 검토: 막아야 할 문제 없음. 고치면 좋은 것 4건은 반영했고, 남은 참고 사항은 아래 "열린 작은 일"에 있다.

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
| 결정 기록 | [ADR 목록](adr/README.md). 최신은 [ADR 27 아트홀 승인 마감 1시간, 입금자명 7자](adr/0027-hall-cutoff-and-payer-name.md), [ADR 26 확인 링크 토큰은 서버 비밀값으로 계산](adr/0026-booking-token-from-secret.md) |
| 화면 부품 목록 | [component-inventory](design/component-inventory.md) |
| 디자인 시스템 (토큰, 브랜드 북, 부품 미리보기 14개) | https://claude.ai/artifact/VdCg2kMPNtnFWxUMvvGERK |
| 시안 캔버스 (맨 위 줄이 확정된 예약 흐름 4화면) | https://claude.ai/artifact/TaxTondPAKRA333d7cXuQp |
| M1 계획 (PR 4개, 테스트 목록) | [2026-12-06-m1-booking-core](superpowers/plans/2026-12-06-m1-booking-core.md) |
| 홈 층 지도 계획 | [2026-12-06-home-floor-view](superpowers/plans/2026-12-06-home-floor-view.md) |
| M0 계획 (계획 문서의 예) | [2026-12-05-m0-foundation](superpowers/plans/2026-12-05-m0-foundation.md) |

디자인 시스템과 `src/client/styles/tokens.css`는 같은 이름과 값이다. 하나를 바꾸면 다른 하나도 바꾸고, 값이 바뀌면 ADR부터 쓴다.

## 사람이 할 일 (대기 중)

| 언제 | 할 일 |
| --- | --- |
| **PR 4 병합 전** | 운영 DB에 마이그레이션 적용: `pnpm wrangler d1 migrations apply isoroom --remote`. 미리보기 DB도 쓰고 있으면 `pnpm db:migrate:preview` |
| PR 4 병합 뒤 | 에픽 #2 닫기. Cloudflare 대시보드에서 정기 작업(Cron, 5분)이 도는지 한 번 보기 |
| M2 | Turnstile 사이트 키(공개 값) 알려 주기 (신청 폼에서 씀). 운영 샘플 데이터를 넣을지 정하기 |
| M2 | R2 저장소 만들기, 실제 방 사진·방 이름·인원·가격 주기, 인스타그램 앱 안 브라우저에서 확인 |
| M4 | Cloudflare Access 설정 |
| M5 | Resend 도메인 인증 |
| 아무 때나 | GitHub 저장소 설정에서 "병합 후 브랜치 자동 삭제" 켜기 (끝난 원격 브랜치가 10개 넘게 남아 있음) |

## 열린 작은 일

- M1 리뷰의 참고 사항 (급하지 않음): 봇 검사가 중복 방지 키 재요청 처리보다 먼저 돌아서, 5분 넘게 지난 재시도는 원래 결과 대신 `BOT_CHECK_FAILED`를 받을 수 있다 (M2 화면에서 재시도 안내로 다룬다). 문의 중복 방지 키 UNIQUE는 업체를 가리지 않는다 (업체가 여럿이 될 때 다시 볼 것). 자동 만료 한도 50건은 코드 안 숫자다.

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
