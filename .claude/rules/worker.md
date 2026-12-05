---
paths:
  - "src/worker/**"
  - "src/shared/**"
---

# 서버 규칙

## 3층 구조

| 층 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| `routes/` | 입력 검사(Zod), 서비스 호출, 응답 | 예약 규칙, DB 직접 접근 (린트가 막음) |
| `services/` | 예약 규칙 전부 (기한, 상태 전환, 중복, 정책) | HTTP 객체 다루기 |
| `repositories/` | DB 읽기·쓰기, DB 에러를 `AppError`로 변환 | 규칙 판단 |

- `notify/`는 채널을 갈아 끼우는 구조(`notifier` → `email-channel`). 메일 실패가 예약을 실패시키면 안 된다.
- `jobs/`는 Cron 핸들러. 한 건이 실패해도 나머지는 계속 처리하고 로그를 남긴다.
- `middleware/`: `admin-auth`(Access JWT 검증), `turnstile`, `request-id`.

## 시간과 정책

- 날짜는 `YYYY-MM-DD`, 시각은 정수 hour, 모두 한국 시간. 계산은 `shared/time/kst.ts`만 쓴다.
- 정책 값(영업시간, 14일 범위, 1시간 전 마감, 기한, 최소 시간, 버퍼)은 `shared/constants/policy-defaults.ts`에서만 가져온다. 코드에 숫자를 직접 쓰지 않는다.
- 입금 기한 = min(신청 + 2시간, 시작 − 30분). 아트홀은 승인 시각부터.

## 예약 상태 전환 (POC)

허용: 문의→입금대기(승인), 문의→취소(거절), (신청)→입금대기, (빠른 입력)→확정, 입금대기→확정/만료/취소, 확정→취소. 그 밖은 모두 `INVALID_STATE`. 상태가 바뀔 때마다 `booking_events`에 기록(이전, 다음, 누가: guest/owner/system, 시각, 메모).

## 무료 플랜 제약

- 요청당 CPU 10ms. 비밀번호 해싱 같은 무거운 계산 금지, 큰 반복 계산은 화면 쪽으로.
- 외부 호출(메일)은 응답을 기다리지 않게 `ctx.waitUntil`로.

## API

- 주소는 kebab-case 복수형 (`/api/rooms/:roomId/availability`), JSON은 camelCase.
- 손님 예약 확인은 예약번호 + 추측 불가능한 토큰이 모두 있어야 열린다.
- 예약 생성은 `Idempotency-Key`로 중복 요청을 막는다.
- 에러 처리 상세는 `error-handling.md`.
