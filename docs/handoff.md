# 다음 세션 인수인계

새 세션은 이 문서를 먼저 읽고, 그다음 [CLAUDE.md](../CLAUDE.md)의 "먼저 읽을 것"을 따른다. 세션이 끝날 때마다 이 문서를 새 상태로 고쳐 쓴다 (기록은 git에 남는다).

- 마지막 갱신: 2026-12-06, M0 완료 직후
- main: `10662bb` (PR #32 병합)

## 한눈에 보기

- **지금:** M0 기반 세팅이 끝났다. 앱 뼈대, 자동 검사, 에러 처리, 디자인 토큰, 기본 버튼, AI 세팅, Cloudflare 배포까지 main에 있다. 에픽 #1과 M0 마일스톤은 닫았다.
- **확인:** https://isoroom.chanw9503.workers.dev 에 "아이소룸 / 서버 연결 정상", `/api/health` → `{"status":"ok"}`.
- **다음:** M1 예약 핵심(서버). 에픽 #2. [로드맵 M1](product/roadmap.md#m1-예약-핵심-서버)
- **첫 행동:** M1 구현 계획(테스트 목록 포함)을 써서 사람에게 승인받는다. 코드는 그다음.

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
| 결정 기록 | [ADR 목록](adr/README.md). 최신은 [ADR 23 화면은 조용하게, 눈에 띄는 건 3D 방 하나](adr/0023-quiet-screens-one-3d-room.md) (22 "오크 홀"을 바꿈) |
| 화면 부품 목록 | [component-inventory](design/component-inventory.md) |
| 디자인 시스템 (토큰, 브랜드 북, 부품 미리보기 14개) | https://claude.ai/artifact/VdCg2kMPNtnFWxUMvvGERK |
| 시안 캔버스 (맨 위 줄이 확정된 예약 흐름 4화면) | https://claude.ai/artifact/TaxTondPAKRA333d7cXuQp |
| M0 계획 (계획 문서의 예) | [2026-12-05-m0-foundation](superpowers/plans/2026-12-05-m0-foundation.md) |

디자인 시스템과 `src/client/styles/tokens.css`는 같은 이름과 값이다. 하나를 바꾸면 다른 하나도 바꾸고, 값이 바뀌면 ADR부터 쓴다.

## M1 시작 순서

1. **계획 쓰기.** `docs/superpowers/plans/2026-12-xx-m1-booking-core.md`. 작업마다 테스트 목록, 완료 기준과 확인 방법. [writing.md](../.claude/rules/writing.md) 양식. 반드시 테스트할 것은 [testing.md](../.claude/rules/testing.md)의 목록.
2. **사람에게 승인받기.** 승인되면 작업마다 이슈를 만들어 에픽 #2의 하위 이슈로 연결한다.
3. **사람이 D1 데이터베이스를 만든다.** 만들고 나면 DB id를 알려 달라고 한다. AI는 `--remote` 명령을 쓰지 않는다.
4. **작은 정리(첫 PR에 함께):** `wrangler.jsonc`에 `workers_dev`, `preview_urls`를 명시한다. 배포 때 Wrangler가 "기본값으로 켰다"고 경고한다. D1 연결 설정도 이때 넣는다.
5. 작업마다 테스트 먼저(`✅ test` 커밋이 `✨ feat`보다 먼저) → 구현 → `booking-rules-reviewer` 에이전트 리뷰 → PR.

## 사람이 할 일 (대기 중)

| 언제 | 할 일 |
| --- | --- |
| M1 시작 | Cloudflare에서 D1 데이터베이스 만들기 |
| M2 | R2 저장소 만들기, 실제 방 사진·방 이름·인원·가격 주기, 인스타그램 앱 안 브라우저에서 확인 |
| M4 | Cloudflare Access 설정 |
| M5 | Resend 도메인 인증 |
| 아무 때나 | GitHub 저장소 설정에서 "병합 후 브랜치 자동 삭제" 켜기 (끝난 원격 브랜치가 10개 넘게 남아 있음) |

## 열린 작은 일

- [PR #27](https://github.com/chanw9503/isoroom/pull/27)의 "나중으로 미룬 작은 지적" 12건. 그중 M2 전에 볼 것: CI에서 `pnpm build`를 안 돌림, 첫 화면 JS 501kB(압축 158kB), 동시 실패 때 토스트가 겹침.
- `pnpm-workspace.yaml`의 `minimumReleaseAgeExclude` 목록 정리 (설치 당시 너무 새 버전이라 예외로 둔 것).
- Cloudflare 빌드 로그에 "Packages awaiting approval: @tanstack/react-router skills". 빌드는 성공한다. 무엇인지 확인하고 `pnpm approve` 여부를 사람에게 묻는다.
- 심볼(로고)은 초안이다. 따로 다듬는다.
- 기본 부품 중 `input`, `field`, `drawer`, `dialog`, `tabs`, `toggle-group`은 M2에서 처음 쓸 때 디자인 시스템 기준으로 맞춘다 ([부품 목록 마지막 절](design/component-inventory.md)).

## 알아둘 함정

- **클래스 합치기는 `@client/lib/cn`만 쓴다.** 기본 `cn`은 `text-body`(크기)와 `text-danger`(색)를 같은 종류로 보고 색을 지운다. 글자 크기 이름을 바꾸면 `lib/cn.ts`의 목록도 바꾼다 (테스트가 잡는다).
- **글자 크기 토큰 이름은 shadcn 색 이름과 겹치면 안 된다** (`secondary`, `input` 등). 겹치면 `text-<이름>`이 크기와 색을 함께 바꾼다. `tokens.test.ts`가 잡는다.
- 테스트에서 CSS 원문을 `?raw`로 읽으려면 `vitest.config.ts` client 프로젝트의 `css.include`에 그 파일이 있어야 한다 (없으면 빈 문자열).
- 버튼에 `outline-none`을 넣으면 Tailwind v4에서 `focus-visible:outline-2`가 보이지 않는다.
- 디자인 시스템 산출물을 고칠 때: 바꾼 파일만 보내고, 목차 파일(`project/design-system.json`)은 마지막에 다시 읽은 뒤 `lastChange`만 고친다. 바로 앞 버전과 비교해 사람이 손으로 고친 곳이 있으면 지키고 알린다.
- 이 작업 공간에서 Node 26은 `/opt/node26/package/bin`에 있다. 명령 앞에 `export PATH=/opt/node26/package/bin:$PATH`.
