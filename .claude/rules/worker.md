---
paths:
  - "src/worker/**"
  - "src/shared/**"
---

# 서버 규칙

## 3층 구조

| 층 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| `routes/` | 입력 검사(Zod), 서비스 호출, 응답 | 예약 판정, DB 직접 접근 |
| `services/` | 예약 판정 전부 (가능 여부, 기한, 상태 전환, 정책, 금액) | HTTP 객체 다루기 |
| `repositories/` | DB 읽기·쓰기, DB 에러를 `AppError`로 변환 | 판정 |

- `shared/`에는 화면과 서버가 같이 쓰는 **순수 함수**(표시용 계산, 날짜 계산)만 둔다. 최종 판정은 항상 services가 다시 한다.
- `notify/`는 채널을 갈아 끼우는 구조(`notifier` → `email-channel`). 메일 실패가 예약을 실패시키면 안 된다.
- `jobs/`는 Cron 핸들러. 한 건이 실패해도 나머지는 계속 처리한다.

## 시간과 정책

- 칸은 `YYYY-MM-DD` + 정수 hour(한국 시간), 순간은 UTC 밀리초 정수 `*_at`. 모두 `shared/time/kst.ts`로만 (`now()`는 테스트에서 주입 가능해야 함).
- 시간 범위는 [시작, 끝) — 끝 시각은 포함하지 않는다.
- 정책 값은 `shared/constants/policy-defaults.ts`에서만 가져온다. 코드에 숫자를 직접 쓰지 않는다.
- 입금 기한 = min(신청 + 2시간, 시작 − 30분). 아트홀은 승인 시각을 신청 시각 대신 쓴다.
- 아트홀: 끝난 뒤 1시간을 같은 예약의 slots로 함께 잡는다. 시작 1시간 전부터는 승인 불가(`BOOKING_CLOSED`). (ADR 0018, 0027)
- 금액 = 서버가 방 요금 × 시간으로 계산, 원 단위 정수. 신청 시점 금액을 bookings에 고정한다. 요청 본문의 금액은 받지 않는다.
- **예외 하나**: 아트홀 문의 승인(`POST /api/admin/inquiries/:id/approve`)만 사장님이 정한 금액을 받는다. 관리자 인증을 통과한 요청이어야 하고, 손님 쪽 주소는 여전히 금액을 받지 않는다 (사람이 결정, 2026-12-06).

## 상태 전환 (POC)

허용: 문의 접수→승인(입금대기 예약이 생김)·거절, (신청)→입금대기, (빠른 입력)→확정·입금대기(이름·연락처 필수), 입금대기→확정·취소(기한 전)·만료(기한 지남), 확정→취소. 그 밖은 `INVALID_STATE`. 문의 상태는 `inquiries`(open·approved·rejected)에, 예약 상태는 `bookings`에 있다.

- 모든 전환은 **조건부 UPDATE 한 문장**: `WHERE id = ? AND status = <예상> [AND deposit_deadline_at > now]`. 바뀐 줄이 0이면 `INVALID_STATE`.
- 상태 변경, slots 추가·삭제, `booking_events` 기록, `messages` 대기 기록은 **같은 batch**. batch 안에서는 앞 문장 결과로 분기할 수 없으니, 조건은 각 문장의 `WHERE`나 `INSERT … SELECT`에 넣는다.
- 입금 확인은 "입금 대기이고 기한 전"일 때만. 기한이 지났으면 거절한다 (그 칸을 이미 다른 손님이 잡았을 수 있다).

## 만료

- 조회(GET)는 **쓰지 않는다.** 기한 지난 입금 대기는 계산할 때 빈칸으로만 취급한다.
- 새 신청이 기한 지난 대기의 칸(또는 같은 번호)을 쓰게 되면, 같은 batch에서 옛 예약을 조건부로 만료시키고(slots 삭제, 기록, 손님 만료 메일 "대기" 기록) 새 예약을 저장한다. 이렇게 만료된 건은 Cron이 다시 찾지 못하므로 메일 기록을 여기서 한다.
- 기한 경계는 한 곳(`services/policy.ts`의 `isPastDeadline`)과 같다: `deposit_deadline_at <= now`면 지난 것.
- 상태 변경과 안내 메일은 5분 Cron이 한다. 메일은 **실제로 상태를 바꾼 건**에만 보낸다.

## 중복 신청 방지 키 (`Idempotency-Key`)

- 화면은 **신청 한 번(선택한 방·시간·입력값)마다 키 하나**를 만들고, 재시도에는 같은 키를 쓴다. 선택이 바뀌면 새 키.
- `bookings.idempotency_key`는 UNIQUE. 같은 키가 다시 오면 원래 예약을 그대로 돌려준다(새로 만들지 않음).
- 키는 같은데 본문이 다르면 409 `IDEMPOTENCY_MISMATCH`.

## 번호당 입금 대기 1건

- 연락처는 저장 전에 한 형식으로 정규화한다 (`+82 10-…`, `010…` → `01012345678`).
- DB가 막는다: 입금 대기 상태의 정규화 연락처에 부분 UNIQUE 인덱스. 위반은 `PENDING_LIMIT`.

## 손님 확인 링크

- 주소는 `/b/<예약번호>#t=<토큰>`. 토큰은 `#` 뒤에 있어 서버 기록·Referer에 남지 않고, 화면이 API에 헤더로 보낸다.
- 토큰은 서버 비밀값(`BOOKING_TOKEN_SECRET`)과 예약 id로 계산한 HMAC-SHA256(256비트)이라 같은 예약이면 늘 같다 (ADR 0026). DB에는 해시만 저장, 비교는 상수 시간.
- 확인 페이지는 `Referrer-Policy: no-referrer`, 검색 제외. 도어락 안내는 확정 상태일 때만 보인다.

## 관리자 인증

- `/api/admin/*` 전부에 `admin-auth`. Cloudflare Access JWT의 서명, `aud`, 만료를 검증하고, 없거나 틀리면 401 `UNAUTHENTICATED`. 기본은 거부.
- 검증 건너뛰기는 로컬 개발 전용 환경 변수일 때만. 미리보기·운영에서는 절대 켜지지 않게 한다.

## 메일 (outbox)

- 상태 변경 batch 안에서 `messages`에 "대기"로 기록 → 응답 후 `ctx.waitUntil`로 발송 → 결과 갱신.
- Cron이 오래된 "대기"·"실패"를 다시 보낸다. Resend 멱등 키는 message id.
- 메일 본문의 손님 입력값은 이스케이프한다.

## 무료 플랜 제약

요청당 CPU 10ms. 비밀번호 해싱 같은 무거운 계산 금지. 큰 반복 계산은 화면 쪽으로.

## API

주소는 kebab-case 복수형, JSON은 camelCase. 에러 처리 상세는 `error-handling.md`.
