---
paths:
  - "src/worker/**"
  - "src/shared/**"
  - "src/client/**"
---

# 에러 처리

결정: `docs/adr/0012-error-handling.md`

에러는 **예상한 에러**(이미 찬 시간, 마감, 입력 오류)와 **예상 못 한 에러**(버그, 장애)로 나눈다. 예상한 에러는 코드로 구분해 손님이 이해할 말로, 예상 못 한 에러는 "잠시 후 다시 시도해 주세요" + 문의 코드(requestId)만 보여준다.

## 서버

- 응답 형식: RFC 9457 Problem Details + `code`, `requestId`, `fields`(입력 오류일 때. 값도 문구가 아니라 에러 코드). 스택·SQL 같은 내부 정보는 보내지 않는다.
- 코드와 HTTP 상태는 `shared/errors/error-codes.ts` 한 곳에만 정의한다.

| 상태 | 언제 | 코드 |
| --- | --- | --- |
| 400 | 입력 형식 오류 | `VALIDATION` |
| 401 | 관리자 인증 없음·틀림 | `UNAUTHENTICATED` |
| 403 | 봇 검사 실패 | `BOT_CHECK_FAILED` |
| 404 | 대상 없음 (토큰 불일치 포함) | `NOT_FOUND` |
| 409 | 다른 요청과 충돌, 상태가 이미 바뀜 | `SLOT_TAKEN`, `PENDING_LIMIT`, `INVALID_STATE`, `IDEMPOTENCY_MISMATCH` |
| 422 | 형식은 맞지만 정책 위반 | `BOOKING_CLOSED`, `PHOTO_LIMIT` |
| 429 | 요청 과다 | `RATE_LIMITED` |
| 500 | 예상 못 한 에러 전부 | `INTERNAL` |

- services는 `throw new AppError('CODE')`만. HTTP 변환은 `app.onError` 한 곳. 라우트마다 try/catch로 응답을 만들지 않는다.
- Zod 실패 → `VALIDATION` + `fields`. DB 에러 → `map-db-error.ts`(제약별, `database.md`).
- 로그: 4xx는 warn, 5xx만 error. 남기는 것은 requestId, bookingId, 코드, 경로 틀(`/api/bookings/:code`)뿐. `INTERNAL`일 때만 에러 종류 이름(`errorName`, 짧은 식별자가 아니면 `UnknownError`)을 더한다 (ADR 0021). 메시지·스택은 남기지 않는다. 예외: 3D 성능 기록(`POST /api/telemetry/3d`)은 ADR 0030의 칸만 info로 한 줄 남긴다.

## 화면

- `api-client`가 실패 응답을 `ApiError(code, status, requestId, fields)`로 바꾼다. TanStack Query `Register`로 기본 에러 타입을 `ApiError`로 등록한다.
- 중앙 처리: MutationCache `onError`는 코드별 문구 토스트, QueryCache `onError`는 이미 보여주던 데이터가 있을 때만 토스트.
- 화면별 대응이 필요한 코드는 `meta: { handledCodes: ['SLOT_TAKEN'] }`로 중앙 처리에서 빼고, 그 컴포넌트의 `onError`에서 반드시 처리한다.
- 첫 로딩 실패는 그 자리 에러 화면 + 다시 시도, 페이지 필수 데이터는 라우트 `errorComponent`.
- 입력 오류(`fields`)는 해당 입력칸 아래에 표시한다.
- 문구는 `toMessage(error)`만. 코드별 문구 표는 `satisfies Record<ErrorCode, string>`이라 빠뜨리면 타입 에러.
- 에러 경계 3겹: 앱 전체 / 라우트 / 위젯(3D 캔버스는 실패 시 2D 전환, 시간표 패널).
- 재시도: 4xx는 안 함. 5xx·네트워크는 조회만 2번. 예약 같은 저장은 자동 재시도 없이 같은 `Idempotency-Key`로 사람이 다시 누를 때만.

## 금지

- 서버 메시지(`title`, `detail`)를 화면에 그대로 표시
- `handledCodes`에 넣고 처리하지 않기
- 빈 `catch`, 문자열 `throw`, 코드 표에 없는 코드
