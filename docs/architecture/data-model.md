# 데이터 구조와 예약 상태

## 데이터 구조

예약은 `방 + 날짜 + 시각` 한 칸당 한 줄(slots)로 잡고 이 조합을 기본 키로 둬서, 같은 시간이 두 번 팔리는 것을 DB가 막는다. 모든 예약 장부 표에 studio\_id를 둔다. 손님은 예약·문의 전에 이메일 코드로 로그인하고, 로그인 표는 업체에 묶지 않는다 ([ADR 0038](../adr/0038-login-before-booking.md), 아래 "손님 로그인 표").

### 공통 약속

- D1은 SQLite라서 칸 종류는 사실상 **TEXT**와 **INTEGER** 두 가지입니다. 참/거짓은 INTEGER 0·1(Drizzle `mode: 'boolean'`), 묶음 정보는 TEXT JSON(Drizzle `mode: 'json'`)입니다.
- 날짜 칸은 한국 날짜 TEXT `YYYY-MM-DD`, 시각 칸은 INTEGER 0~23. 순간(`*_at`)은 UTC 밀리초 INTEGER.
- **DB 기본값으로 시각을 넣지 않습니다** (`CURRENT_TIMESTAMP` 금지). `created_at`은 서버가 `kst.ts`의 `now()`로 넣습니다.
- id는 TEXT. 사람이 넣는 샘플 데이터(업체·방)는 읽기 쉬운 이름(`piano-1`), 손님이 만드는 것(예약·문의·메일)은 무작위 UUID입니다. 예약 id는 밖에 보이지 않고, 밖에는 예약번호(`code`)만 보입니다.
- 모든 표에 `studio_id`가 있습니다.
- 외래 키는 지우기 연쇄(`ON DELETE CASCADE`)를 쓰지 않습니다. 부모를 지우면 막힙니다.
- 상태·종류 같은 정해진 값은 `CHECK`로 장부가 한 번 더 막습니다.

### 그림

```mermaid
erDiagram
  studios ||--o{ rooms : "방을 가짐"
  rooms ||--o{ room_media : "사진"
  rooms ||--o{ bookings : "예약"
  rooms ||--o{ inquiries : "아트홀 문의"
  rooms ||--o{ slots : "시간칸"
  bookings ||--|{ slots : "시간칸을 잡음"
  bookings ||--|{ booking_events : "상태 기록"
  bookings ||--o{ messages : "보낼 메일"
  inquiries |o--o| bookings : "승인하면 예약 1건 (bookings.inquiry_id)"
  inquiries ||--o{ messages : "문의 메일"

  studios {
    TEXT id PK
    TEXT name
    TEXT address
    TEXT bank_name
    TEXT bank_account
    TEXT bank_holder
    TEXT door_guide
    TEXT owner_phone
    TEXT owner_email
    TEXT floor_layout "JSON"
    INTEGER created_at
    INTEGER updated_at
  }
  rooms {
    TEXT id PK
    TEXT studio_id FK
    TEXT name
    TEXT kind
    TEXT booking_mode "instant|inquiry"
    INTEGER capacity
    INTEGER hourly_rate "원"
    TEXT equipment "JSON"
    TEXT layout_3d "JSON"
    TEXT gltf_url "nullable"
    TEXT scene_3d "JSON, nullable"
    INTEGER sort_order
    INTEGER is_active "boolean"
    INTEGER created_at
    INTEGER updated_at
  }
  room_media {
    TEXT id PK
    TEXT studio_id FK
    TEXT room_id FK
    TEXT kind "photo|video"
    TEXT r2_key UK
    INTEGER sort_order
    TEXT caption "nullable"
    INTEGER created_at
  }
  bookings {
    TEXT id PK
    TEXT studio_id FK
    TEXT room_id FK
    TEXT code UK "8자리 숫자"
    TEXT date "YYYY-MM-DD"
    INTEGER start_hour
    INTEGER end_hour
    TEXT status
    TEXT source
    TEXT inquiry_id FK, UK "nullable"
    TEXT customer_name "nullable"
    TEXT phone_normalized "nullable"
    TEXT email "nullable"
    INTEGER headcount "nullable"
    INTEGER amount "원"
    INTEGER received_amount "nullable, v1"
    TEXT payer_name "nullable"
    INTEGER deposit_deadline_at "nullable"
    TEXT token_hash "nullable"
    TEXT idempotency_key UK "nullable"
    TEXT memo "nullable"
    INTEGER pii_deleted_at "nullable"
    INTEGER created_at
    INTEGER updated_at
  }
  slots {
    TEXT room_id PK "PK = 방+날짜+시각"
    TEXT date PK
    INTEGER hour PK
    TEXT studio_id FK
    TEXT booking_id FK
    INTEGER is_cleanup "boolean"
  }
  inquiries {
    TEXT id PK
    TEXT studio_id FK
    TEXT room_id FK
    TEXT desired_date
    INTEGER desired_start_hour
    INTEGER desired_end_hour
    TEXT purpose
    INTEGER headcount
    TEXT equipment_note "nullable"
    TEXT customer_name "nullable"
    TEXT phone_normalized "nullable"
    TEXT email "nullable"
    TEXT status "open|approved|rejected"
    TEXT reject_reason "nullable"
    INTEGER decided_at "nullable"
    TEXT decided_by_email "nullable"
    INTEGER pii_deleted_at "nullable"
    INTEGER created_at
    TEXT idempotency_key "UK, nullable"
  }
  booking_events {
    INTEGER id PK "자동 증가"
    TEXT studio_id FK
    TEXT booking_id FK
    TEXT from_status "nullable"
    TEXT to_status
    TEXT actor "guest|owner|system"
    TEXT actor_email "nullable"
    TEXT memo "nullable"
    INTEGER created_at
  }
  messages {
    TEXT id PK "메일 서비스 중복 방지 키로도 씀"
    TEXT studio_id FK
    TEXT booking_id FK "nullable"
    TEXT inquiry_id FK "nullable"
    TEXT channel "email|sms"
    TEXT recipient_role "guest|owner"
    TEXT recipient
    TEXT kind
    TEXT status "queued|sent|failed"
    INTEGER attempts
    INTEGER last_attempt_at "nullable"
    INTEGER sent_at "nullable"
    INTEGER created_at
  }
```

