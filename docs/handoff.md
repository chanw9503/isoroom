# 다음 세션 인수인계

새 세션은 이 문서를 먼저 읽고, 그다음 [CLAUDE.md](../CLAUDE.md)의 "먼저 읽을 것"을 따른다. 세션이 끝날 때마다 이 문서를 새 상태로 고쳐 쓴다 (기록은 git에 남는다).

- 마지막 갱신: 2026-12-07, M2 PR 3 올린 뒤 (병합 대기)
- main: `e574893` (PR #55 병합)

## 한눈에 보기

- **지금:** M2 손님 화면의 마지막 PR 3(아트홀 문의, 내 예약 찾기, 홈 마무리, 이슈 [#51](https://github.com/chanw9503/isoroom/issues/51))이 병합을 기다린다. PR 1(#52), PR 2(#55)는 main에 있다.
- **M2로 되는 것:** 손님이 층 지도에서 방을 고르고 → 방 보기 → 시간 고르기 → 예약자 정보 → 신청 → 입금 안내까지 폰·PC에서 2D로 끝까지 간다. 메일 링크(`/b/:code#t=토큰`)로 내 예약 상태를 본다. 아트홀은 시간을 고른 뒤 문의를 보낸다. `/my`에서 이 기기에서 신청한 예약을 다시 연다.
- **다음:** PR 3 병합 → 인스타그램 앱 안 브라우저 확인(사람) → 에픽 [#3](https://github.com/chanw9503/isoroom/issues/3) 닫기(사람) → M3 3D 방 계획 쓰기 (`docs/superpowers/plans/`, 테스트 목록 포함).
- **확인:** https://isoroom.chanw9503.workers.dev 에서 방 하나를 골라 신청까지 해 본다. `/api/health` → `{"status":"ok"}`.
- **주의:** 메일은 아직 실제로 보내지 않는다 (M5). 그래서 화면은 "메일로 보냈어요" 대신 "이 화면 주소를 저장해 두세요"와 내 예약 찾기를 안내한다.

## 결정을 기다리는 것: 봇 검사(Turnstile)를 뺄지

사용자가 "봇 쓰지 말자"고 했다가, 원리를 먼저 설명해 달라고 해서 **보류 중**이다. 지금 코드는 봇 검사를 그대로 쓴다.

- 로컬 브랜치 `chore/remove-turnstile`에 ADR 29 초안 커밋만 있고 올리지 않았다. 사람이 빼기로 확정하기 전에는 이어서 하지 않는다. 안 빼기로 하면 브랜치를 버린다.
- 빼지 않는다면 사람이 할 일: Cloudflare 빌드 환경 변수 `VITE_TURNSTILE_SITE_KEY`(공개 값)와 서버 비밀값 `TURNSTILE_SECRET`. 없으면 운영에서 신청·문의가 모두 실패한다.

## M2에서 병합한 것

| PR | 무엇 |
| --- | --- |
| #48 | M1 마무리: 5분 자동 만료, 문의 중복 방지 키, ADR 27 |
| #52 | M2-1 방 보기와 시간 고르기, M2 계획 문서 |
| #54 | 홈에 업체 소개와 지도 아래 정보 |
| #55 | M2-2 예약자 정보와 신청, 입금 안내·내 예약 확인, 예약 카드(ADR 28), 예약 한 바퀴 흐름 테스트 |

## PR 3에 들어간 것 (병합 대기)

- 아트홀 문의 (`/rooms/:roomId/inquiry?date&from&to`): 이용 목적·인원·필요한 장비·연락처. 보낸 뒤 접수 화면. 실패하면 같은 중복 방지 키로 다시 보내는 버튼.
- 내 예약 찾기 (`/my`): 이 기기에 저장된 예약 목록. 저장 공간이 막힌 브라우저에서는 빈 화면 안내.
- 홈 머리말과 아래에 "내 예약 찾기" 링크. PC 층 지도에서 방에 마우스를 올리거나 키보드로 가면 작은 카드(인원·가격·지금부터 이어진 빈 시간).
- 층 지도의 가장 넓은 빈 곳에 "복도" 글자.
- "이 폰" 대신 "이 기기"로 씀 (PC에서도 쓰므로).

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
| 결정 기록 | [ADR 목록](adr/README.md). 최신은 [ADR 28 예약 카드에 방 사진(없으면 방 그림)](adr/0028-booking-card-room-scene.md), [ADR 27 아트홀 승인 마감 1시간, 입금자명 7자](adr/0027-hall-cutoff-and-payer-name.md) |
| 화면 부품 목록 | [component-inventory](design/component-inventory.md) |
| 디자인 시스템 (토큰, 브랜드 북, 부품 미리보기 14개) | https://claude.ai/artifact/VdCg2kMPNtnFWxUMvvGERK |
| 시안 캔버스 (예약 흐름, M2 PR 2·3 시안 포함) | https://claude.ai/artifact/TaxTondPAKRA333d7cXuQp |
| M2 계획 (PR 3개, 테스트 목록) | [2026-12-06-m2-guest-booking](superpowers/plans/2026-12-06-m2-guest-booking.md) |
| M1 계획 (PR 4개, 테스트 목록) | [2026-12-06-m1-booking-core](superpowers/plans/2026-12-06-m1-booking-core.md) |
| 홈 층 지도 계획 | [2026-12-06-home-floor-view](superpowers/plans/2026-12-06-home-floor-view.md) |
| M0 계획 (계획 문서의 예) | [2026-12-05-m0-foundation](superpowers/plans/2026-12-05-m0-foundation.md) |

디자인 시스템과 `src/client/styles/tokens.css`는 같은 이름과 값이다. 하나를 바꾸면 다른 하나도 바꾸고, 값이 바뀌면 ADR부터 쓴다.

## 사람이 할 일 (대기 중)

| 언제 | 할 일 |
| --- | --- |
| 지금 | 봇 검사를 뺄지 정하기 (위 "결정을 기다리는 것"). 쓴다면 Turnstile 키 두 개 등록 |
| PR 3 병합 뒤 | 인스타그램 앱 안 브라우저에서 예약 한 바퀴와 문의를 직접 해 보기. 에픽 #3 닫기 |
| 사진이 준비되면 | R2 저장소 만들기, 실제 방 사진·방 이름·인원·가격 주기 (작은 PR로 붙임) |
| M4 | Cloudflare Access 설정 |
| M5 | Resend 도메인 인증 |
| 아무 때나 | GitHub 저장소 설정에서 "병합 후 브랜치 자동 삭제" 켜기 |

## 열린 작은 일

- M1 리뷰의 참고 사항 (급하지 않음): 봇 검사가 중복 방지 키 재요청 처리보다 먼저 돌아서, 5분 넘게 지난 재시도는 원래 결과 대신 `BOT_CHECK_FAILED`를 받을 수 있다 (M2 화면에서 재시도 안내로 다룬다). 문의 중복 방지 키 UNIQUE는 업체를 가리지 않는다 (업체가 여럿이 될 때 다시 볼 것). 자동 만료 한도 50건은 코드 안 숫자다.

- [PR #27](https://github.com/chanw9503/isoroom/pull/27)의 "나중으로 미룬 작은 지적" 12건. 그중 M2 전에 볼 것: CI에서 `pnpm build`를 안 돌림, 첫 화면 JS 619kB(압축 185kB, M0 때 501kB·158kB에서 늘었음. 3D가 들어가기 전에 볼 것), 동시 실패 때 토스트가 겹침.
- `pnpm-workspace.yaml`의 `minimumReleaseAgeExclude` 목록 정리 (설치 당시 너무 새 버전이라 예외로 둔 것).
- Cloudflare 빌드 로그에 "Packages awaiting approval: @tanstack/react-router skills". 빌드는 성공한다. 무엇인지 확인하고 `pnpm approve` 여부를 사람에게 묻는다.
- 심볼(로고)은 초안이다. 따로 다듬는다.
- 방 보기의 3D 자리는 아직 사진 자리(없으면 방 그림)다. M3 범위.

## 알아둘 함정

- **클래스 합치기는 `@client/lib/cn`만 쓴다.** 기본 `cn`은 `text-body`(크기)와 `text-danger`(색)를 같은 종류로 보고 색을 지운다. 글자 크기 이름을 바꾸면 `lib/cn.ts`의 목록도 바꾼다 (테스트가 잡는다).
- **글자 크기 토큰 이름은 shadcn 색 이름과 겹치면 안 된다** (`secondary`, `input` 등). 겹치면 `text-<이름>`이 크기와 색을 함께 바꾼다. `tokens.test.ts`가 잡는다.
- 테스트에서 CSS 원문을 `?raw`로 읽으려면 `vitest.config.ts` client 프로젝트의 `css.include`에 그 파일이 있어야 한다 (없으면 빈 문자열).
- 버튼에 `outline-none`을 넣으면 Tailwind v4에서 `focus-visible:outline-2`가 보이지 않는다.
- 디자인 시스템 산출물을 고칠 때: 바꾼 파일만 보내고, 목차 파일(`project/design-system.json`)은 마지막에 다시 읽은 뒤 `lastChange`만 고친다. 바로 앞 버전과 비교해 사람이 손으로 고친 곳이 있으면 지키고 알린다.
- 이 작업 공간에서 Node 26은 `/opt/node26/package/bin`에 있다. 명령 앞에 `export PATH=/opt/node26/package/bin:$PATH`.
- **로컬에서는 예약 신청·문의 흐름 테스트(e2e)가 제출 단계에서 실패한다.** 이 작업 공간에서 서버가 Turnstile 확인 주소에 닿지 못하기 때문이다 (화면에 "잠시 후 다시 시도해 주세요."). CI에서는 통과한다. 실패 원인이 이것인지는 `test-results/*/error-context.md`로 확인한다.
- 흐름 테스트(`tests/e2e/`)는 `src/shared`를 import할 수 없다 (tsconfig.node 범위 밖). 날짜는 화면의 주 띠에서 고른다.
- React Compiler 린트: `form.watch` 대신 `useEffect` 안의 `form.subscribe`. 렌더 중 ref 읽기 금지. 쿼리 키에 쓰는 값은 모두 키에 넣는다(토큰 포함).
