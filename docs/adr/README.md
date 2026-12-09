# ADR (설계 결정 기록)

중요한 기술 결정을 "왜 이렇게 했는지"와 함께 남깁니다. 결정 하나에 파일 하나이고, 결정이 바뀌면 원래 파일을 고치지 않고 새 ADR을 쓴 뒤 이전 것의 상태를 "대체됨 (→ 번호)"으로 바꿉니다. 새 ADR은 [template.md](template.md)를 복사해서 씁니다.

| 번호 | 결정 | 상태 |
| --- | --- | --- |
| [001](0001-cloudflare-workers.md) | Cloudflare Workers 하나로 화면·API·DB 운영 | 채택 |
| [002](0002-spa-first.md) | SPA 먼저, 검색 노출 페이지는 나중에 서버 HTML | 채택 |
| [003](0003-hono-rpc.md) | API는 Hono + RPC 클라이언트 | 채택 |
| [004](0004-slots-unique.md) | 중복 예약은 시간별 slots 행 + UNIQUE로 막기 | 채택 |
| [005](0005-bank-transfer.md) | 결제는 계좌이체 + 사장님 입금 확인 | 채택 |
| [006](0006-email-first.md) | 알림은 이메일 먼저, 채널 교체 가능하게 | 채택 |
| [007](0007-cloudflare-access.md) | 관리자 인증은 Cloudflare Access | 채택 |
| [008](0008-kst-strings.md) | 시간은 한국 시간 문자열로 저장 | 채택 |
| [009](0009-oxlint-oxfmt.md) | 린트·포맷은 Oxlint + Oxfmt | 채택 |
| [010](0010-shadcn-ui.md) | UI는 shadcn/ui (Base UI) + 디자인 토큰 | 채택 |
| [011](0011-component-structure.md) | 컴포넌트는 3단 + 기능 분리 + 페이지 조립 | 채택 |
| [012](0012-error-handling.md) | 에러는 RFC 9457 + 에러 코드, 프론트는 중앙 + 선택 처리 | 채택 |
| [013](0013-query-factories.md) | 데이터 조회는 TanStack Query + queryOptions 팩토리 | 채택 |
| [014](0014-r3f-webgl2.md) | 3D는 R3F + WebGL2, 캔버스 하나, 2D 평면도 먼저 | 채택 |
| [015](0015-procedural-3d.md) | 3D 공간은 데이터(JSON)로 코드가 대략 생성 | 채택 (가구·사람 모델은 → 029) |
| [016](0016-responsive-frames.md) | 모바일·PC는 틀만 나누기 | 채택 |
| [017](0017-claude-code-setup.md) | AI 에이전트는 Claude Code 전용, CLAUDE.md 한 곳 | 채택 |
| [018](0018-hall-cleanup-buffer.md) | 아트홀은 끝난 뒤 1시간만 비우고, 시작 30분 전부터 승인하지 않는다 | 채택 (승인 마감은 → 027) |
| [019](0019-human-merges-and-deploys.md) | 코드는 PR로만 올리고, 병합·배포·운영 DB 변경은 사람이 한다 | 채택 |
| [020](0020-tdd-strategy.md) | 테스트 목록부터 쓰고, 통합 테스트 중심으로 TDD 한다 | 채택 |
| [021](0021-internal-error-name-in-logs.md) | 500 에러 로그에는 에러 종류 이름도 남긴다 | 채택 |
| [022](0022-brand-oak-hall.md) | 브랜드는 실제 방의 재료에서 뽑은 "오크 홀"로 한다 | 대체됨 (→ 023) |
| [023](0023-quiet-screens-one-3d-room.md) | 화면은 조용하게, 눈에 띄는 건 3D 방 하나로 한다 | 채택 (결정 2는 → 025, 결정 1에 예외 → 028) |
| [024](0024-guest-login-later.md) | 손님 회원가입은 POC에서 하지 않고, v1에서 선택 로그인으로 붙인다 | 대체됨 (→ 038) |
| [025](0025-floor-map-home.md) | 손님 첫 화면은 2D 층 지도, 3D는 방 보기에서만 | 일부 대체됨 (→ 039) |
| [026](0026-booking-token-from-secret.md) | 확인 링크 토큰은 서버 비밀값으로 계산한다 (두 번 눌러도 같은 링크) | 채택 |
| [027](0027-hall-cutoff-and-payer-name.md) | 아트홀 승인은 시작 1시간 전까지, 입금자명은 이름 3자 + 번호 4자리 | 채택 |
| [028](0028-booking-card-room-scene.md) | 예약 카드에는 방 사진(없으면 방 그림)을 넣는다 | 채택 |
| [029](0029-procedural-furniture-and-people.md) | 3D 방의 가구·악기·사람도 코드로 그린다 | 채택 |
| [030](0030-3d-performance-log.md) | 3D 성능 기록은 정해진 숫자만 로그에 남긴다 (규칙 7의 예외) | 채택 |
| [031](0031-separate-admin-worker.md) | 사장님 화면은 따로 배포한 사장님 전용 주소에서만 연다 | 채택 |
| [032](0032-control-border-contrast.md) | 테두리로 구분하는 버튼은 흰 바탕과 3:1 이상 | 채택 |
| [033](0033-owner-room-time-board.md) | 사장님 예약 화면은 방 × 시간 예약판, 빠른 입력은 판에서 바로 | 채택 |
| [034](0034-client-shared-folder.md) | 화면 공용 코드는 src/client/shared, 사진은 public | 채택 |
| [035](0035-landing-stage-palette.md) | 홍보용 랜딩 페이지 한 장만 "불이 켜지는 무대" 색과 움직임을 쓴다 (023 예외) | 제안 (주소 → 040) |
| [036](0036-mobile-3d-touch-and-quality.md) | 폰 3D는 한 손가락으로 돌리고, 중간 등급도 선명하게 그린다 | 채택 |
| [037](0037-room-photos-first.md) | 방 보기는 사진을 먼저 보여 주고, 3D는 "배치 보기"로 둔다 | 채택 |
| [038](0038-login-before-booking.md) | 예약·문의 전에 이메일 코드로 로그인한다 (Better Auth, 024 대체) | 채택 |
| [039](0039-home-photo-list-and-map.md) | 손님 첫 화면은 사진 목록과 배치 두 보기, 시작은 사진 목록 | 채택 |
| [040](0040-landing-as-home.md) | 첫 주소(`/`)는 랜딩, 예약 목록은 `/rooms`로 옮긴다 | 채택 |
| [041](0041-seo-head-from-worker.md) | 검색용 제목·설명·미리보기는 Worker가 페이지에 끼워 넣는다 (SSR은 하지 않는다) | 채택 |
| [042](0042-landing-prerender.md) | 랜딩은 빌드 때 미리 그리고, 브라우저가 이어받는다 | 채택 |