### 표마다 칸 설명

표시: **PK** 기본 키, **FK** 다른 표를 가리킴, **UK** 겹치면 안 됨, **NN** 비면 안 됨, **NULL** 비어도 됨.

#### studios (업체)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| id | TEXT | PK | `lien-musicstudio` |
| name | TEXT | NN | 업체 이름 (POC는 "리앙 스튜디오") |
| address | TEXT | NN | 주소 |
| bank_name · bank_account · bank_holder | TEXT | NN | 입금 계좌 |
| door_guide | TEXT | NN | 출입 안내 (도어락 비밀번호 포함, **확정 상태에서만 내보냄**) |
| owner_phone | TEXT | NN | 사장님 연락처 (만료 안내 문구에 들어감) |
| owner_email | TEXT | NN | 사장님에게 갈 메일 주소 |
| floor_layout | TEXT(JSON) | NN | 층 배치 (2D 평면도·3D 원본). `width`·`depth`(미터)와 `doors`(문: `x`·`z`·`length`·`axis` x 또는 z·`kind` room 또는 entrance)는 형식이 정해져 있고 손님 방 목록 API로 나간다. 벽·창문은 손님에게 내보내지 않는다 |
| created_at · updated_at | INTEGER | NN | UTC 밀리초 |

#### rooms (방)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| id | TEXT | PK | `lien-musicstudio_piano-1` (업체 이름을 앞에 붙여 업체가 늘어도 안 겹침) |
| studio_id | TEXT | FK → studios, NN | |
| name | TEXT | NN | 피아노 1 |
| kind | TEXT | NN, CHECK in (`practice`, `hall`) | 연습실 / 아트홀 |
| booking_mode | TEXT | NN, CHECK in (`instant`, `inquiry`) | 바로 신청 / 문의 |
| capacity | INTEGER | NN, CHECK > 0 | 정원 |
| hourly_rate | INTEGER | NN, CHECK ≥ 0 | 시간당 요금(원) |
| equipment | TEXT(JSON) | NN, 기본 `'[]'` | 장비 목록 |
| layout_3d | TEXT(JSON) | NN | 층 평면의 자리 `{x, z, width, depth}`(미터). 방 목록 API가 그대로 주고, 홈 지도와 3D가 같이 쓴다 |
| gltf_url | TEXT | NULL | 3D 모델 파일이 있으면 |
| scene_3d | TEXT(JSON) | NULL | 방 안 배치 (M3, ADR 29): 바닥 색, 문, 벽 장식, 가구·악기 위치. 형식은 `src/shared/schemas/room-scene.ts`. 방 보기 API(`GET /api/rooms/:roomId`)만 `scene3d`로 주고, 비어 있으면 화면은 사진 자리를 보여 준다. 방 목록 API에는 넣지 않는다. 형식이 틀린 값은 손님에게 내보내지 않고 비어 있는 것처럼 다룬다 (3D가 없어도 예약은 2D로 되므로). 칸 하나 더하기라 기존 방 줄은 그대로 (마이그레이션 `0002`) |
| sort_order | INTEGER | NN | 목록 순서 |
| is_active | INTEGER(boolean) | NN, 기본 1 | 예약 받는 방인지 |
| created_at · updated_at | INTEGER | NN | |

