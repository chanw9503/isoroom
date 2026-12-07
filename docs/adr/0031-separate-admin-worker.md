# 031. 사장님 화면은 따로 배포한 사장님 전용 주소에서만 연다

- 상태: 채택 (사람이 결정, 2026-12-07)
- 날짜: 2026-12-07

## 맥락

ADR 7은 사장님 화면(`/admin`)을 Cloudflare Access(이메일 일회용 코드)로 잠그기로 했다. 그런데 우리 주소는 `isoroom.chanw9503.workers.dev`이고, Cloudflare 문서 기준으로 workers.dev 주소는 **Worker 전체**만 Access로 잠글 수 있다. `/admin` 같은 경로만 잠그는 방법은 안내돼 있지 않다 ([Workers와 Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)). 손님 주소 전체를 잠그면 손님이 들어오지 못한다.

경로만 잠그려면 내 도메인을 사서 Cloudflare에 올려야 하고(연 1~2만 원), "운영비 0원" 목표가 깨진다.

## 결정

1. **같은 코드를 Worker 두 개로 배포한다.** 손님 Worker `isoroom`(지금 그대로)과 사장님 Worker `isoroom-admin`. 둘 다 같은 저장소의 main을 Workers Builds로 배포하고, 같은 D1(`isoroom`)을 쓴다.
2. **사장님 Worker 전체를 Access로 잠근다** (Worker 설정의 Access 탭, "All traffic", 허용 이메일은 사장님 것만).
3. **관리자 API는 사장님 Worker에서만 열린다.** 설정 값 `ADMIN_ENABLED=1`이 있는 Worker만 `/api/admin/*`를 받고, 없으면 무엇이 와도 401 `UNAUTHENTICATED`다. 손님 Worker에는 이 값이 없다.
4. 사장님 확인은 Access가 Worker에 넘겨 주는 신원(`ctx.access.getIdentity()`)을 먼저 쓰고, 없으면 지금처럼 `Cf-Access-Jwt-Assertion` 토큰을 팀 공개 키로 검사한다. 둘 다 없으면 거절 (기본은 거부).
5. 정기 작업(Cron, 5분 만료 처리)은 손님 Worker 하나만 돌린다. 사장님 Worker 설정(`env.admin`)에는 Cron이 없다.
6. 손님 주소에서 `/admin`을 열면 "사장님 주소에서 열어 주세요" 안내만 보인다.

## 검토한 대안

- **도메인을 사서 경로만 잠그기**: 주소가 하나라 단순하지만 운영비가 생긴다. 플랫폼 단계에서 도메인을 살 때 다시 볼 수 있다.
- **손님 Worker 전체를 잠그기**: 손님이 못 들어온다.
- **앱 안에 로그인 만들기**: 무료 플랜 CPU 10ms로 비밀번호 해싱이 어렵다 (ADR 7).

## 결과

- 얻는 것: 0원, 도메인 없음. 손님 Worker에는 관리자 설정이 아예 없어, 설정 실수로 관리자 API가 열릴 일이 줄어든다.
- 감수하는 것: Worker가 둘이라 배포 설정이 둘이다 (둘 다 main 자동 배포). 비밀값 `BOOKING_TOKEN_SECRET`, `TURNSTILE_SECRET`을 사장님 Worker에도 같은 값으로 넣어야 한다. 주소가 둘이라 사장님이 사장님 주소를 즐겨찾기해야 한다.
- 도메인을 사게 되면 이 결정을 다시 본다 (경로 잠금으로 합칠 수 있음).
