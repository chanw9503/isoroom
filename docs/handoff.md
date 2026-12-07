# 다음 세션 인수인계

새 세션은 이 문서를 먼저 읽고, 그다음 [CLAUDE.md](../CLAUDE.md)의 "먼저 읽을 것"을 따른다. 세션이 끝날 때마다 이 문서를 새 상태로 고쳐 쓴다 (기록은 git에 남는다).

- 마지막 갱신: 2026-12-07, M3 PR 3 올린 뒤 (병합 대기)
- main: `d96df34` (PR #61 병합)

## 한눈에 보기

- **지금:** M3 3D 방 보기의 마지막 PR 3(연주하는 사람, 예약됨 안내, 성능 기록, 이슈 [#59](https://github.com/chanw9503/isoroom/issues/59))이 병합을 기다린다. PR 1(#60), PR 2(#61)는 main에 있다.
- **M3로 되는 것:** 방 보기 위쪽이 3D 방이다. 가구·악기·창·벽 장식을 업체 배치 데이터(`rooms.scene_3d`)로 코드가 그린다 (ADR 29). 폰은 두 손가락, PC는 끌어서 돌린다. 고른 시간이 찬 방이면 "예약됨 · 19:00~21:00"과 "다음 빈 시간" 안내, 그리고 연주하는 마네킹이 보인다. 3D가 안 되면 사진 자리로 예약이 끝까지 된다.
- **다음:** PR 3 병합 → 실제 기기 확인(사람: Galaxy A15급, iPhone 11, 인스타그램 앱 안 브라우저) → 에픽 #4 닫기(사람) → M4 사장님 화면 계획.
- **확인:** https://isoroom.chanw9503.workers.dev 에서 방 하나를 열어 3D가 뜨고 돌아가는지 본다. Workers 로그에서 `event: 'scene3d'` 줄로 손님 기기의 3D 결과를 본다 (ADR 30).
- **주의:** 운영 DB에는 `scene_3d` 칸(마이그레이션 0002)과 샘플 배치가 들어가 있다 (사람이 2026-12-07에 적용, 파일은 프로젝트 파일 `ops/seed-prod-scene-3d.sql`). 실제 방과 배치가 맞는지는 사장님이 사진과 비교해야 한다.

## 봇 검사(Turnstile)는 계속 쓴다

사용자가 한때 "봇 쓰지 말자"고 했지만, 원리를 듣고 **그대로 쓰기로 정했다** (2026-12-07). 사람이 운영에 위젯을 만들고, 빌드 변수 `VITE_TURNSTILE_SITE_KEY`와 서버 비밀값 `TURNSTILE_SECRET`을 넣은 뒤 다시 빌드했다.

## M3에서 병합한 것

| PR | 무엇 |
| --- | --- |
| #60 | M3-1 3D 바탕: 캔버스 하나, 기기 등급, 깨짐 대응, 프레임 측정, CI 첫 화면 묶음 검사, ADR 29 |
| #61 | M3-2 방 배치 데이터(`scene_3d`, 마이그레이션 0002), 방 보기 API `scene3d`, 가구·악기 코드로 그리기, 합치기·인스턴스, 돌려 보기 |

## PR 3에 들어간 것 (병합 대기)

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
| 결정 기록 | [ADR 목록](adr/README.md). 최신은 [ADR 30 3D 성능 기록은 정해진 숫자만 로그에](adr/0030-3d-performance-log.md), [ADR 29 가구·악기·사람도 코드로](adr/0029-procedural-furniture-and-people.md) |
| 화면 부품 목록 | [component-inventory](design/component-inventory.md) |
| 디자인 시스템 (토큰, 브랜드 북, 부품 미리보기 14개) | https://claude.ai/artifact/VdCg2kMPNtnFWxUMvvGERK |
| 시안 캔버스 (예약 흐름, M2 PR 2·3 시안 포함) | https://claude.ai/artifact/TaxTondPAKRA333d7cXuQp |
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
| M3 PR 3 병합 뒤 | 실제 기기(Galaxy A15급, iPhone 11, 인스타그램 앱 안 브라우저)에서 3D 방 돌려 보기와 예약 한 바퀴. 에픽 #4 닫기 |
| 실제 방 정보가 오면 | 배치(`scene`)를 실제 방에 맞게 고치기 (사진과 비교) |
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
- 관현악실 보면대 6개가 반원으로 붙어 검은 띠처럼 보인다 (시안과 같은 모양. 사람이 거슬리면 간격을 넓힌다).
- 3D 묶음(방 보기에서만 받음)이 953kB / gzip 252kB다. 실제 기기에서 첫 3D까지 시간을 재 볼 것.

## 알아둘 함정

- **클래스 합치기는 `@client/lib/cn`만 쓴다.** 기본 `cn`은 `text-body`(크기)와 `text-danger`(색)를 같은 종류로 보고 색을 지운다. 글자 크기 이름을 바꾸면 `lib/cn.ts`의 목록도 바꾼다 (테스트가 잡는다).
- **글자 크기 토큰 이름은 shadcn 색 이름과 겹치면 안 된다** (`secondary`, `input` 등). 겹치면 `text-<이름>`이 크기와 색을 함께 바꾼다. `tokens.test.ts`가 잡는다.
- 테스트에서 CSS 원문을 `?raw`로 읽으려면 `vitest.config.ts` client 프로젝트의 `css.include`에 그 파일이 있어야 한다 (없으면 빈 문자열).
- 버튼에 `outline-none`을 넣으면 Tailwind v4에서 `focus-visible:outline-2`가 보이지 않는다.
- 디자인 시스템 산출물을 고칠 때: 바꾼 파일만 보내고, 목차 파일(`project/design-system.json`)은 마지막에 다시 읽은 뒤 `lastChange`만 고친다. 바로 앞 버전과 비교해 사람이 손으로 고친 곳이 있으면 지키고 알린다.
- Node 26이 `/opt/node26/package/bin`에 있으면 명령 앞에 `export PATH=/opt/node26/package/bin:$PATH`. 없는 작업 공간도 있었다 (Node 22로 돌아감).
- **DB 칸을 더하는 PR은 운영 DB 마이그레이션을 병합 전에** 해야 한다. 새 코드가 그 칸을 읽으므로 순서가 바뀌면 방 보기가 500이 된다 (PR #61 때 실제로 겪음).
- 3D 화면 사진은 Playwright Chrome에 `--use-angle=swiftshader --enable-unsafe-swiftshader`를 줘야 그려진다. 예약된 시간 화면은 `page.route`로 빈 시간표 응답을 바꿔 찍는다.
- **로컬에서는 예약 신청·문의 흐름 테스트(e2e)가 제출 단계에서 실패한다.** 이 작업 공간에서 서버가 Turnstile 확인 주소에 닿지 못하기 때문이다 (화면에 "잠시 후 다시 시도해 주세요."). CI에서는 통과한다. 실패 원인이 이것인지는 `test-results/*/error-context.md`로 확인한다.
- 흐름 테스트(`tests/e2e/`)는 `src/shared`를 import할 수 없다 (tsconfig.node 범위 밖). 날짜는 화면의 주 띠에서 고른다.
- React Compiler 린트: `form.watch` 대신 `useEffect` 안의 `form.subscribe`. 렌더 중 ref 읽기 금지. 쿼리 키에 쓰는 값은 모두 키에 넣는다(토큰 포함).