#### room_media (방 사진·영상, M2부터)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| id | TEXT | PK | UUID |
| studio_id · room_id | TEXT | FK, NN | |
| kind | TEXT | NN, CHECK in (`photo`, `video`) | |
| r2_key | TEXT | NN, UK | R2 파일 위치 |
| sort_order | INTEGER | NN | |
| caption | TEXT | NULL | 설명 |
| created_at | INTEGER | NN | |

#### bookings (예약)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| id | TEXT | PK | UUID (밖에 안 보임) |
| studio_id · room_id | TEXT | FK, NN | |
| code | TEXT | NN, UK, CHECK 숫자 8자리 | 예약번호. 확인 주소 `/b/<code>` |
| date | TEXT | NN, CHECK 형식 `YYYY-MM-DD` | 이용 날짜 (한국) |
| start_hour · end_hour | INTEGER | NN, CHECK 0 ≤ start < end ≤ 24 | 14~16시 → 14, 16 (끝은 포함 안 함). 영업시간은 서버가 판정 |
| status | TEXT | NN, CHECK in (`pending_payment`, `confirmed`, `expired`, `cancelled` + v1용 `payment_checking`, `refund_pending`, `refunded`, `completed`, `no_show`) | 상태. POC 코드는 앞 4개만 씀 |
| source | TEXT | NN, CHECK in (`web`, `naver`, `phone`, `dm`, `walk_in`, `other`, `block`) | 출처. `block`은 v1 시간 막기 (0원 확정 예약) |
| inquiry_id | TEXT | NULL, FK → inquiries, **UK** | 아트홀 문의에서 생긴 예약이면 그 문의 (문의 하나에 예약 하나) |
| customer_name | TEXT | NULL (웹은 필수) | 이름. 빠른 입력은 확정이면 비어도 됨 (입금 대기는 이름·연락처 필수) |
| phone_normalized | TEXT | NULL (웹은 필수) | `01012345678` 한 형식만 저장 |
| email | TEXT | NULL (웹은 필수) | |
| headcount | INTEGER | NULL | 인원 |
| amount | INTEGER | NN, CHECK ≥ 0 | 신청 때 고정한 금액(원) |
| received_amount | INTEGER | NULL | 실제 받은 금액 (v1) |
| payer_name | TEXT | NULL (웹은 필수) | 입금자명 `홍길동1234` (이름 앞 3자 + 번호 뒤 4자리, ADR 0027) |
| deposit_deadline_at | INTEGER | NULL (입금 대기는 필수) | 입금 기한 |
| token_hash | TEXT | NULL (웹은 필수) | 확인 토큰의 해시 (토큰 원문은 저장 안 함) |
| idempotency_key | TEXT | NULL, UK | 두 번 눌러도 1건 |
| memo | TEXT | NULL | 사장님 메모 |
| pii_deleted_at | INTEGER | NULL | 개인정보(이름·연락처·이메일·입금자명)를 비운 시각 (v1 파기) |
| created_at · updated_at | INTEGER | NN | |

추가 CHECK: `status = 'pending_payment'`이면 `deposit_deadline_at`과 `phone_normalized`가 있어야 함. `source = 'web'`이고 `pii_deleted_at`이 비어 있으면 이름·연락처·이메일·입금자명·토큰 해시가 있어야 함.

#### slots (시간칸)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| room_id · date · hour | TEXT · TEXT · INTEGER | **PK(room_id, date, hour)** = 같은 시간 두 번 팔림 방지 | 잡힌 칸 |
| studio_id | TEXT | FK, NN | |
| booking_id | TEXT | FK → bookings, NN | 이 칸을 잡은 예약 |
| is_cleanup | INTEGER(boolean) | NN, 기본 0 | 아트홀 정리 칸이면 1 |

date는 CHECK 형식 `YYYY-MM-DD` (`2026-12-6`과 `2026-12-06`이 다른 칸이 되는 것을 장부가 막음). hour는 CHECK 0 ≤ hour ≤ 23. 영업시간(10~21시 칸)은 서버가 판정합니다. 정책이 바뀌어도 표를 다시 만들지 않으려고 장부에는 넣지 않습니다.

#### inquiries (아트홀 문의)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| id | TEXT | PK | UUID |
| studio_id · room_id | TEXT | FK, NN | |
| desired_date · desired_start_hour · desired_end_hour | TEXT · INTEGER · INTEGER | NN | 희망 일시 |
| purpose | TEXT | NN | 목적 (공연, 리허설…) |
| headcount | INTEGER | NN | 인원 |
| equipment_note | TEXT | NULL | 필요한 장비 |
| customer_name · phone_normalized · email | TEXT | NULL (`pii_deleted_at`이 비어 있으면 필수) | 연락처 |
| status | TEXT | NN, CHECK in (`open`, `approved`, `rejected`) | |
| reject_reason | TEXT | NULL | 거절 사유 |
| decided_at | INTEGER | NULL | 승인·거절 시각 |
| decided_by_email | TEXT | NULL | 승인·거절한 사장님 (Access 로그인 이메일) |
| pii_deleted_at | INTEGER | NULL | 개인정보를 비운 시각 (v1 파기) |
| created_at | INTEGER | NN | |
| idempotency_key | TEXT | NULL, **UK** | 중복 방지 키. 손님 화면이 문의 한 번마다 만든다. 같은 키가 다시 오면 처음 문의를 돌려준다 (마이그레이션 `0001`) |

승인으로 생긴 예약은 `bookings.inquiry_id`가 가리킵니다. 같은 문의로 두 번 승인하면 그 UNIQUE가 막아 전체가 되돌려집니다.

#### booking_events (상태 기록)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| id | INTEGER | PK, 자동 증가 | 순서 |
| studio_id · booking_id | TEXT | FK, NN | |
| from_status | TEXT | NULL | 이전 상태 (처음 만들 때는 비어 있음) |
| to_status | TEXT | NN | 다음 상태 |
| actor | TEXT | NN, CHECK in (`guest`, `owner`, `system`) | 누가 |
| actor_email | TEXT | NULL | 사장님이 했으면 그 이메일 (Access 토큰에서 검증된 값) |
| memo | TEXT | NULL | 취소 사유 등 |
| created_at | INTEGER | NN | 언제 |

#### messages (보낼 메일)

| 칸 | 타입 | 조건 | 뜻 |
| --- | --- | --- | --- |
| id | TEXT | PK | UUID. 메일 서비스(Resend)의 중복 방지 키로도 씀 |
| studio_id | TEXT | FK, NN | |
| booking_id | TEXT | NULL, FK → bookings | 예약 메일 |
| inquiry_id | TEXT | NULL, FK → inquiries | 문의 메일 |
| channel | TEXT | NN, CHECK in (`email`, `sms`) | POC는 email만 |
| recipient_role | TEXT | NN, CHECK in (`guest`, `owner`) | |
| recipient | TEXT | NN | 받는 주소 |
| kind | TEXT | NN (CHECK 없음, 코드에서 막음) | 무슨 메일. 알림 종류가 늘 때마다 표를 다시 만들지 않으려고 |
| status | TEXT | NN, CHECK in (`queued`, `sent`, `failed`) | |
| attempts | INTEGER | NN, 기본 0 | 보낸 횟수 |
| last_attempt_at · sent_at | INTEGER | NULL | |
| created_at | INTEGER | NN | |

kind (POC): `booking_received`, `owner_new_booking`, `inquiry_received`, `owner_new_inquiry`, `inquiry_approved`, `inquiry_rejected`, `booking_confirmed`, `booking_cancelled`, `booking_expired`

추가 CHECK: booking_id와 inquiry_id 중 **정확히 하나**만 있음.

### 손님 로그인 표 (ADR 0038, 마이그레이션 0003)

로그인은 Better Auth가 맡는다. 표와 칸은 Better Auth가 정한 것이고, 이름만 우리 규칙(복수형, snake\_case)으로 맞췄다.

- **예약 장부의 약속과 다른 점**: `studio_id`가 없다 (한 이메일이 한 계정, 업체는 예약 줄에 있음). `sessions`·`accounts`는 계정을 지우면 함께 지워진다(`ON DELETE CASCADE`). 시각은 같은 UTC 밀리초 정수지만 Drizzle `timestamp_ms`로 읽어 Better Auth와 Date로 주고받는다. DB 기본값은 두지 않는다.
- `users`: 손님 계정. `email`(UK, 소문자), `email_verified`(코드를 맞게 적으면 1), `name`(Better Auth 필수, 빈 값).
- `sessions`: 로그인 상태. `token`(UK), `expires_at`(7일, 쓰면 하루에 한 번 늘림). `ip_address`·`user_agent`는 저장하지 않는다(늘 비움).
- `accounts`: 로그인 방법. 이메일 코드는 쓰지 않고, 카카오 등을 붙일 때 쓴다.
- `verifications`: 로그인 코드. `identifier`는 `sign-in-otp-<이메일>`, `value`는 코드의 해시와 틀린 횟수, `expires_at`은 5분 뒤.
- `rate_limits`: 같은 곳(IP)의 요청 횟수 (코드 받기 1분 3번).
- `bookings.customer_id`, `inquiries.customer_id`: 예약·문의한 손님 계정 (FK → users, 비어도 됨). 사장님 빠른 입력, 로그인 전 예약, 탈퇴한 손님은 비어 있다. 탈퇴는 이 둘을 비운 뒤 계정을 지우는 한 batch다.

### 인덱스와 제약 (장부가 직접 막는 것)

| 이름 | 표 | 내용 | 막는 것 / 쓰는 곳 |
| --- | --- | --- | --- |
| `slots_pkey` | slots | PK(room_id, date, hour) | **같은 시간 두 번 팔림** → `SLOT_TAKEN` |
| `bookings_pending_phone` | bookings | UNIQUE(studio_id, phone_normalized) WHERE status = 'pending_payment' | **번호당 입금 대기 1건** → `PENDING_LIMIT` |
| `bookings_idempotency_key` | bookings | UNIQUE(idempotency_key) | 두 번 눌러도 1건 → 기존 예약 돌려줌 |
| `bookings_code` | bookings | UNIQUE(code) | 예약번호 겹침 → 새 번호로 다시 시도 |
| `bookings_inquiry_id` | bookings | UNIQUE(inquiry_id) | 문의 하나에 예약 하나 (동시 두 번 승인도 막음) |
| `messages_booking_kind` | messages | UNIQUE(booking_id, kind, recipient_role) WHERE booking_id IS NOT NULL | 같은 메일 두 번 기록 방지 (만료 작업이 두 번 돌아도) |
| `messages_inquiry_kind` | messages | UNIQUE(inquiry_id, kind, recipient_role) WHERE inquiry_id IS NOT NULL | 위와 같음 |
| `bookings_studio_date` | bookings | (studio_id, date) | 날짜별 목록 |
| `bookings_pending_deadline` | bookings | (deposit_deadline_at) WHERE status = 'pending_payment' | 5분 만료 작업 |
| `slots_booking` | slots | (booking_id) | 취소·만료 때 칸 지우기 |
| `slots_studio_date` | slots | (studio_id, date) | 빈 시간 조회 |
| `booking_events_booking` | booking_events | (booking_id, id) | 예약 상세의 이력 |
| `messages_status_created` | messages | (status, created_at) | 다시 보내기 |
| `bookings_customer` | bookings | (customer_id) | 내 예약, 탈퇴 |
| `inquiries_customer` | inquiries | (customer_id) | 탈퇴 |
| `users_email_unique` | users | UNIQUE(email) | 같은 이메일로 계정 두 개가 생기지 않음 |

**핵심 규칙**

1. 예약 **칸**(날짜와 시각)은 한국 시간 기준 문자열과 정수(`2026-12-06`, `14`)로 저장한다. 서버는 UTC로 돌기 때문에, 섞으면 자정 근처에서 하루가 밀린다. 입금 기한이나 만든 시각 같은 **순간**은 UTC 밀리초 정수(`*_at`)로 저장한다.
2. 신청 하나의 bookings 한 줄과 slots 여러 줄을 한 번에 묶어 저장한다. 한 칸이라도 이미 차 있으면 통째로 실패하고 "방금 다른 분이…"를 보여준다.
3. 취소·만료·거절이 되면 그 예약의 slots를 지워 시간을 푼다. 복구는 slots를 다시 넣는 것이라 같은 규칙으로 안전하다.
4. 상태 변경은 "지금 이 상태일 때만 바꿔라"는 조건을 붙인 한 문장으로 한다(입금 확인은 입금 대기이고 기한 전일 때만). 바뀐 줄이 없으면 거절한다. 기한이 지난 입금 대기의 칸을 새 신청이 쓸 때는, 옛 예약 만료와 새 예약 저장을 같은 batch로 처리한다.
5. 아트홀은 예약이 끝난 다음 1시간 칸을 정리 시간으로 함께 잡는다(같은 예약의 slots에 포함, `is_cleanup = 1`). 정리 칸이 영업시간 밖(22시 이후)이면 잡지 않는다. 준비 시간은 따로 잡지 않는다 ([ADR 0018](../adr/0018-hall-cleanup-buffer.md)).
7. 영업시간·최소 시간 같은 정책 값은 표나 CHECK에 넣지 않고 `policy-defaults.ts`와 services가 판정한다. SQLite는 CHECK를 바꾸려면 표를 다시 만들어야 하기 때문이다.
8. 1년 뒤 개인정보 파기(v1)는 이름·연락처·이메일·입금자명을 비우고 `pii_deleted_at`을 적는다. 예약번호·금액·일시는 남긴다 (거래 기록 보관 기간은 v1 전에 확인).
6. 손님 확인 링크는 예약번호만으로 열리지 않고, 추측 불가능한 토큰이 필요하다. 토큰은 주소의 `#` 뒤에 두어 서버 기록에 남지 않게 하고, DB에는 해시만 저장한다.

## 예약 상태

시간을 잡고 있는 상태는 입금 대기, 입금 확인 중, 확정 세 가지뿐이고, 나머지 상태로 가면 시간이 풀린다.

```mermaid
stateDiagram-v2
  [*] --> 문의: 아트홀 문의
  문의 --> 입금대기: 사장님 승인
  문의 --> 취소: 거절
  [*] --> 입금대기: 연습실 신청
  [*] --> 확정: 사장님 빠른 입력 (입금 받음)
  [*] --> 입금대기: 사장님 빠른 입력 (입금 기다림)
  입금대기 --> 확정: 사장님 입금 확인
  입금대기 --> 만료: 기한 지남
  입금대기 --> 취소
  확정 --> 취소
```

POC 상태는 문의, 입금 대기, 확정, 만료, 취소 5개입니다. 코드 이름은 예약 `pending_payment`(입금 대기), `confirmed`(확정), `expired`(만료), `cancelled`(취소)이고, "문의"는 예약이 아니라 `inquiries.status`(`open`, `approved`, `rejected`)입니다. v1에서 입금 확인 중, 환불 대기, 환불 완료, 이용 완료, 노쇼(와 복구)가 추가됩니다.

아트홀 문의는 승인되기 전까지 시간을 잡지 않는다. 입금 확인 중(최대 12시간)에서도 사장님 확인이 없으면 만료된다. 복구는 그 시간이 아직 비어 있을 때만 되고, 모든 상태 변경은 누가 언제 했는지 이력으로 남는다. 사장님의 빠른 예약 입력은 바로 확정으로 만들고, 시간 막기는 예약이 아닌 별도 유형이지만 같은 중복 금지 규칙을 따른다.
